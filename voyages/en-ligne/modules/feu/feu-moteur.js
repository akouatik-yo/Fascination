/* Voyages — briques/feu · le moteur : fluide sur la carte graphique, trois scènes, huit outils
   FEU.creer(hote, réglages) → { regler, pointeur, ajouterBuche, reinitBuches, souffleMicro, detruire, etat }
   Trois scènes : « Le Foyer » (bûches à déplacer, retourner, ajouter), « Front de feu » (toute la largeur
   du bas, fond noir), « Boule de feu » (coquille de flammes en volume autour d'un cœur qui bout).
   Huit outils : souffler (doigt ou micro), eau, essence, pétard, sels, lycopode, comète, bûches.
   Sans WebGL2 (ou sans cibles flottantes), bascule sur FEU_REPLI (WebGL1 procédural, sinon canevas 2D). */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b = 0) => b + Math.random() * (a - b);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hsh = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hsh(i) * (1 - u) + hsh(i + 1) * u; };

  /* les essences (Fascinations, s-feu.js) */
  const ESS = {
    chene: { fr: 'chêne', code: 1, life: 260, flame: 1.0, spark: 0.35, pop: 0.025, crackle: 0.6, dry: 0.02, wetRes: 0 },
    pin: { fr: 'pin', code: 2, life: 120, flame: 1.4, spark: 1.0, pop: 0.3, crackle: 1.5, dry: 0.03, wetRes: 0 },
    bouleau: { fr: 'bouleau', code: 3, life: 160, flame: 1.25, spark: 0.45, pop: 0.06, crackle: 0.9, dry: 0.05, wetRes: 0.55 },
  };
  /* qualité du calcul : cellules de la grille des vitesses, finesse de la chaleur, itérations de pression,
     côté de la texture des étincelles, densité de pixels du rendu, pas du lancer de rayons de la boule */
  const QUAL = {
    legere: { vel: 6500, sc: 2.0, jac: 12, side: 64, comp: 0.75, steps: 8 },
    normale: { vel: 12000, sc: 2.3, jac: 18, side: 128, comp: 1.0, steps: 10 },
    haute: { vel: 22000, sc: 2.5, jac: 24, side: 160, comp: 1.5, steps: 13 },
  };
  const ORDRE_Q = ['haute', 'normale', 'legere'];
  const SCENES = ['foyer', 'front', 'boule'];
  const OUTILS = ['souffle', 'eau', 'essence', 'petard', 'sels', 'lycopode', 'comete', 'buches'];
  const SORTE = { souffle: 1, eau: 2, essence: 3, petard: 4, sels: 5, lycopode: 6, comete: 7 };
  const MAXI = 8, MAXE = 12;

  /* ───────── petite boîte à outils WebGL2 ───────── */
  function kit(canvas, VS) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 indisponible');
    const full = !!gl.getExtension('EXT_color_buffer_float');
    if (!full && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('cibles flottantes indisponibles');
    const vao = gl.createVertexArray();
    const all = { tex: [], fb: [], prog: [] };
    function shader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader : ' + gl.getShaderInfoLog(s));
      return s;
    }
    function program(fs, vs) {
      const p = gl.createProgram();
      const a = shader(gl.VERTEX_SHADER, vs || VS), b = shader(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
      gl.deleteShader(a); gl.deleteShader(b);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('liaison : ' + gl.getProgramInfoLog(p));
      all.prog.push(p);
      const loc = {}; let unit = 0;
      const L = (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n)));
      const P = {
        use() { gl.useProgram(p); unit = 0; return P; },
        t(n, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex.tex || tex); gl.uniform1i(L(n), unit++); return P; },
        f(n, a, b, c, d) { const l = L(n); if (d !== undefined) gl.uniform4f(l, a, b, c, d); else if (c !== undefined) gl.uniform3f(l, a, b, c); else if (b !== undefined) gl.uniform2f(l, a, b); else gl.uniform1f(l, a); return P; },
        i(n, v) { gl.uniform1i(L(n), v); return P; },
        v4(n, arr) { gl.uniform4fv(L(n), arr); return P; },
      };
      return P;
    }
    function texture(w, h, fmt, filter, data, src) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      else if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data);
      else { const f32 = fmt === 'f32' && full; gl.texImage2D(gl.TEXTURE_2D, 0, f32 ? gl.RGBA32F : gl.RGBA16F, w, h, 0, gl.RGBA, f32 ? gl.FLOAT : gl.HALF_FLOAT, null); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      all.tex.push(t);
      return t;
    }
    function target(w, h, fmt, filter) {
      const tex = texture(w, h, fmt, filter == null ? gl.LINEAR : filter);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('cible incomplète');
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      all.fb.push(fb);
      return { tex, fb, w, h };
    }
    function double(w, h, fmt, filter) {
      let a = target(w, h, fmt, filter), b = target(w, h, fmt, filter);
      return { get r() { return a; }, get w() { return b; }, swap() { const t = a; a = b; b = t; }, W: w, H: h };
    }
    const mfb = gl.createFramebuffer(); all.fb.push(mfb);
    const ATT = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2];
    function run(P, out, out2, out3) {
      if (out2) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, mfb);
        const o = [out, out2, out3].filter(Boolean);
        o.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[k], gl.TEXTURE_2D, t.tex, 0));
        gl.drawBuffers(ATT.slice(0, o.length));
      } else gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
      gl.viewport(0, 0, out ? out.w : canvas.width, out ? out.h : canvas.height);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (out2) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[1], gl.TEXTURE_2D, null, 0);
        if (out3) gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[2], gl.TEXTURE_2D, null, 0);
        gl.drawBuffers([ATT[0]]);
      }
    }
    function clear(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    function read(t, x, y) { const o = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(clamp(x | 0, 0, t.w - 1), clamp(y | 0, 0, t.h - 1), 1, 1, gl.RGBA, gl.FLOAT, o); return o; }
    function free() {
      if (gl.isContextLost()) return;
      all.tex.forEach((t) => gl.deleteTexture(t)); all.fb.forEach((f) => gl.deleteFramebuffer(f)); all.prog.forEach((p) => gl.deleteProgram(p));
      all.tex.length = all.fb.length = all.prog.length = 0;
    }
    function lose() { try { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (err) { /* rien */ } }
    return { gl, full, program, texture, target, double, run, clear, read, free, lose, vao };
  }

  /* ───────── les matières du foyer : images générées (feu-images.js), ramenées à la teinte moyenne du décor peint ─────────
   * Chaque image donne une couleur (moyenne ramenée à la teinte voulue) et un relief (sa luminance autour d'une hauteur moyenne) :
   * le décor reste éclairé par les flammes comme avant. Sans les images (fichier absent, décodage refusé), le décor peint reste. */
  // [teinte moyenne, hauteur moyenne, amplitude du relief (négative : les clairs sont creux), assombrissement des clairs (joints)]
  const TEINTES = { pierre: [[100, 88, 77], 0.7, 0.5, 0], briques: [[128, 63, 42], 0.5, -0.35, 0.2], sole: [[74, 66, 59], 0.5, 0.45, 0], ecorce: [[128, 128, 128], 0.5, 0, 0], lisiere: null };
  let matieres = null, matieresEnCours = false;
  const attenteMatieres = [];
  function chargerMatieres(fini) {
    if (matieres) { fini(); return; }
    attenteMatieres.push(fini);
    const src = window.FEU_IMAGES;
    if (matieresEnCours || !src || typeof Image === 'undefined') return;
    matieresEnCours = true;
    const cles = Object.keys(TEINTES).filter((k) => src[k]);
    Promise.all(cles.map((k) => new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src[k]; }).then((im) => {
      if (!TEINTES[k]) return [k, { c: im }];   // un fond peint tel quel (la lisière du Front de feu)
      const w = im.naturalWidth, h = im.naturalHeight, c = document.createElement('canvas'), hc = document.createElement('canvas');
      c.width = hc.width = w; c.height = hc.height = h;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, w, h), px = d.data, n = w * h, m = [0, 0, 0];
      for (let i = 0; i < px.length; i += 4) { m[0] += px[i]; m[1] += px[i + 1]; m[2] += px[i + 2]; }
      const [t, hm, ha, aj] = TEINTES[k], f = m.map((v, j) => t[j] / Math.max(1, v / n)), ml = (m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11) / n;
      const hd = new ImageData(w, h), hp = hd.data;
      for (let i = 0; i < px.length; i += 4) {
        const l = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11, v = clamp(hm + ha * (l / ml - 1), 0, 1) * 255;
        const s = 1 - aj * clamp((l / ml - 1.1) / 0.3, 0, 1);   // joints clairs de l'image : noircis de suie
        for (let j = 0; j < 3; j++) px[i + j] = Math.min(255, px[i + j] * f[j] * s);
        hp[i] = hp[i + 1] = hp[i + 2] = v; hp[i + 3] = 255;
      }
      g.putImageData(d, 0, 0); hc.getContext('2d').putImageData(hd, 0, 0);
      return [k, { c, h: hc }];
    }))).then((l) => { matieres = {}; for (const [k, v] of l) matieres[k] = v; }).catch(() => { matieres = {}; }).then(() => {
      while (attenteMatieres.length) { try { attenteMatieres.shift()(); } catch (e) { /* rien */ } }
    });
  }
  // une matière posée en motif répété (tuile de tw pixels, calée sur ox, oy, écrasée en hauteur par sy) dans un rectangle
  function paver(g, img, x, y, w, h, tw, ox, oy, sy) {
    const p = g.createPattern(img, 'repeat');
    p.setTransform(new DOMMatrix().translate(ox, oy).scale(tw / img.width, (tw * (sy || 1)) / img.height));
    g.fillStyle = p; g.fillRect(x, y, w, h);
  }

  /* ───────── le décor du foyer, peint au canevas : couleur et relief (hauteur) ───────── */
  function peindreFoyer(gc, gh, W, H, lay, M) {
    M = M || {};
    const paveSur = (k, x, y, w, h, tw, ox, oy, sy, sombre) => {
      if (!M[k]) return false;
      try {
        paver(gc, M[k].c, x, y, w, h, tw, ox, oy, sy); paver(gh, M[k].h, x, y, w, h, tw, ox, oy, sy);
        if (sombre) { gc.fillStyle = 'rgba(0,0,0,' + sombre + ')'; gc.fillRect(x, y, w, h); }
        return true;
      } catch (e) { return false; }
    };
    const { cx, floor, ow, oh, ox, oy, mw } = lay;
    const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const grain = (g, x, y, w, h, n, a, light, hgt) => {
      for (let i = 0; i < n; i++) {
        const px = x + Math.random() * w, py = y + Math.random() * h, s = 1 + Math.random() * 2, k = Math.random() * a;
        g.fillStyle = light ? `rgba(255,240,220,${k})` : `rgba(0,0,0,${k})`; g.fillRect(px, py, s, s);
        if (hgt) { gh.fillStyle = light ? `rgba(255,255,255,${k * 0.6})` : `rgba(0,0,0,${k * 0.6})`; gh.fillRect(px, py, s, s); }
      }
    };
    R(gc, '#3a332d', 0, 0, W, H); R(gh, '#6a6a6a', 0, 0, W, H);
    if (!paveSur('pierre', 0, 0, W, H, H * 0.42, 0, 0, 1, 0.38)) grain(gc, 0, 0, W, H, (W * H) / 90, 0.25, false, true);
    // manteau de pierre : moellons en relief, joints creux
    const top = oy - H * 0.13, sh = H * 0.065;
    R(gc, '#5b5046', cx - mw / 2, top, mw, oh + H * 0.13); R(gh, '#9a9a9a', cx - mw / 2, top, mw, oh + H * 0.13);
    const pierre = paveSur('pierre', cx - mw / 2, top, mw, oh + H * 0.13, H * 0.42, cx - H * 0.21, top);
    for (let y = top, row = 0; !pierre && y < floor; y += sh, row++) {
      const off = row % 2 ? H * 0.06 : 0;
      for (let x = cx - mw / 2 + off - H * 0.12; x < cx + mw / 2; x += H * 0.12) {
        const x0 = Math.max(cx - mw / 2, x), x1 = Math.min(cx + mw / 2, x + H * 0.12), k = 0.8 + Math.random() * 0.35;
        gc.fillStyle = `rgb(${(91 * k) | 0},${(80 * k) | 0},${(70 * k) | 0})`; gc.fillRect(x0 + 1.5, y + 1.5, x1 - x0 - 3, sh - 3);
        const hg = gh.createLinearGradient(0, y, 0, y + sh);
        hg.addColorStop(0, '#b8b8b8'); hg.addColorStop(0.5, `rgb(${(200 * k) | 0},${(200 * k) | 0},${(200 * k) | 0})`); hg.addColorStop(1, '#a0a0a0');
        gh.fillStyle = hg; gh.fillRect(x0 + 2, y + 2, x1 - x0 - 4, sh - 4);
      }
      gc.strokeStyle = 'rgba(20,16,12,.55)'; gc.lineWidth = 2;
      gc.beginPath(); gc.moveTo(cx - mw / 2, y); gc.lineTo(cx + mw / 2, y); gc.stroke();
    }
    if (!pierre) grain(gc, cx - mw / 2, top, mw, oh, (mw * oh) / 60, 0.3, true, true);
    // linteau
    R(gc, '#2c241e', ox - H * 0.02, oy - H * 0.035, ow + H * 0.04, H * 0.05); R(gh, '#c8c8c8', ox - H * 0.02, oy - H * 0.035, ow + H * 0.04, H * 0.05);
    // contrecœur de briques réfractaires
    R(gc, '#251a15', ox, oy, ow, oh); R(gh, '#404040', ox, oy, ow, oh);
    const bh = H * 0.034, bw = bh * 2.6;
    const briques = paveSur('briques', ox, oy, ow, oh, H * 0.4, cx, floor);
    for (let r = 0, y = oy + 2; !briques && y < floor; r++, y += bh) {
      for (let x = ox - (r % 2 ? bw / 2 : 0); x < ox + ow; x += bw) {
        const k = 0.75 + Math.random() * 0.35, x0 = Math.max(ox, x + 1.5), w = Math.min(bw - 3, ox + ow - x - 1.5);
        if (w <= 0) continue;
        gc.fillStyle = `rgb(${(118 * k) | 0},${(58 * k) | 0},${(38 * k) | 0})`; gc.fillRect(x0, y + 1.5, w, bh - 3);
        gh.fillStyle = `rgb(${(150 * k) | 0},${(150 * k) | 0},${(150 * k) | 0})`; gh.fillRect(x0 + 0.5, y + 2, w - 1, bh - 4);
      }
    }
    if (!briques) grain(gc, ox, oy, ow, oh, (ow * oh) / 40, 0.35, false, true);
    const soot = gc.createLinearGradient(0, oy, 0, floor);
    soot.addColorStop(0, 'rgba(8,6,5,.92)'); soot.addColorStop(0.55, 'rgba(8,6,5,.45)'); soot.addColorStop(1, 'rgba(8,6,5,.1)');
    gc.fillStyle = soot; gc.fillRect(ox, oy, ow, oh);
    // joues en biais
    gc.fillStyle = 'rgba(0,0,0,.35)';
    gc.beginPath(); gc.moveTo(ox, oy); gc.lineTo(ox + ow * 0.08, oy + oh * 0.1); gc.lineTo(ox + ow * 0.08, floor); gc.lineTo(ox, floor); gc.fill();
    gc.beginPath(); gc.moveTo(ox + ow, oy); gc.lineTo(ox + ow * 0.92, oy + oh * 0.1); gc.lineTo(ox + ow * 0.92, floor); gc.lineTo(ox + ow, floor); gc.fill();
    // sole et cendres
    R(gc, '#4a423b', 0, floor, W, H - floor); R(gh, '#808080', 0, floor, W, H - floor);
    if (!paveSur('sole', 0, floor, W, H - floor, H * 0.55, cx, floor, 0.42)) {
      gc.strokeStyle = 'rgba(0,0,0,.4)'; gh.strokeStyle = '#303030'; gh.lineWidth = 2;
      for (let x = (cx % (H * 0.25)) - H * 0.25; x < W; x += H * 0.25) {
        for (const g of [gc, gh]) { g.beginPath(); g.moveTo(x, floor); g.lineTo(x - H * 0.08, H); g.stroke(); }
      }
      for (const g of [gc, gh]) { g.beginPath(); g.moveTo(0, floor + H * 0.09); g.lineTo(W, floor + H * 0.09); g.stroke(); }
      grain(gc, 0, floor, W, H - floor, (W * (H - floor)) / 50, 0.3, true, true);
    }
    for (let i = 0; i < 900; i++) {
      const a = rnd(TAU), d = Math.sqrt(Math.random());
      const x = cx + Math.cos(a) * d * ow * 0.42, y = floor + Math.sin(a) * d * H * 0.035 - H * 0.004;
      const k = 70 + Math.random() * 70, w = 2 + Math.random() * 3, h = 1 + Math.random() * 2;
      gc.fillStyle = `rgba(${k},${k * 0.96},${k * 0.92},.55)`; gc.fillRect(x, y, w, h);
      gh.fillStyle = 'rgba(255,255,255,.25)'; gh.fillRect(x, y, w, h);
    }
    // chenets de fer forgé
    for (const s of [-1, 1]) {
      const x = cx + s * ow * 0.33;
      for (const [g, c] of [[gc, '#16120f'], [gh, '#d0d0d0']]) {
        g.fillStyle = c;
        g.fillRect(x - H * 0.006, floor - H * 0.1, H * 0.012, H * 0.1);
        g.beginPath(); g.arc(x, floor - H * 0.11, H * 0.016, 0, TAU); g.fill();
        g.fillRect(x - H * 0.03, floor - H * 0.008, H * 0.06, H * 0.01);
      }
    }
    try { gh.filter = 'blur(1px)'; gh.drawImage(gh.canvas, 0, 0, W, H); gh.filter = 'none'; } catch (e) { /* sans flou */ }
  }

  /* ════════════════════════════════════════════════════════════════════════ */
  function creer(hote, reglages) {
    const G = window.FEU_GLSL, SP = window.FEU_SPECTRE;
    const opt = Object.assign({ scene: 'foyer', intensite: 0.65, tirage: 0.06, outil: 'souffle', sel: 'cu', qualite: 'auto', halo: 1, fumee: true, etincelles: true, gravite: 1, oxygene: 21, auto: true, vitesse: 1 }, reglages || {});
    // juge de qualité commun (briques/qualite) : niveaux du plus léger au plus fin ; mode 'auto' tant que la personne n'a pas choisi un niveau
    const juge = window.QUALITE ? window.QUALITE.creer({ niveaux: ['legere', 'normale', 'haute'], cle: 'voyages-feu', echelleMin: 1,
      depart: QUAL[opt.qualite] ? opt.qualite : 'auto', mode: QUAL[opt.qualite] ? opt.qualite : 'auto',
      surChange: (n) => regler({ qualite: n, deJuge: true }) }) : null;
    const cfg = {
      scene: SCENES.includes(opt.scene) ? opt.scene : 'foyer', int: opt.intensite, draft: opt.tirage, tool: opt.outil, sel: opt.sel,
      q: QUAL[opt.qualite] ? opt.qualite : (juge ? juge.niveau : 'normale'), glow: opt.halo, smoke: opt.fumee, sparks: opt.etincelles, g: opt.gravite, o2: opt.oxygene, auto: opt.auto, pause: false, vitesse: opt.vitesse,
    };
    const son = opt.son || null;
    const sonne = (n, a, b) => { try { if (son && son.evenement) son.evenement(n, a, b); } catch (e) { /* rien */ } };

    if (getComputedStyle(hote).position === 'static') hote.style.position = 'relative';
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    canvas.setAttribute('aria-hidden', 'true');
    const hud = document.createElement('canvas');
    hud.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    hud.setAttribute('aria-hidden', 'true');
    hote.appendChild(canvas); hote.appendChild(hud);
    const hctx = hud.getContext('2d');
    hud.width = Math.max(1, Math.round((hote.clientWidth || window.innerWidth) * Math.min(2, window.devicePixelRatio || 1))); hud.height = Math.max(1, Math.round((hote.clientHeight || window.innerHeight) * Math.min(2, window.devicePixelRatio || 1)));   // à sa taille dès le départ

    let W = Math.max(2, hote.clientWidth || window.innerWidth), H = Math.max(2, hote.clientHeight || window.innerHeight);
    const dpr = () => Math.min(2, window.devicePixelRatio || 1);
    let U = Math.min(H, W * 1.4);
    let detruit = false, raf = 0, last = 0, lost = false, repli = null, R = null;
    const BB = SP.corpsNoir(256);
    const BURN = 1.9;
    const o2f = () => clamp((cfg.o2 - 13) / 8, 0, 2.2);
    const VENT = () => 0.5 + 0.5 * clamp(cfg.g, 0, 1);

    /* ───────── ressources GPU ───────── */
    function initGL(qk) {
      const Q = QUAL[qk];
      let cs = Math.min(dpr(), Q.comp);
      if (!window.VoyagesAndroid && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) cs = Math.min(cs, Math.sqrt(2073600 / (W * H))); // ordinateur : 1920×1080 de rendu au plus
      const cw = Math.max(2, Math.round(W * cs)), ch = Math.max(2, Math.round(H * cs));
      canvas.width = cw; canvas.height = ch;
      const K = kit(canvas, G.VS), gl = K.gl;
      const GVW = Math.max(24, Math.round(Math.sqrt((Q.vel * W) / H))), GVH = Math.max(24, Math.round((GVW * H) / W));
      const GSW = Math.round(GVW * Q.sc), GSH = Math.round(GVH * Q.sc);
      const EW = Math.max(8, Math.round(cw / 2)), EH = Math.max(8, Math.round(ch / 2));
      const r = {
        K, gl, Q, qk, cw, ch, cs, GVW, GVH, GSW, GSH, EW, EH,
        vel: K.double(GVW, GVH), prs: K.double(GVW, GVH), curl: K.target(GVW, GVH), div: K.target(GVW, GVH),
        S: K.double(GSW, GSH), C: K.double(GSW, GSH),
        P: K.double(Q.side, Q.side, 'f32', gl.NEAREST), Pq: K.double(Q.side, Q.side, 'f32', gl.NEAREST), Pt: K.double(Q.side, Q.side, 'f32', gl.NEAREST),
        E: K.target(EW, EH), V: K.double(Math.max(8, Math.round(EW * 0.75)), Math.max(8, Math.round(EH * 0.75))), vT: -1,
        D: [], Up: [],
        bb: K.texture(256, 1, 'h', gl.LINEAR, BB),
        bg: null, ht: null, pg: {},
      };
      // pyramide du halo : 1/2 … 1/32 de l'image d'émission
      let w = EW, h = EH;
      for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); r.D.push(K.target(w, h)); if (i < 4) r.Up.push(K.target(w, h)); }
      for (const k in G.FS) r.pg[k] = K.program(G.FS[k]);
      r.pg.spark = K.program(G.FS_SPARK, G.VS_SPARK);
      return r;
    }
    function onLost(e) { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; }
    function onRestored() { try { R = initGL(cfg.q); lost = false; peindre(); for (let i = 0; i < 30; i++) { monde(1 / 30); pack(); step(1 / 30); } planifier(); } catch (e) { basculerRepli(e); } }
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    /* ───────── l'état de la scène ───────── */
    let E = [], uid = 0, VT = 0, lastAdd = 0, gen = 0;
    let lay = null, foci = [], sph = { x: 0, y: 0, r: 0 };
    let proj = [], effets = [], imps = [], bursts = [], rev = [];
    let drag = null, aim = null, blow = null, selId = -1;
    let lull = 1, lullT = 1, nextLull = 6.5, ph1 = 0.4, ph2 = 1.9, pocket = 0.5, pocketT = 0.5, nextPocket = 1.6;
    let sInt = cfg.int, sDraft = cfg.draft, crackT = 0, micLvl = 0, micro = null;

    function mk(o) { return Object.assign({ id: ++uid, mass: 1, char: 0, wet: 0, lit: true, glow: 0, boost: 0, age: 0, salt: null, saltT: 0, seed: Math.random(), flame: 0, sag: 0, flip: 0 }, o); }
    function addLog(sp, x, y, len, ang, o) {
      const nLogs = E.length;
      if (nLogs >= MAXE) return null;
      const e = mk(Object.assign({ sp, x, y, len, ang, r: len * 0.12, char: 0.05 }, o || {}));
      E.push(e); return e;
    }
    function geom(e) {
      const L = e.len * (0.7 + 0.3 * e.mass), r = e.r * (0.45 + 0.55 * Math.sqrt(Math.max(0, e.mass)));
      const c = Math.cos(e.ang), s = Math.sin(e.ang);
      return { ax: e.x - (c * L) / 2, ay: e.y - (s * L) / 2, bx: e.x + (c * L) / 2, by: e.y + (s * L) / 2, r };
    }
    function distLog(e, x, y) {
      const g = geom(e), abx = g.bx - g.ax, aby = g.by - g.ay, L2 = abx * abx + aby * aby || 1;
      const h = clamp(((x - g.ax) * abx + (y - g.ay) * aby) / L2, 0, 1);
      return Math.hypot(x - (g.ax + abx * h), y - (g.ay + aby * h)) - g.r;
    }
    function nearest(x, y, pad) {
      let best = null, bd = 1e9;
      for (const e of E) { const d = distLog(e, x, y); if (d < pad && d < bd) { bd = d; best = e; } }
      return best;
    }

    function layout() {
      U = Math.min(H, W * 1.4);
      if (cfg.scene === 'foyer') {
        const portrait = W < H;
        const floor = H * (portrait ? 0.79 : 0.8), cx = W / 2;
        const ow = Math.min(W * (portrait ? 0.94 : 0.86), H * 1.3), oh = H * (portrait ? 0.6 : 0.66), ox = cx - ow / 2, oy = floor - oh;
        const mw = ow + H * 0.24;
        const L = Math.min(ow * (portrait ? 0.56 : 0.42), H * 0.5);
        lay = { cx, floor, ow, oh, ox, oy, mw, L, r: L * 0.12 };
        lay.bed = { x: cx, y: floor - lay.r * 0.15, w: L * 0.78, h: lay.r * 0.95 };
      }
      if (cfg.scene === 'boule') {
        const a = W / H, rr = a >= 1 ? 0.185 : Math.max(0.125, 0.185 * a);
        sph = { x: W / 2, y: H * 0.5, r: rr * H };
      }
    }
    function initFoci() {
      const s0 = [0.92, 0.24, 1.32, 0.42, 1.24, 0.22, 0.98];
      foci = s0.map((s, i) => {
        const anchor = 0.065 + (i / 6) * 0.87;
        return { x: anchor + rnd(0.02, -0.02), anchor, vx: rnd(0.015, -0.015), s, ts: s, w: rnd(0.093, 0.055), tw: rnd(0.093, 0.055), phase: rnd(TAU), next: rnd(4.6, 1.4) };
      });
    }
    function logsDeDepart() {
      const { cx, floor, L, r } = lay;
      addLog('chene', cx - L * 0.3, floor - r * 1.05, L, 0.05, { char: 0.35, glow: 0.4 });
      addLog('chene', cx + L * 0.32, floor - r * 1.05, L * 0.95, -0.06, { char: 0.35, glow: 0.4 });
      addLog('bouleau', cx + L * 0.02, floor - r * 2.75, L * 1.05, -0.1, { char: 0.15 });
    }
    function viderChamps() {
      if (!R) return;
      for (const t of [R.vel.r, R.vel.w, R.prs.r, R.prs.w, R.S.r, R.S.w, R.C.r, R.C.w, R.P.r, R.P.w, R.Pq.r, R.Pq.w, R.Pt.r, R.Pt.w, R.E, R.V.r, R.V.w]) R.K.clear(t);
    }
    /* changer de scène : tout ce qui appartient à l'ancienne s'arrête ici (projectiles, effets différés,
       impulsions, souffle, glissé, étincelles, champs) ; la génération invalide les sons programmés */
    function setScene(id, garderEtat) {
      cfg.scene = SCENES.includes(id) ? id : 'foyer';
      gen++;
      proj = []; effets = []; imps = []; bursts = []; rev = []; drag = null; aim = null; blow = null; selId = -1;
      E = []; VT = 0; lastAdd = 0; lull = lullT = 1; nextLull = 6.5;
      if (cfg.tool === 'buches' && cfg.scene !== 'foyer') cfg.tool = 'souffle';
      layout();
      if (cfg.scene === 'foyer') logsDeDepart();
      if (cfg.scene === 'front') initFoci();
      if (repli) { repli.regler({ scene: cfg.scene }); return; }
      viderChamps(); R.vT = -1;
      peindre();
      if (!garderEtat) prechauffer();
    }
    function prechauffer() {
      // quelques secondes de simulation pour que le feu soit déjà pris à l'ouverture
      const n = cfg.scene === 'boule' ? 50 : 66;
      for (let i = 0; i < n; i++) { monde(1 / 30); pack(); step(1 / 30); }
      bursts = []; imps = [];
    }

    /* décor : seul le foyer en a un ; front et boule brûlent sur le noir */
    function peindre() {
      if (!R) return;
      const gl = R.gl;
      if (!R.bg) { R.bg = R.K.texture(1, 1, 'h', gl.LINEAR, new Float32Array(4)); R.ht = R.K.texture(1, 1, 'h', gl.LINEAR, new Float32Array(4)); R.bk = R.K.texture(1, 1, 'h', gl.LINEAR, new Float32Array([0.5, 0.5, 0.5, 1])); R.bkOn = 0; }
      R.fond = 0;
      if (cfg.scene === 'boule') return;
      if (!matieres) { const r0 = R, s0 = cfg.scene; chargerMatieres(() => { if (!detruit && R === r0 && cfg.scene === s0) peindre(); }); }
      if (cfg.scene === 'front') {
        // la lisière de forêt, posée en « couvrir » et calée en bas : le front brûle dans l'herbe sèche, les arbres prennent sa lueur
        const im = matieres && matieres.lisiere && matieres.lisiere.c;
        if (!im) return;
        const c = document.createElement('canvas'); c.width = R.cw; c.height = R.ch;
        const k = Math.max(R.cw / im.naturalWidth, R.ch / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
        c.getContext('2d').drawImage(im, (R.cw - w) / 2, R.ch - h, w, h);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.bindTexture(gl.TEXTURE_2D, R.bg); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        R.fond = 1;
        return;
      }
      if (matieres && matieres.ecorce && !R.bkOn) {
        // l'écorce des bûches : une tuile répétée, lue par la composition (mipmaps : elle est vue petite)
        gl.bindTexture(gl.TEXTURE_2D, R.bk);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, matieres.ecorce.c);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        R.bkOn = 1;
      }
      const mkc = () => { const c = document.createElement('canvas'); c.width = R.cw; c.height = R.ch; const g = c.getContext('2d'); g.scale(R.cw / W, R.ch / H); return [c, g]; };
      const [cc, gc] = mkc(), [ch, gh] = mkc();
      peindreFoyer(gc, gh, W, H, lay, matieres);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (const [t, c] of [[R.bg, cc], [R.ht, ch]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }

    /* ───────── le caractère du feu : respirations, accalmies, reprises (version v4, réécrite) ───────── */
    function caractere(dt) {
      const k = 1 - Math.exp(-4.5 * dt);
      sInt += (cfg.int - sInt) * k; sDraft += (cfg.draft - sDraft) * k;
      ph1 = (ph1 + dt * 0.43) % TAU; ph2 = (ph2 + dt * 0.71) % TAU;
      if (VT >= nextLull) {
        const r = Math.random();
        if (r < 0.28) { lullT = rnd(0.84, 0.7); nextLull = VT + rnd(4.8, 2.4); }
        else if (r > 0.72) { lullT = rnd(1.33, 1.15); nextLull = VT + rnd(6.7, 3.2); }
        else { lullT = rnd(1.08, 0.94); nextLull = VT + rnd(7.5, 3.5); }
      }
      lull += (lullT - lull) * (1 - Math.exp(-1.15 * dt));
      if (cfg.scene === 'foyer' && VT >= nextPocket) { pocketT = rnd(0.66, 0.34); nextPocket = VT + rnd(3.2, 1.1); }
      pocket += (pocketT - pocket) * (1 - Math.exp(-2.1 * dt));
      if (cfg.scene === 'front') {
        for (const f of foci) {
          if (VT >= f.next) {
            const r = Math.random();
            if (r < 0.3) { f.ts = rnd(0.3, 0.1); f.tw = rnd(0.07, 0.045); f.next = VT + rnd(4.2, 1.8); }
            else if (r > 0.62) { f.ts = rnd(1.49, 1.05); f.tw = rnd(0.106, 0.062); f.next = VT + rnd(4.8, 2.0); }
            else { f.ts = rnd(0.9, 0.52); f.tw = rnd(0.088, 0.052); f.next = VT + rnd(4.8, 2.2); }
            f.vx = rnd(0.0325, -0.0325) + sDraft * 0.028;
          }
          const sl = 1 - Math.exp(-1.55 * dt);
          f.s += (f.ts - f.s) * sl; f.w += (f.tw - f.w) * sl;
          f.vx += (f.anchor - f.x) * 0.32 * dt; f.vx *= Math.exp(-0.65 * dt);
          f.x = clamp(f.x + f.vx * dt, 0.02, 0.98);
        }
      }
    }
    const souffleVivant = () => lull * (1 + 0.11 * Math.sin(ph1) + 0.08 * Math.sin(ph2 * 1.37 + 0.9));

    /* ───────── les bûches (modèle de Fascinations, gestes de la v4) ───────── */
    function bruler(dt) {
      const ox = o2f();
      let crack = 0;
      for (let i = E.length - 1; i >= 0; i--) {
        const e = E[i], S = ESS[e.sp];
        e.age += dt; e.boost *= Math.exp(-dt * 0.9); e.flip *= Math.exp(-0.15 * dt);
        if (e.saltT > 0) { e.saltT -= dt; if (e.saltT <= 0) e.salt = null; }
        e.wet = Math.max(0, e.wet - dt * S.dry * (0.15 + e.glow * 1.6));
        if (e.lit && e.wet > 0.85) { e.lit = false; sonne('eteint'); }
        const voisin = E.some((o) => o !== e && o.lit && o.flame > 0.3 && Math.hypot(o.x - e.x, o.y - e.y) < (o.r + e.r) * 3.2);
        const surBraises = lay && Math.abs(e.x - lay.bed.x) < lay.bed.w && Math.abs(e.y - lay.bed.y) < lay.bed.h * 3 + e.r;
        if (!e.lit && e.wet < 0.4 && ox > 0.25 && (e.glow > 0.3 || voisin || surBraises) && Math.random() < dt * 0.6) e.lit = true;
        const eff = clamp(1 - e.wet * (1.15 - S.wetRes), 0.05, 1);
        const ramp = smooth(0, 2.5, e.age);
        e.flame = e.lit ? eff * smooth(0.03, 0.35, e.mass) * Math.min(1.2, ox) * ramp * (1 + e.boost * 0.7) : Math.max(0, e.flame - dt);
        const tgt = e.lit ? clamp(0.25 + 0.75 * e.char, 0, 1) * (0.35 + 0.65 * Math.min(1.3, ox)) * (1 + e.boost * 0.5) : 0;
        e.glow += (tgt - e.glow) * (1 - Math.exp(-dt * (tgt > e.glow ? 0.5 : 0.08 * (1 + e.wet * 8))));
        const burn = e.lit ? e.flame * 0.8 + e.glow * 0.45 : e.glow * 0.05;
        e.mass -= (dt * burn * (0.55 + 0.9 * sInt)) / S.life;
        e.char = Math.min(1, e.char + dt * burn * 0.045);
        // effondrements : la bûche s'affaisse dans une gerbe d'étincelles
        for (const th of [0.55, 0.3]) if (e.sag < (th === 0.55 ? 1 : 2) && e.mass < th) {
          e.sag++;
          e.y = Math.min(e.y + e.r * 0.45, lay.floor - e.r * 0.5); e.ang *= 0.55;
          const g = geom(e);
          addBurst((g.ax + g.bx) / 2, (g.ay + g.by) / 2 - g.r, 160, 200, 0, -1, 0.65, null);
          sonne('effondre');
        }
        if (e.lit && Math.random() < S.pop * e.glow * dt * (1 + e.boost * 2)) {
          const g = geom(e), h = Math.random();
          addBurst(g.ax + (g.bx - g.ax) * h, g.ay + (g.by - g.ay) * h - g.r * 0.6, 40 + Math.random() * 60, 140, 0, -1, 0.65, null);
          sonne('eclat');
        }
        crack += S.crackle * e.glow * (e.lit ? 1 : 0.2) * (1 + e.boost);
        if (e.mass <= 0.015) { E.splice(i, 1); if (drag && drag.e === e) drag = null; }
      }
      for (let i = rev.length - 1; i >= 0; i--) { rev[i].heat *= Math.exp(-0.14 * dt); if (rev[i].heat < 0.015) rev.splice(i, 1); }
      // le feu s'entretient tout seul : quelqu'un remet une bûche
      if (cfg.auto) {
        const m = E.reduce((s, e) => s + e.mass, 0);
        if (m < 1.5 && VT - lastAdd > 9) ajouterBuche(true);
      }
      crackT += crack * dt * 5;
      let nC = 0;
      while (crackT > 1 && nC < 4) { crackT -= Math.random() * 2; nC++; sonne('crepite', 0.05 + Math.random() * 0.14); }
      if (crackT > 3) crackT = 3;
    }
    function ajouterBuche(auto) {
      if (cfg.scene !== 'foyer' || !lay) return E.length;
      if (E.length >= MAXE) { let k = 0; for (let i = 1; i < E.length; i++) if (E[i].mass < E[k].mass) k = i; E.splice(k, 1); }
      lastAdd = VT;
      const { cx, floor, L } = lay;
      const sp = auto ? ['chene', 'chene', 'bouleau', 'pin'][(Math.random() * 4) | 0] : (Math.random() < 0.7 ? 'chene' : 'bouleau');
      const topY = E.reduce((s, e) => Math.min(s, e.y - e.r), floor);
      const e = addLog(sp, cx + rnd(L * 0.25, -L * 0.25), Math.max(floor - L * 0.3, topY - L * 0.06), L * rnd(1.05, 0.85), rnd(0.18, -0.18), { wet: rnd(0.22, 0.02), lit: false, char: 0, glow: 0 });
      if (e) {
        addBurst(e.x, e.y + e.r, 220, 230, 0, -1, 0.65, null);
        impulsion(e.x, e.y, 0.08 * U, 1, 0, 1, 0.55);
        sonne('buche');
      }
      return E.length;
    }
    function reinitBuches() {
      if (cfg.scene !== 'foyer') return 0;
      E = []; rev = []; drag = null; selId = -1;
      logsDeDepart();
      return E.length;
    }

    /* ───────── outils : impulsions, gerbes, projectiles, effets différés ───────── */
    function impulsion(x, y, r, sorte, dx, dy, str, col) {
      // dx, dy : direction à l'écran (y vers le bas) ; convertie dans le repère du fluide (y vers le haut)
      if (imps.length >= MAXI) imps.shift();
      const l = Math.hypot(dx, dy) || 1;
      imps.push({ x, y, r, k: sorte, dx: dx / l, dy: -dy / l, str, col: col || [0, 0, 0] });
    }
    function addBurst(x, y, n, speed, dx, dy, spread, tint, lifeK) {
      if (!cfg.sparks || !R) return;
      const NP = R.Q.side * R.Q.side;
      if (bursts.length >= 6) bursts.shift();
      const l = Math.hypot(dx, dy) || 1;
      bursts.push({ x, y, p: Math.min(0.35, n / NP), s: speed * (U / 800), dx: dx / l * (l > 0.01 ? 1 : 0), dy: dy / l * (l > 0.01 ? 1 : 0), spread, tint, life: lifeK || 1 });
    }
    function dirLocale(x, y) {
      if (cfg.scene === 'boule') {
        const dx = x - sph.x, dy = y - sph.y, l = Math.hypot(dx, dy);
        if (l < 4) { const a = rnd(TAU); return [Math.cos(a), Math.sin(a)]; }
        return [dx / l, dy / l];
      }
      const vx = sDraft * 0.55, l = Math.hypot(vx, 1);
      return [vx / l, -1 / l];
    }
    function selCouleur(k) { const s = SP.SELS[k] || SP.SELS.cu; return s.col; }
    function depart(tx, ty) {
      if (cfg.scene === 'boule' && ty > H * 0.64) return [tx >= W / 2 ? W * 0.14 : W * 0.86, H * 0.96, 0.14 * H];
      const sx = W / 2 + (tx - W / 2) * 0.25, sy = H * 0.97;
      return [sx, sy, (0.12 + Math.min(0.2, (Math.hypot(tx - sx, ty - sy) / H) * 0.24)) * H];
    }
    function lancer(kind, tx, ty, sel) {
      const [sx, sy, arc] = depart(tx, ty);
      if (proj.length >= 16) proj.shift();
      const dist = Math.hypot(tx - sx, ty - sy) / H;
      proj.push({ kind, sx, sy, tx, ty, arc, t: 0, dur: clamp(0.24 + dist * 0.36, 0.28, 0.56), sel, trail: [], g: gen });
      sonne('lance', kind);
    }
    function effet(kind, x, y, dx, dy, dur, sel) { if (effets.length >= 14) effets.shift(); effets.push({ kind, x, y, dx, dy, t: 0, dur, phase: 0, sel }); }
    function impact(p) {
      const x = p.tx, y = p.ty, [dx, dy] = dirLocale(x, y);
      const ru = U;
      if (p.kind === 'eau') {
        impulsion(x, y, 0.115 * ru, 2, dx, dy, 1.45);
        addBurst(x, y, 18, 120, dx, dy, 0.9, [0.55, 0.62, 0.75, 0.85], 0.6);
        for (const e of E) if (Math.hypot(e.x - x, e.y - y) < 0.2 * ru) { e.wet = Math.min(1, e.wet + 0.55); e.glow *= 0.55; e.flip *= 0.35; }
        for (const r of rev) if (Math.hypot(r.x - x, r.y - y) < 0.2 * ru) r.heat *= 0.3;
        sonne('eau');
      } else if (p.kind === 'essence') {
        impulsion(x, y, 0.095 * ru, 3, dx, dy, 1.45);
        addBurst(x, y, 60, 260, dx, dy, 0.65, null);
        effet('vague', x, y, dx, dy, 0.72);
        for (const e of E) if (Math.hypot(e.x - x, e.y - y) < 0.24 * ru) { e.char = Math.min(1, e.char + 0.32); e.wet = Math.max(0, e.wet - 0.4); e.lit = true; e.boost = 1.6; }
        sonne('essence');
      } else if (p.kind === 'petard') {
        addBurst(x, y, 24, 150, dx, dy, 0.9, [1.4, 1.05, 0.5, 0.6]);
        effet('meche', x, y, dx, dy, 0.32);
        sonne('meche');
      } else if (p.kind === 'sels') {
        const liste = p.sel === 'tous' ? SP.ORDRE : [p.sel];
        liste.forEach((k, i) => {
          const c = selCouleur(k), n = liste.length, a = n > 1 ? (i / (n - 1) - 0.5) * 1.6 : 0;
          const tx = -dy, ty = dx, ox = x + (tx * a + rnd(0.3, -0.3)) * 0.06 * ru * (n > 1 ? 1.4 : 0), oy = y + (ty * a) * 0.06 * ru * (n > 1 ? 1.4 : 0);
          impulsion(ox, oy, (n > 1 ? 0.085 : 0.115) * ru, 5, dx, dy, n > 1 ? 1.25 : 1.5, c);
          if (n === 1) impulsion(x - dy * 0.045 * ru, y + dx * 0.045 * ru, 0.08 * ru, 5, dx, dy, 1.15, c);
          addBurst(ox, oy, n > 1 ? 30 : 70, 200, dx, dy, 0.6, [c[0] * 1.4, c[1] * 1.4, c[2] * 1.4, 0.9]);
        });
        for (const e of E) if (Math.hypot(e.x - x, e.y - y) < 0.2 * ru) { e.salt = p.sel === 'tous' ? SP.ORDRE[(Math.random() * 6) | 0] : p.sel; e.saltT = 14; }
        sonne('sel');
      } else if (p.kind === 'lycopode') {
        addBurst(x, y, 40, 120, dx, dy, 0.8, [1.3, 0.85, 0.25, 0.65]);
        effet('nuage', x, y, dx, dy, 0.92);
        sonne('lycopode');
      } else if (p.kind === 'comete') {
        impulsion(x, y, 0.075 * ru, 7, dx, dy, 1.2, [1.2, 1.05, 0.85]);
        addBurst(x, y, 90, 300, dx, dy, 0.6, [1.6, 1.5, 1.2, 0.92], 1.2);
        effet('comete', x, y, dx, dy, 1.55);
        sonne('comete');
      }
    }
    function effetsDiff(dt) {
      for (let i = effets.length - 1; i >= 0; i--) {
        const e = effets[i]; e.t += dt;
        const t = Math.min(1, e.t / e.dur), tx = -e.dy, ty = e.dx;
        if (e.kind === 'meche') {
          if (Math.random() < 0.45) addBurst(e.x, e.y, 6, 90, e.dx, e.dy, 1, [1.4, 1.05, 0.5, 0.7], 0.5);
          if (t >= 1) {
            impulsion(e.x, e.y, 0.145 * U, 4, e.dx, e.dy, 1.7);
            addBurst(e.x, e.y, 260, 420, e.dx, e.dy, 1.0, [1.55, 1.15, 0.62, 0.55], 1.1);
            for (const l of E) if (Math.hypot(l.x - e.x, l.y - e.y) < 0.25 * U) { l.boost = 1.6; l.x += (l.x - e.x) * 0.08; }
            sonne('petard');
            effets.splice(i, 1);
          }
        } else if (e.kind === 'vague') {
          const sp = (0.04 + t * 0.16) * U, f = (1 - t) * 1.15;
          if (e.t - e.phase > 0.085) {
            e.phase = e.t;
            impulsion(e.x + e.dx * sp * 0.7 + tx * sp * 0.85, e.y + e.dy * sp * 0.7 + ty * sp * 0.85, 0.075 * U, 3, e.dx, e.dy, f * 0.85);
            impulsion(e.x + e.dx * sp * 0.7 - tx * sp * 0.85, e.y + e.dy * sp * 0.7 - ty * sp * 0.85, 0.075 * U, 3, e.dx, e.dy, f * 0.85);
          }
          if (t >= 1) effets.splice(i, 1);
        } else if (e.kind === 'nuage') {
          // les spores flottent un instant, puis s'enflamment en anneau tourbillonnant
          if (t > 0.18 && (e.phase === 0 || e.t - e.phase > 0.09)) {
            if (e.phase === 0) sonne('lycoFeu');
            e.phase = e.t;
            const b = (t - 0.18) / 0.82, rad = (0.085 + b * 0.13) * U;
            const cx = e.x + e.dx * b * 0.11 * U, cy = e.y + e.dy * b * 0.11 * U;
            impulsion(cx, cy, rad, 6, e.dx, e.dy, (1 - b * 0.68) * 1.35);
            addBurst(cx, cy, 30, 220, e.dx, e.dy, 1, [1.45, 0.92, 0.25, 0.65]);
          }
          if (t >= 1) effets.splice(i, 1);
        } else if (e.kind === 'comete') {
          const tr = t * 0.24 * U, wg = Math.sin(e.t * 9.5) * 0.025 * U;
          const cx = e.x + e.dx * tr + tx * wg, cy = e.y + e.dy * tr + ty * wg;
          e.cx = cx; e.cy = cy;
          if (e.t - e.phase > 0.06) {
            e.phase = e.t;
            const f = 1 - t * 0.65;
            impulsion(cx, cy, 0.055 * U, 7, e.dx, e.dy, f * 0.95, [1.25, 1.1, 0.85]);
            addBurst(cx, cy, 30, 260 * f, e.dx, e.dy, 0.7, [1.65, 1.5, 1.2, 0.92]);
          }
          if (t >= 1) effets.splice(i, 1);
        }
      }
    }

    /* ───────── un pas du monde (processeur) ───────── */
    function monde(dt) {
      VT += dt;
      caractere(dt);
      if (cfg.scene === 'foyer') bruler(dt);
      for (let i = proj.length - 1; i >= 0; i--) {
        const p = proj[i]; p.t += dt;
        const t = Math.min(1, p.t / p.dur);
        p.trail.push([p.sx + (p.tx - p.sx) * t, p.sy + (p.ty - p.sy) * t - Math.sin(t * Math.PI) * p.arc]);
        if (p.trail.length > 9) p.trail.shift();
        if (t >= 1) { proj.splice(i, 1); impact(p); }
      }
      effetsDiff(dt);
      if (blow) {
        impulsion(blow.x, blow.y, 0.135 * U, 1, blow.vx, blow.vy, dt * 7.5);
        for (const e of E) if (Math.hypot(e.x - blow.x, e.y - blow.y) < 0.3 * U) e.boost = Math.min(1.6, e.boost + dt * 2.2);
        for (const r of rev) if (Math.hypot(r.x - blow.x, r.y - blow.y) < 0.3 * U) r.heat = Math.min(1.2, r.heat + dt * 0.3);
      }
      micLvl = micro ? micro.niveau(dt) : 0;
      if (micLvl > 0.04) {
        const side = sDraft < -0.08 ? -1 : 1;
        const ty = cfg.scene === 'foyer' ? 0.64 : cfg.scene === 'front' ? 0.76 : 0.5;
        impulsion(W / 2 - side * 0.08 * W, H * ty, 0.28 * U, 1, side * (1.2 + micLvl * 1.1), cfg.scene === 'boule' ? 0 : -0.22, micLvl * dt * 9);
        for (const e of E) e.boost = Math.min(1.6, e.boost + micLvl * dt * 2);
      }
    }

    /* ───────── uniformes ───────── */
    const uEA = new Float32Array(48), uEB = new Float32Array(48), uEG = new Float32Array(48), uEI = new Float32Array(48), uEC = new Float32Array(48), uEK = new Float32Array(48), uL = new Float32Array(48);
    const uIA = new Float32Array(32), uIB = new Float32Array(32), uIC = new Float32Array(32), uFoci = new Float32Array(28), uRev = new Float32Array(24);
    const uBA = new Float32Array(24), uBB = new Float32Array(24), uBC = new Float32Array(24);
    let nL = 0, bedHeat = 0, nImp = 0, nBu = 0;
    function pack() {
      uEA.fill(0); uEB.fill(0); uEG.fill(0); uEI.fill(0); uEC.fill(0); uEK.fill(0); uL.fill(0); uRev.fill(0);
      const life = souffleVivant();
      nL = 0; bedHeat = 0;
      E.forEach((e, i) => {
        const g = geom(e), o = i * 4, S = ESS[e.sp];
        uEA[o] = g.ax; uEA[o + 1] = g.ay; uEA[o + 2] = g.bx; uEA[o + 3] = g.by;
        const salt = e.salt ? SP.SELS[e.salt] : null, sk = salt ? Math.min(1, e.saltT / 4) : 0;
        const fl = (0.5 + 0.5 * n1(VT * 7 + e.seed * 40)) * (0.75 + 0.25 * n1(VT * 2.3 + e.seed * 9));
        const pk = 1 + 0.6 * Math.exp(-Math.pow((e.x / W - pocket) / 0.08, 2));
        const fuel = 4.4 * S.flame * e.flame * life * pk, pilot = e.lit ? 0.62 * Math.min(1, e.flame + 0.25) : 0;
        const smoke = e.wet * (e.glow + e.flame) * 1.5 + (!e.lit ? e.glow * 0.9 : 0);
        const steam = e.wet * (e.glow * 1.2 + e.flame) * 1.6;
        uEB[o] = g.r; uEB[o + 1] = S.code; uEB[o + 2] = e.flame; uEB[o + 3] = clamp(e.flip, 0, 1);
        uEG[o] = e.char; uEG[o + 1] = e.glow; uEG[o + 2] = e.wet; uEG[o + 3] = e.seed;
        uEI[o] = fuel; uEI[o + 1] = pilot; uEI[o + 2] = smoke; uEI[o + 3] = e.seed;
        if (salt) { uEC[o] = salt.col[0] * sk * 2.2; uEC[o + 1] = salt.col[1] * sk * 2.2; uEC[o + 2] = salt.col[2] * sk * 2.2; }
        uEC[o + 3] = steam;
        uEK[o] = S.spark * e.glow * (1 + e.boost * 3) * (e.lit ? 1 : 0.1); uEK[o + 1] = U / 800;
        uL[nL * 4] = (g.ax + g.bx) / 2; uL[nL * 4 + 1] = Math.min(g.ay, g.by) - g.r * 2.2; uL[nL * 4 + 2] = (e.flame * 0.055 * S.flame + e.glow * 0.018 + e.flip * 0.01) * fl * (0.7 + 0.5 * sInt); nL++;
        bedHeat += e.glow * 0.35 + e.flame * 0.15;
      });
      rev.slice(-6).forEach((r, i) => { uRev[i * 4] = r.x; uRev[i * 4 + 1] = r.y; uRev[i * 4 + 2] = r.r; uRev[i * 4 + 3] = r.heat; });
      if (cfg.scene === 'foyer' && lay && nL < 12) {
        const b = lay.bed, hb = clamp(0.25 + bedHeat * 0.5, 0, 1) * (0.6 + 0.5 * sInt);
        uL[nL * 4] = b.x; uL[nL * 4 + 1] = b.y - b.h; uL[nL * 4 + 2] = 0.012 * hb * (0.85 + 0.3 * n1(VT * 3)); nL++;
        bedHeat = hb;
      }
      // les foyers vont chacun leur train, mais leur somme reste dans une plage : jamais tous au creux (le front s'éteignait), jamais tous au plus fort
      let gerbe = 0; for (const f of foci) gerbe += f.s * f.w;
      const eq = foci.length ? clamp(Math.pow(0.5 / Math.max(0.05, gerbe), 0.85), 0.6, 2.6) : 1;
      foci.forEach((f, i) => { uFoci[i * 4] = f.x; uFoci[i * 4 + 1] = f.s * eq * life; uFoci[i * 4 + 2] = f.w; uFoci[i * 4 + 3] = f.phase; });
      nImp = Math.min(imps.length, MAXI);
      uIA.fill(0); uIB.fill(0); uIC.fill(0);
      for (let i = 0; i < nImp; i++) {
        const m = imps[i], o = i * 4;
        uIA[o] = m.x; uIA[o + 1] = m.y; uIA[o + 2] = m.r; uIA[o + 3] = m.k;
        uIB[o] = m.dx; uIB[o + 1] = m.dy; uIB[o + 2] = m.str; uIB[o + 3] = R ? R.GVH : 0;
        uIC[o] = m.col[0]; uIC[o + 1] = m.col[1]; uIC[o + 2] = m.col[2];
      }
      nBu = Math.min(bursts.length, 6);
      uBA.fill(0); uBB.fill(0); uBC.fill(0);
      for (let i = 0; i < nBu; i++) {
        const b = bursts[i], o = i * 4;
        uBA[o] = b.x; uBA[o + 1] = b.y; uBA[o + 2] = b.p; uBA[o + 3] = b.s;
        uBB[o] = b.dx; uBB[o + 1] = b.dy; uBB[o + 2] = b.spread; uBB[o + 3] = b.life;
        if (b.tint) { uBC[o] = b.tint[0]; uBC[o + 1] = b.tint[1]; uBC[o + 2] = b.tint[2]; uBC[o + 3] = b.tint[3]; }
      }
    }
    // la ligne du Front : au-dessus de la barre d'outils, dans l'herbe (l'horizon du pré est à 27 % du bas) ; flammes plus hautes quand l'intensité monte
    const solFront = () => clamp(156 / H, 0.17, 0.26);
    const uSolDe = (P) => P.f('uSol', solFront(), (0.2 + 0.22 * sInt) * (W < H ? 1 : 1.15), W / H);
    const sceneN = () => SCENES.indexOf(cfg.scene);

    /* ───────── un pas de simulation (carte graphique) ───────── */
    function step(dt) {
      const { K, pg, GVW, GVH, GSW, GSH } = R;
      const vt = [1 / GVW, 1 / GVH], st = [1 / GSW, 1 / GSH];
      const g = cfg.g, vent = VENT(), ox = o2f(), sc = sceneN(), life = souffleVivant();
      const wall = sc === 2 ? 0 : sc === 1 ? 2 : 1;
      const gB = sc === 2 ? 1 : g;
      pg.curl.use().t('uVel', R.vel.r).f('uVt', vt[0], vt[1]);
      K.run(pg.curl, R.curl);
      const turb = sc === 0 ? 0.45 : sc === 1 ? 0.5 : 0.5;
      uSolDe(pg.force.use()).t('uVel', R.vel.r).t('uCurl', R.curl).t('uS', R.S.r)
        .f('uVt', vt[0], vt[1]).f('uRes', W, H).f('uCell', GVW / W, GVH / H)
        .f('uDt', dt).f('uBuoy', gB * (sc === 2 ? 1.5 : 1.2) * GVH * (0.75 + 0.45 * sInt)).f('uWeight', g * 0.05 * GVH).f('uVort', 3 + 14 * turb).f('uTurb', turb * 0.14 * GVH).f('uTime', VT)
        .f('uDrag', Math.exp(-dt * 0.35)).f('uWind', sDraft * 0.5 * GVW, 0).f('uJet', 1.1 * GVH * (0.4 + 0.8 * sInt)).f('uVmax', 3 * GVH)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB)
        .i('uNI', nImp).v4('uIA', uIA).v4('uIB', uIB).v4('uFoci', uFoci);
      K.run(pg.force, R.vel.w); R.vel.swap();
      pg.div.use().t('uVel', R.vel.r).f('uVt', vt[0], vt[1]).f('uWall', wall);
      K.run(pg.div, R.div);
      for (let i = 0; i < R.Q.jac; i++) {
        pg.jacobi.use().t('uP', R.prs.r).t('uDiv', R.div).f('uVt', vt[0], vt[1]).f('uWall', wall);
        K.run(pg.jacobi, R.prs.w); R.prs.swap();
      }
      pg.grad.use().t('uP', R.prs.r).t('uVel', R.vel.r).f('uVt', vt[0], vt[1]).f('uWall', wall);
      K.run(pg.grad, R.vel.w); R.vel.swap();
      const kv = Math.exp(-dt * 0.1);
      pg.advect.use().t('uVel', R.vel.r).t('uSrc', R.vel.r).f('uVt', vt[0], vt[1]).f('uDt', dt).f('uKeep', kv, kv, 1, 1);
      K.run(pg.advect, R.vel.w); R.vel.swap();
      // combustible, chaleur, suie, vapeur, sels
      uSolDe(pg.inject.use()).t('uS', R.S.r).t('uC', R.C.r).f('uRes', W, H).f('uDt', dt).f('uTime', VT).f('uFuelK', (0.35 + 1.0 * sInt) * (sc === 0 ? 1 : life)).f('uInt', sInt).f('uDraft', sDraft)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEG', uEG).v4('uEI', uEI).v4('uEC', uEC)
        .f('uBed', sc === 0 && lay ? lay.bed.x : 0, sc === 0 && lay ? lay.bed.y : 0, sc === 0 && lay ? lay.bed.w : 0, sc === 0 && lay ? lay.bed.h : 1)
        .f('uBedK', 0.55 * bedHeat, 0.5 * bedHeat, 0, 0).v4('uRev', uRev)
        .v4('uFoci', uFoci).i('uNI', nImp).v4('uIA', uIA).v4('uIB', uIB).v4('uIC', uIC);
      K.run(pg.inject, R.S.w, R.C.w); R.S.swap(); R.C.swap();
      imps = []; nImp = 0;
      const gg = clamp(sc === 2 ? 1 : g, 0, 1);
      pg.react.use().t('uS', R.S.r).t('uC', R.C.r).f('uSt', st[0], st[1]).f('uDt', dt)
        .f('uO2', ox).f('uIgn', 0.3).f('uBurn', BURN).f('uHeat', 1.55).f('uSoot', (sc === 0 ? 1.1 : sc === 1 ? 0.55 : 0.7) * (0.02 + 0.98 * gg)).f('uRad', 0.5).f('uConv', (sc === 0 ? 0.36 : sc === 1 ? 0.45 : 0.9) * (0.25 + 0.75 * gg)).f('uVent', sc === 2 ? 1 : vent)
        .f('uDiff', 1.5 + 5 * (1 - gg), 2 + 22 * (1 - gg), 0.8, 1.2);
      K.run(pg.react, R.S.w, R.C.w); R.S.swap(); R.C.swap();
      const ks = Math.exp(-dt * (cfg.smoke ? (sc === 0 ? 0.45 : 0.9) : 2.5));
      pg.advect2.use().t('uVel', R.vel.r).t('uS', R.S.r).t('uC', R.C.r).f('uVt', vt[0], vt[1]).f('uRes', W, H).f('uDt', dt)
        .f('uKeepS', Math.exp(-dt * 0.12), Math.exp(-dt * 0.5), ks, Math.exp(-dt * 0.7)).f('uKeepC', Math.exp(-dt * 0.42), Math.exp(-dt * 0.42), Math.exp(-dt * 0.42), 1).f('uTop', Math.exp(-dt * 3))
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r);
      K.run(pg.advect2, R.S.w, R.C.w); R.S.swap(); R.C.swap();
      // étincelles
      const NP = R.Q.side * R.Q.side;
      const spawnK = cfg.sparks ? ((sc === 0 ? 40 * Math.max(1, E.length) : sc === 1 ? 170 : 150) / NP) * (U / 800) * (0.5 + 0.7 * sInt) * life : 0;
      uSolDe(pg.part.use()).t('uP', R.P.r).t('uQ', R.Pq.r).t('uT', R.Pt.r).t('uVel', R.vel.r).f('uRes', W, H).f('uCell', GVW / W, GVH / H)
        .f('uDt', dt).f('uTime', VT % 1000).f('uG', sc === 2 ? 0 : clamp(g, 0, 2) * (U / 800)).f('uSpawnK', spawnK).f('uShellK', 1)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEK', uEK).v4('uFoci', uFoci)
        .i('uNB', nBu).v4('uBA', uBA).v4('uBB', uBB).v4('uBC', uBC);
      K.run(pg.part, R.P.w, R.Pq.w, R.Pt.w); R.P.swap(); R.Pq.swap(); R.Pt.swap();
      bursts = []; nBu = 0;
    }

    /* ───────── rendu ───────── */
    function etincelles(cible, w, gain, streak, ldr) {
      const { K, gl, pg } = R;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      pg.spark.use().t('uP', R.P.r).t('uQ', R.Pq.r).t('uT', R.Pt.r).t('uBB', R.bb).f('uRes', W, H).i('uSide', R.Q.side)
        .f('uStreak', streak).f('uGain', gain).f('uW', w).f('uLdr', ldr ? 1 : 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.fb : null);
      gl.viewport(0, 0, cible ? cible.w : R.cw, cible ? cible.h : R.ch);
      gl.bindVertexArray(K.vao);
      gl.drawArrays(gl.TRIANGLES, 0, R.Q.side * R.Q.side * 6);
      gl.disable(gl.BLEND);
    }
    function rendu() {
      const { K, pg } = R;
      const sc = sceneN(), ox = o2f(), vent = VENT(), dec = 1;
      if (sc === 2) {
        pg.vol.use().t('uBB', R.bb).t('uC', R.C.r).f('uRes', W, H).f('uTime', VT).f('uInt', sInt).f('uDraft', sDraft).f('uSph', sph.x, sph.y, sph.r).f('uSteps', R.Q.steps)
          .t('uAvant', R.V.r).f('uGarde', R.vT >= 0 && VT > R.vT && VT - R.vT < 0.2 ? Math.exp(-(VT - R.vT) / 0.045) : 0);
        K.run(pg.vol, R.V.w); R.V.swap(); R.vT = VT;
      }
      uSolDe(pg.emit.use()).t('uS', R.S.r).t('uC', R.C.r).t('uBB', R.bb).t('uV', R.V.r).f('uRes', W, H).f('uGS', R.GSW, R.GSH).f('uTime', VT)
        .f('uO2', ox).f('uIgn', 0.3).f('uBurn', BURN).f('uVent', vent).f('uFlame', 1).f('uSalt', 2.4).f('uBlue0', (sc === 1 ? 0.025 : 0.06) + 0.5 * (1 - clamp(cfg.g, 0, 1))).f('uWob', 1.2).f('uDecor', dec).f('uInt', sInt).f('uDetail', 1)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEG', uEG)
        .f('uBed', sc === 0 && lay ? lay.bed.x : 0, sc === 0 && lay ? lay.bed.y : 0, sc === 0 && lay ? lay.bed.w : 0, sc === 0 && lay ? lay.bed.h : 1)
        .f('uBedK', 0, 0, bedHeat, 0).v4('uRev', uRev);
      K.run(pg.emit, R.E);
      if (cfg.sparks) etincelles(R.E, 1.5, 1.6, 0.03, false);
      // halo : pyramide de réductions (moyenne de Karis au premier palier), puis remontée en tente
      let src = R.E;
      R.D.forEach((d, i) => { pg.down.use().t('uT', src).f('uTx', 1 / src.w, 1 / src.h).f('uFirst', i === 0 ? 1 : 0); K.run(pg.down, d); src = d; });
      let small = R.D[4];
      for (let i = 3; i >= 0; i--) {
        pg.up.use().t('uSmall', small).t('uCur', R.D[i]).f('uTx', 1 / small.w, 1 / small.h).f('uK', 0.9);
        K.run(pg.up, R.Up[i]); small = R.Up[i];
      }
      uSolDe(pg.comp.use()).t('uBg', R.bg).t('uHt', R.ht).t('uBark', R.bk).f('uBarkOn', R.bkOn).f('uFond', sc === 1 ? R.fond : 0).t('uS', R.S.r).t('uE', R.E).t('uBl', R.Up[0]).t('uLt', R.Up[2])
        .f('uRes', W, H).f('uHtx', 1.5 / R.cw, 1.5 / R.ch).f('uTime', VT).f('uAmb', 0.05).f('uAmbCol', 1, 0.92, 0.85)
        .f('uBloom', 0.42 * cfg.glow).f('uSmoke', cfg.smoke ? 0.65 : 0).f('uExpo', sc === 0 ? 1.12 : sc === 1 ? 1.25 : 1.05).f('uDecor', dec).f('uVig', sc === 0 ? 0.62 : 0.25).f('uRelief', 5)
        .f('uInt', sInt).i('uScene', sc).f('uSph', sph.x, sph.y, sph.r).i('uNL', sc === 0 ? nL : 0).v4('uL', uL).i('uSel', selId)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEG', uEG).v4('uEC', uEC);
      K.run(pg.comp, null);
      // second tracé des étincelles, net, à pleine définition (le premier nourrit le halo)
      if (cfg.sparks) etincelles(null, 0.85, 0.95, 0.025, true);
    }

    /* ───────── l'interface tracée par-dessus : visée, projectiles, mèches, souffle ───────── */
    const TEINTE = { eau: '#7cd4ff', essence: '#ff9b38', petard: '#ff5a47', lycopode: '#ffd15c', comete: '#fff3cc' };
    const teinte = (k, sel) => (k === 'sels' ? (sel === 'tous' ? '#ffffff' : (SP.SELS[sel] || SP.SELS.cu).css) : TEINTE[k] || '#f5b67a');
    function dessinerHud() {
      const d = dpr(), hw = Math.round(W * d), hh = Math.round(H * d);
      if (hud.width !== hw || hud.height !== hh) { hud.width = hw; hud.height = hh; }
      const g = hctx;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hw, hh);
      if (!aim && !proj.length && !blow && !effets.some((e) => e.kind === 'meche' || e.kind === 'nuage')) return;
      g.setTransform(d, 0, 0, d, 0, 0);
      g.lineCap = 'round';
      if (aim) {
        const c = teinte(aim.kind, cfg.sel);
        g.strokeStyle = c; g.globalAlpha = 0.65; g.lineWidth = 2; g.setLineDash([6, 8]);
        g.beginPath();
        for (let i = 0; i <= 22; i++) { const t = i / 22, x = aim.sx + (aim.tx - aim.sx) * t, y = aim.sy + (aim.ty - aim.sy) * t - Math.sin(t * Math.PI) * aim.arc; i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke(); g.setLineDash([]);
        g.globalAlpha = 0.9; g.beginPath(); g.arc(aim.tx, aim.ty, 16, 0, TAU); g.stroke();
        g.fillStyle = c; g.beginPath(); g.arc(aim.tx, aim.ty, 3.5, 0, TAU); g.fill();
      }
      for (const p of proj) {
        const c = teinte(p.kind, p.sel);
        for (let i = 1; i < p.trail.length; i++) {
          const a = i / p.trail.length;
          g.strokeStyle = c; g.globalAlpha = a * 0.72; g.lineWidth = Math.max(1.5, a * (p.kind === 'eau' ? 6 : 4.5));
          g.beginPath(); g.moveTo(p.trail[i - 1][0], p.trail[i - 1][1]); g.lineTo(p.trail[i][0], p.trail[i][1]); g.stroke();
        }
        const h = p.trail[p.trail.length - 1]; if (!h) continue;
        g.globalAlpha = 1; g.shadowBlur = 14; g.shadowColor = c; g.fillStyle = c;
        if (p.kind === 'petard') { g.save(); g.translate(h[0], h[1]); g.rotate(p.t * 18); g.fillStyle = '#c92a2a'; g.beginPath(); g.roundRect ? g.roundRect(-9, -4, 18, 8, 3) : g.rect(-9, -4, 18, 8); g.fill(); g.fillStyle = '#ffe58f'; g.beginPath(); g.arc(11, 0, 3, 0, TAU); g.fill(); g.restore(); }
        else if (p.kind === 'sels') { for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(h[0] + Math.cos(k * 1.7 + p.t * 8) * 5, h[1] + Math.sin(k * 2.1 + p.t * 8) * 5, 3, 0, TAU); g.fill(); } }
        else { g.beginPath(); g.arc(h[0], h[1], p.kind === 'comete' ? 6 : 5, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(h[0], h[1], 2.2, 0, TAU); g.fill(); }
        g.shadowBlur = 0;
      }
      for (const e of effets) {
        if (e.kind === 'meche') {
          const r = 5 + Math.sin(e.t * 45) * 3;
          g.globalAlpha = 0.95; g.shadowBlur = 16; g.shadowColor = '#ffaa33'; g.fillStyle = '#fff4cc';
          g.beginPath(); g.arc(e.x, e.y, Math.max(1, r), 0, TAU); g.fill(); g.shadowBlur = 0;
        } else if (e.kind === 'nuage' && e.t / e.dur < 0.22) {
          const gr = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, 16 + e.t * 110);
          gr.addColorStop(0, 'rgba(255,214,120,.5)'); gr.addColorStop(1, 'rgba(255,214,120,0)');
          g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(e.x, e.y, 16 + e.t * 110, 0, TAU); g.fill();
        }
      }
      if (blow) {
        const l = Math.hypot(blow.vx, blow.vy) || 1, dx = blow.vx / l, dy = blow.vy / l, px = -dy, py = dx;
        g.strokeStyle = 'rgba(255,238,215,.34)'; g.lineWidth = 2; g.globalAlpha = 1;
        for (let i = -1; i <= 1; i++) {
          const s = ((VT * 110 + i * 24) % 44) - 10, x = blow.x + px * i * 11 + dx * s, y = blow.y + py * i * 11 + dy * s;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * 26, y + dy * 26); g.stroke();
        }
      }
      g.globalAlpha = 1;
    }

    /* ───────── boucle, cadence, mise en pause ───────── */
    let ips = 60, nImg = 0, baisses = 0, tScene = 0;
    // juge commun (briques/qualite) : baisse ET remonte entre léger, normal et fin ; un choix explicite de la personne le met en veilleuse.
    // Sous automate (navigator.webdriver) il ne juge pas, sauf banc (opt.banc) ; sans la brique, l'ancien garde-fou (deux baisses).
    const AUTO = !navigator.webdriver && opt.qualiteAuto !== false;
    const lent = { n: 0, somme: 0, plein: 0, max: 0.3, etat: 'plein', fin: 0 };
    function essaiPas(brut) {
      if (brut <= 0 || brut > 1) return lent.max;
      if (lent.etat === 'fixe') { if (brut < 0.06 || VT > lent.fin) { lent.etat = 'plein'; lent.max = 0.3; lent.n = lent.somme = 0; } return lent.max; }
      lent.n++; lent.somme += brut;
      if (lent.n < 12) return lent.max;
      const moy = lent.somme / lent.n; lent.n = lent.somme = 0;
      if (lent.etat === 'plein') { if (moy > 0.11) { lent.plein = moy; lent.etat = 'essai'; lent.max = 0.07; } }
      else { lent.etat = 'fixe'; lent.max = moy < lent.plein * 0.65 ? 0.07 : 0.3; lent.fin = VT + 30; }
      return lent.max;
    }
    function boucle(now) {
      raf = 0;
      if (detruit || lost || document.hidden || cfg.pause) return;
      const brut = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      const dt = clamp(brut, 0, 0.3);
      if (brut > 0 && brut < 0.5) ips += (1 / brut - ips) * 0.05;
      if (repli) { repli.image(now, dt, cfg); } else {
        // temps réel même à cadence basse (jusqu'à 300 ms par image) ; si ce sont les pas eux-mêmes qui coûtent, on y renonce (sinon chaque image appellerait encore plus de pas)
        let left = Math.min(dt, essaiPas(brut)) * cfg.vitesse;
        while (left > 1e-4) { const h = Math.min(left, 0.035); monde(h); pack(); step(h); left -= h; }
        rendu();
        if (son && son.maj) {
          let pw = 0;
          if (cfg.scene === 'foyer') for (const e of E) pw += e.flame + e.glow * 0.15; else pw = 1.2 * sInt * lull;
          try { son.maj(pw, sDraft, dt, E.reduce((s, e) => s + e.boost, 0)); } catch (e) { /* rien */ }
        }
        // qualité : baisser tôt, au plus deux fois, jamais pendant la contemplation
        if (juge) { if ((AUTO || opt.banc) && brut > 0) juge.mesurer(brut); }
        else if (AUTO && ++nImg === 90 && tScene < 15 && baisses < 2 && ips < 27) {
          const i = ORDRE_Q.indexOf(cfg.q);
          if (i < ORDRE_Q.length - 1) { baisses++; regler({ qualite: ORDRE_Q[i + 1] }); }
        }
        tScene += dt;
      }
      dessinerHud();
      planifier();
    }
    function planifier() { if (!raf && !detruit && !lost && !document.hidden && !cfg.pause) { raf = requestAnimationFrame(boucle); } }
    function onVis() {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; blow = null; if (micro) { micro.arreter(); micro = null; if (opt.quandMicro) opt.quandMicro(false, 'onglet caché : micro coupé'); } }
      else { last = 0; planifier(); }
    }
    document.addEventListener('visibilitychange', onVis);

    function redimensionner() {
      const w = Math.max(2, hote.clientWidth || window.innerWidth), h = Math.max(2, hote.clientHeight || window.innerHeight);
      if (Math.abs(w - W) < 1 && Math.abs(h - H) < 1) return;
      const sx = w / W, sy = h / H, sU = Math.min(h, w * 1.4) / U;
      W = w; H = h;
      if (repli) { repli.taille(W, H); return; }
      const ancien = R;
      try { R = initGL(cfg.q); } catch (e) { basculerRepli(e); return; }
      ancien.K.free();
      layout();
      for (const e of E) { e.x *= sx; e.y *= sy; e.len *= sU; e.r *= sU; }
      for (const r of rev) { r.x *= sx; r.y *= sy; r.r *= sU; }
      proj = []; aim = null; blow = null;
      peindre();
      for (let i = 0; i < 40; i++) { monde(1 / 30); pack(); step(1 / 30); }
      bursts = []; imps = []; rendu();
    }
    let rTimer = 0;
    const onResize = () => { clearTimeout(rTimer); rTimer = setTimeout(redimensionner, 120); };
    window.addEventListener('resize', onResize);
    let ro = null;
    try { ro = new ResizeObserver(onResize); ro.observe(hote); } catch (e) { /* ancien navigateur */ }

    function basculerRepli(err) {
      if (repli) return;
      try { console.info('Feu : repli sans WebGL2 (' + (err && err.message ? err.message : err) + ')'); } catch (e) { /* rien */ }
      try { if (R) R.K.lose(); } catch (e) { /* rien */ }
      R = null;
      const neuf = document.createElement('canvas');
      neuf.style.cssText = canvas.style.cssText;
      canvas.replaceWith(neuf);
      repli = window.FEU_REPLI.creer(neuf, W, H, cfg);
      cfg.tool = cfg.tool === 'buches' ? 'souffle' : cfg.tool;
    }

    /* ───────── démarrage ───────── */
    try {
      R = initGL(cfg.q);
      setScene(cfg.scene);
    } catch (e) {
      basculerRepli(e);
      layout();
    }
    planifier();

    /* ───────── API ───────── */
    function regler(o) {
      let qv = o.qualite;
      if (qv === 'auto') { if (juge) { juge.mode('auto'); qv = juge.niveau; } else qv = null; }
      else if (qv && QUAL[qv] && juge && !o.deJuge) juge.mode(qv);   // choix explicite : le juge s'arrête à ce niveau (rappelle regler avec deJuge)
      if (qv && QUAL[qv] && qv !== cfg.q && !repli) {
        try { const old = R; R = initGL(qv); cfg.q = qv; old.K.free(); peindre(); for (let i = 0; i < 40; i++) { monde(1 / 30); pack(); step(1 / 30); } bursts = []; imps = []; rendu(); } catch (e) { console.warn(e); }   // redessiné aussitôt : un canevas qu'on vient de redimensionner est noir
      }
      if (o.scene && o.scene !== cfg.scene) { setScene(o.scene); tScene = 0; nImg = 0; }
      if (o.intensite != null) cfg.int = clamp(+o.intensite, 0.15, 1);
      if (o.tirage != null) cfg.draft = clamp(+o.tirage, -1, 1);
      if (o.outil && OUTILS.includes(o.outil)) { cfg.tool = o.outil === 'buches' && cfg.scene !== 'foyer' ? 'souffle' : o.outil; aim = null; blow = null; if (drag) { drag = null; selId = -1; } }
      if (o.sel) cfg.sel = o.sel;
      if (o.halo != null) cfg.glow = +o.halo;
      if (o.fumee != null) cfg.smoke = !!o.fumee;
      if (o.etincelles != null) cfg.sparks = !!o.etincelles;
      if (o.gravite != null) cfg.g = clamp(+o.gravite, 0, 2.5);
      if (o.oxygene != null) cfg.o2 = clamp(+o.oxygene, 12, 35);
      if (o.auto != null) cfg.auto = !!o.auto;
      if (o.vitesse != null) cfg.vitesse = clamp(+o.vitesse, 0.25, 3);
      if (o.pause != null) { cfg.pause = !!o.pause; if (!cfg.pause) { last = 0; planifier(); } }
      if (repli) repli.regler(cfg);
    }
    function pointeur(type, x, y, ts) {
      const t = cfg.tool;
      if (repli) { repli.pointeur(type, x, y, cfg); return; }
      if (type === 'bas') {
        if (t === 'buches') {
          if (cfg.scene !== 'foyer') return;
          const e = nearest(x, y, Math.max(16, 0.035 * U));
          if (e) { drag = { e, ox: e.x - x, oy: e.y - y, sx: x, sy: y, rx: e.x, ry: e.y, t0: ts ?? performance.now(), moved: false }; selId = E.indexOf(e); }
          return;
        }
        if (t === 'souffle') {
          let vx, vy;
          if (cfg.scene === 'boule') { const dx = x - sph.x, dy = y - sph.y, l = Math.hypot(dx, dy) || 1; vx = dx / l; vy = dy / l; }
          else { vx = x < W / 2 ? 0.9 : -0.9; vy = -0.45; }
          blow = { x, y, vx, vy };
          sonne('souffle');
          return;
        }
        const [sx, sy, arc] = depart(x, y);
        aim = { kind: t, sx, sy, tx: x, ty: y, arc };
      } else if (type === 'bouge') {
        if (drag) {
          const e = drag.e;
          if (!E.includes(e)) { drag = null; selId = -1; return; }
          e.x = clamp(x + drag.ox, lay.ox + lay.ow * 0.12, lay.ox + lay.ow * 0.88);
          e.y = clamp(y + drag.oy, lay.oy + lay.oh * 0.35, lay.floor - e.r * 0.5);
          if (Math.hypot(x - drag.sx, y - drag.sy) > 0.016 * U) drag.moved = true;
          // déplacer une bûche découvre les braises qui couvaient dessous
          if (Math.hypot(e.x - drag.rx, e.y - drag.ry) > 0.036 * U) {
            rev.push({ x: drag.rx, y: drag.ry + e.r * 0.4, r: 0.07 * U, heat: 1 }); if (rev.length > 6) rev.shift();
            addBurst(drag.rx, drag.ry, 50, 150, (e.x - drag.rx) * 0.02, -1, 0.7, null);
            drag.rx = e.x; drag.ry = e.y;
            sonne('braises');
          }
          return;
        }
        if (blow) {
          const dx = x - blow.x, dy = y - blow.y, l = Math.hypot(dx, dy);
          if (l > 0.5) { const k = Math.min(1.5, 0.75 + (l / U) * 16); blow.vx = blow.vx * 0.45 + (dx / l) * k * 0.55; blow.vy = blow.vy * 0.45 + (dy / l) * k * 0.55; }
          blow.x = x; blow.y = y;
          return;
        }
        if (aim) { const [sx, sy, arc] = depart(x, y); Object.assign(aim, { sx, sy, tx: x, ty: y, arc }); }
      } else if (type === 'haut') {
        if (drag) {
          const e = drag.e;
          if (E.includes(e) && !drag.moved && (ts ?? performance.now()) - drag.t0 < 320) {
            // toucher une bûche la retourne : sa face rougeoyante regarde le ciel
            e.ang += 0.36; if (e.ang > 0.48) e.ang -= 0.92;
            e.flip = Math.min(1, 0.35 + e.char * 0.72);
            e.glow = Math.max(e.glow, 0.5); e.lit = e.wet < 0.6;
            rev.push({ x: e.x, y: e.y + e.r * 0.5, r: 0.06 * U, heat: 0.9 }); if (rev.length > 6) rev.shift();
            addBurst(e.x, e.y, 70, 180, 0, -1, 0.7, null);
            impulsion(e.x, e.y, 0.075 * U, 1, rnd(0.2, -0.2), -1, 0.6);
            sonne('retourne');
          }
          drag = null; selId = -1;
          return;
        }
        if (blow) { blow = null; return; }
        if (aim) { lancer(aim.kind, aim.tx, aim.ty, cfg.sel); aim = null; }
      } else if (type === 'annule') { drag = null; selId = -1; blow = null; aim = null; }
    }
    async function souffleMicro(on, Micro) {
      if (!on) { if (micro) micro.arreter(); micro = null; return { actif: false }; }
      if (micro) return { actif: true };
      if (!Micro) return { actif: false, erreur: 'détecteur absent' };
      const m = new Micro();
      const r = await m.demarrer(() => { if (micro !== m) return; micro = null; if (opt.quandMicro) opt.quandMicro(false); });
      if (detruit) { m.arreter(); return { actif: false }; }
      if (r.ok) { micro = m; return { actif: true }; }
      return { actif: false, erreur: r.erreur };
    }
    function detruire() {
      if (juge) juge.detruire();
      detruit = true; cancelAnimationFrame(raf); raf = 0;
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      if (ro) ro.disconnect();
      if (micro) micro.arreter();
      if (R) { R.K.free(); R.K.lose(); }
      if (repli) repli.detruire();
      hote.innerHTML = '';
    }
    function mesurer(x, y) {
      if (!R) return null;
      try {
        const u = x / W, v = 1 - y / H;
        const s = R.K.read(R.S.r, u * R.GSW, v * R.GSH);
        return { T: s[0], F: s[1], suie: s[2], vapeur: s[3], kelvins: 300 + s[0] * 1250 };
      } catch (e) { return null; }
    }
    return {
      regler, pointeur, souffleMicro, detruire, mesurer,
      // [Lot 5] photo de la scène seule : le canevas de la scène (le HUD de visée, de projectiles et de souffle, posé par-dessus,
      // n'y est pas) ; en pause la boucle est arrêtée, on redessine donc l'état courant avant de copier, dans la même tâche
      photo() {
        const cv = hote.querySelector('canvas');                  // la scène (le repli 2D en remplace le canevas)
        if (detruit || lost || !cv || !cv.width) return Promise.resolve(null);
        if (R && !repli) { try { rendu(); } catch (e) { /* on copie ce qu'il y a */ } }
        const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
        c.getContext('2d').drawImage(cv, 0, 0);
        return Promise.resolve(c);
      },
      get _R() { return R; }, // pour les essais automatisés
      ajouterBuche: () => ajouterBuche(false), reinitBuches,
      get etat() {
        return {
          scene: cfg.scene, outil: cfg.tool, sel: cfg.sel, ips: Math.round(ips), qualite: cfg.q, qualiteAuto: !!juge && juge.mode() === 'auto', juge: juge ? juge.stats() : null, repli: !!repli, pause: cfg.pause,
          grille: R ? [R.GVW, R.GVH, R.GSW, R.GSH] : null, etincelles: R ? R.Q.side * R.Q.side : 0, image: R ? [R.cw, R.ch] : null,
          buches: E.length, projectiles: proj.length, effets: effets.length, impulsions: imps.length, braises: rev.length, souffle: !!blow, micro: micLvl, temps: VT, gen,
          buchesPos: E.map((e) => ({ x: e.x, y: e.y, r: e.r, flip: e.flip, lit: e.lit, wet: e.wet })),
        };
      },
    };
  }

  window.FEU = { creer, SCENES, OUTILS, QUAL };
})();
