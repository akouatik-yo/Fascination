/* Voyages — briques/feu · le moteur : fluide sur la carte graphique, scènes, huit outils, émetteurs
   FEU.creer(hote, réglages) → { regler, pointeur, ajouterBuche, reinitBuches, souffleMicro, detruire, etat,
     emetteurs, bouffee, eclats, eclair, murs, images, image, decor, sur, lire, temperature, avancer… }
   Scènes de plein air (« atelier », « epreuves », « geant ») : un sol, un ciel, un décor ; tout le feu vient des émetteurs.
   Trois scènes premières : « Le Foyer » (bûches à déplacer, retourner, ajouter), « Front de feu » (toute la largeur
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
  const SCENES = ['foyer', 'front', 'boule', 'atelier', 'epreuves', 'geant'];
  /* genre : 0 âtre, 1 front, 2 boule, 3 plein air. sol : hauteur du sol (part de l'écran) ; metres : hauteur d'écran en mètres ;
     temps : un grand feu bouge lentement (l'écoulement va comme la racine de la taille) ; fuite : l'air entre et sort de face. */
  const GENRES = {
    foyer: { g: 0, sc: 1.18, temps: 1, buoy: 1.7, turb: 0.62, conv: 0.8, suie: 1.1, brule: 1.5, tenue: 0.45, fuite: 0.03, trainee: 0.5 },
    front: { g: 1, sc: 1, temps: 1, buoy: 1.2, turb: 0.5, conv: 0.45, suie: 0.55, brule: 1, tenue: 0.9, fuite: 0, trainee: 0.35 },
    boule: { g: 2, sc: 1, temps: 1, buoy: 1.5, turb: 0.5, conv: 0.9, suie: 0.7, brule: 1, tenue: 0.9, fuite: 0, trainee: 0.35 },
    atelier: { g: 3, sc: 1.1, temps: 0.9, buoy: 1.9, turb: 0.6, conv: 0.48, suie: 1, brule: 1.3, tenue: 0.22, fuite: 0.09, trainee: 0.4, sol: 0.8, metres: 5 },
    epreuves: { g: 3, sc: 1.1, temps: 0.9, buoy: 1.9, turb: 0.6, conv: 0.48, suie: 1, brule: 1.3, tenue: 0.22, fuite: 0.09, trainee: 0.4, sol: 0.8, metres: 5 },
    geant: { g: 3, sc: 1.15, temps: 0.55, fin: 1.7, eclat: 0.36, voile: 1, buoy: 1.3, turb: 1.1, conv: 1.5, suie: 1.1, brule: 1.3, tenue: 0.16, fuite: 0.16, trainee: 0.8, sol: 0.86, metres: 34 },
  };
  const MAXEM = 1000, PAS_EM = 24, MAXGERBE = 14, MAXMUR = 400, LX = 96, LY = 54, VMAX = 2400;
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
      const pret = PRETS.get(gl), prete = pret && pret.get((vs || VS) + fs);
      let p = prete && gl.getProgramParameter(prete, gl.LINK_STATUS) ? prete : null;
      if (!p) {
        p = gl.createProgram();
        const a = shader(gl.VERTEX_SHADER, vs || VS), b = shader(gl.FRAGMENT_SHADER, fs);
        gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
        gl.deleteShader(a); gl.deleteShader(b);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('liaison : ' + gl.getProgramInfoLog(p));
        all.prog.push(p);
      }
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
      else { const f32 = fmt === 'f32' && full; if (fmt === 'u8') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); else gl.texImage2D(gl.TEXTURE_2D, 0, f32 ? gl.RGBA32F : gl.RGBA16F, w, h, 0, gl.RGBA, f32 ? gl.FLOAT : gl.HALF_FLOAT, null); }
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
    let defaut = null;   // cible qui remplace l'écran (option « calque »)
    const mfb = gl.createFramebuffer(); all.fb.push(mfb);
    const ATT = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2];
    function run(P, out, out2, out3) {
      if (out2) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, mfb);
        const o = [out, out2, out3].filter(Boolean);
        o.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[k], gl.TEXTURE_2D, t.tex, 0));
        gl.drawBuffers(ATT.slice(0, o.length));
      } else gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : defaut && defaut.fb);
      gl.viewport(0, 0, out ? out.w : defaut ? defaut.w : canvas.width, out ? out.h : defaut ? defaut.h : canvas.height);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (out2) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[1], gl.TEXTURE_2D, null, 0);
        if (out3) gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[2], gl.TEXTURE_2D, null, 0);
        gl.drawBuffers([ATT[0]]);
      }
    }
    function rend(t) { const i = all.tex.indexOf(t.tex), j = all.fb.indexOf(t.fb); if (i >= 0) all.tex.splice(i, 1); if (j >= 0) all.fb.splice(j, 1); gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    // sortie multiple sans dessin : à l'appelant de tracer, puis de relâcher
    function vers(o) { gl.bindFramebuffer(gl.FRAMEBUFFER, mfb); o.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[k], gl.TEXTURE_2D, t.tex, 0)); gl.drawBuffers(ATT.slice(0, o.length)); gl.viewport(0, 0, o[0].w, o[0].h); }
    function relache(n) { for (let k = 1; k < n; k++) gl.framebufferTexture2D(gl.FRAMEBUFFER, ATT[k], gl.TEXTURE_2D, null, 0); gl.drawBuffers([ATT[0]]); }
    function clear(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    function read(t, x, y) { const o = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(clamp(x | 0, 0, t.w - 1), clamp(y | 0, 0, t.h - 1), 1, 1, gl.RGBA, gl.FLOAT, o); return o; }
    function free() {
      if (gl.isContextLost()) return;
      all.tex.forEach((t) => gl.deleteTexture(t)); all.fb.forEach((f) => gl.deleteFramebuffer(f)); all.prog.forEach((p) => gl.deleteProgram(p));
      all.tex.length = all.fb.length = all.prog.length = 0;
    }
    function lose() { try { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (err) { /* rien */ } }
    return { gl, full, program, texture, target, double, run, clear, read, rend, vers, relache, free, lose, vao, sortieSur: (t) => { defaut = t; } };
  }

  /* option « calque » : les programmes compilés d'avance, un par un, sans figer la page de l'hôte (FEU.preparer) ; ils restent, le moteur les reprend */
  const PRETS = new WeakMap();
  async function preparer(canvas) {
    const gl = canvas.getContext('webgl2'), G = window.FEU_GLSL;
    if (!gl || PRETS.has(gl)) return;
    const m = new Map(), par = gl.getExtension('KHR_parallel_shader_compile'), souffle = () => new Promise((ok) => setTimeout(ok, 40));
    const liste = Object.keys(G.FS).map((k) => [G.VS, G.FS[k]]).concat([[G.VS_SPARK, G.FS_SPARK], [G.VS_EMET, G.FS_EMET], [G.VS_BOITE, G.FS_BOITE], [G.VS_SPR, G.FS_SPR]]);
    for (const [vs, fs] of liste) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s); }
      gl.linkProgram(p); m.set(vs + fs, p);
      if (!par) gl.getProgramParameter(p, gl.LINK_STATUS);   // sans compilation en parallèle : on en force un seul par tour
      await souffle();
    }
    if (par) while (![...m.values()].every((p) => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) await souffle();
    /* certains pilotes finissent de compiler au premier dessin : un point caché par programme, un par tour */
    const t = gl.createTexture(), fb = gl.createFramebuffer(), vide = gl.createVertexArray();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 1, 1);   // le format des champs du fluide
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    for (const p of m.values()) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, 1, 1); gl.useProgram(p); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
      await souffle();
    }
    gl.deleteFramebuffer(fb); gl.deleteTexture(t); gl.deleteVertexArray(vide);
    PRETS.set(gl, m);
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

  /* ───────── le décor du foyer, peint au canevas : couleur, relief (rouge), ouverture de l'âtre (vert), éclairage direct (bleu) ─────────
   * gc couleur, gh relief en gris, gm masque (vert : l'âtre, d'où la flamme se voit ; bleu : ce que le feu éclaire de plein fouet). */
  function peindreFoyer(gc, gh, gm, W, H, lay, M) {
    M = M || {};
    const { cx, ow, ox, oy, mw, yF, yB, bx, bw, bh } = lay, u = H / 800;
    const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const paveSur = (k, x, y, w, h, tw, px, py, sy, sombre) => {
      if (!M[k]) return false;
      try {
        paver(gc, M[k].c, x, y, w, h, tw, px, py, sy); paver(gh, M[k].h, x, y, w, h, tw, px, py, sy);
        if (sombre) R(gc, 'rgba(0,0,0,' + sombre + ')', x, y, w, h);
        return true;
      } catch (e) { return false; }
    };
    const grain = (x, y, w, h, n, a) => { for (let i = 0; i < n; i++) { const k = Math.random() * a, c = Math.random() < 0.5 ? '255,240,220' : '0,0,0'; gc.fillStyle = `rgba(${c},${k})`; gh.fillStyle = `rgba(${c},${k * 0.6})`; const px = x + Math.random() * w, py = y + Math.random() * h, s = 1 + Math.random() * 2; gc.fillRect(px, py, s, s); gh.fillRect(px, py, s, s); } };
    const ombre = (x0, y0, x1, y1, a0, a1, x, y, w, h) => { const g = gc.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(0,0,0,${a0})`); g.addColorStop(1, `rgba(0,0,0,${a1})`); gc.fillStyle = g; gc.fillRect(x, y, w, h); };
    const g0 = cx - mw / 2, g1 = cx + mw / 2, hx0 = g0 + 26 * u, hx1 = g1 - 26 * u;
    // le mur de la pièce, dans l'ombre
    R(gc, '#3a332d', 0, 0, W, H); R(gh, '#6a6a6a', 0, 0, W, H);
    if (!paveSur('pierre', 0, 0, W, H, H * 0.5, W * 0.1, H * 0.07, 1, 0.5)) grain(0, 0, W, H, (W * H) / 90, 0.25);
    // la hotte et les jambages
    ombre(hx0 - 40 * u, 0, hx0, 0, 0, 0.55, hx0 - 40 * u, 0, 40 * u, oy); ombre(hx1 + 40 * u, 0, hx1, 0, 0, 0.55, hx1, 0, 40 * u, oy);
    ombre(g0 - 46 * u, 0, g0, 0, 0, 0.6, g0 - 46 * u, oy - bh, 46 * u, yF - oy + bh); ombre(g1 + 46 * u, 0, g1, 0, 0, 0.6, g1, oy - bh, 46 * u, yF - oy + bh);
    for (const [x, y, w, h, tw] of [[hx0, 0, hx1 - hx0, oy - bh, 0.36], [g0, oy, mw, yF - oy, 0.4]]) {
      R(gc, '#6b5f53', x, y, w, h); R(gh, '#9a9a9a', x, y, w, h);
      if (!paveSur('pierre', x, y, w, h, H * tw, cx - H * tw * 0.5, oy - bh, 1, 0)) grain(x, y, w, h, (w * h) / 60, 0.3);
      ombre(x, 0, x + 14 * u, 0, 0.5, 0, x, y, 14 * u, h); ombre(x + w, 0, x + w - 14 * u, 0, 0.5, 0, x + w - 14 * u, y, 14 * u, h);
    }
    ombre(0, 0, 0, (oy - bh) * 0.9, 0.55, 0, hx0, 0, hx1 - hx0, oy - bh);
    // le linteau : une grosse poutre de chêne, fil du bois, gerces, arête abattue ; une tablette de pierre dessus
    const px0 = g0 - 14 * u, pw = mw + 28 * u, py = oy - bh;
    R(gc, '#6e4d33', px0, py, pw, bh); R(gh, '#8a8a8a', px0, py, pw, bh);
    for (let i = 0; i < 260; i++) {
      const y = py + Math.random() * bh, l = pw * rnd(0.6, 0.08), x = px0 + Math.random() * pw - l / 2, a = rnd(1.1, -1.1) * 2 * u, c = Math.random() < 0.42, k = rnd(0.34, 0.08), e = rnd(2.4, 0.5) * u;
      for (const [g, s] of [[gc, c ? `rgba(190,140,92,${k})` : `rgba(14,8,4,${k * 1.25})`], [gh, c ? `rgba(220,220,220,${k * 0.6})` : `rgba(10,10,10,${k * 0.9})`]]) {
        g.save(); g.beginPath(); g.rect(px0, py, pw, bh); g.clip(); g.strokeStyle = s; g.lineWidth = e;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + a, x + l * 0.7, y - a, x + l, y + a * 0.4); g.stroke(); g.restore();
      }
    }
    for (let i = 0; i < 5; i++) {   // nœuds
      const x = px0 + pw * (0.08 + 0.2 * i + rnd(0.1)), y = py + bh * rnd(0.75, 0.25);
      for (let r = 9; r > 0; r -= 1.5) for (const g of [gc, gh]) { g.strokeStyle = `rgba(12,7,4,${0.12 + (9 - r) * 0.05})`; g.lineWidth = u; g.beginPath(); g.ellipse(x, y, r * 2.4 * u, r * 0.9 * u, 0, 0, TAU); g.stroke(); }
    }
    ombre(0, py, 0, py + bh * 0.35, 0.45, 0, px0, py, pw, bh * 0.35);
    R(gc, 'rgba(190,140,92,.35)', px0, oy - 9 * u, pw, 6 * u); R(gh, '#d8d8d8', px0, oy - 9 * u, pw, 6 * u); R(gc, 'rgba(0,0,0,.45)', px0, oy - 3 * u, pw, 3 * u);
    const tb = 15 * u; R(gc, '#776a5c', px0 - 16 * u, py - tb, pw + 32 * u, tb); R(gh, '#b8b8b8', px0 - 16 * u, py - tb, pw + 32 * u, tb);
    paveSur('sole', px0 - 16 * u, py - tb, pw + 32 * u, tb, H * 0.4, cx, py, 0.3, 0.05); R(gc, 'rgba(255,235,210,.18)', px0 - 16 * u, py - tb, pw + 32 * u, 2 * u); ombre(0, py - 3 * u, 0, py + 10 * u, 0.55, 0, px0, py, pw, 10 * u);
    // l'âtre : contrecœur, joues fuyantes, sole
    R(gc, '#1a1210', ox, oy, ow, yF - oy); R(gh, '#404040', ox, oy, ow, yF - oy);
    if (!paveSur('briques', bx, oy, bw, yB - oy, H * 0.36, cx, yB)) {
      const ph = H * 0.03, pl = ph * 2.6;
      for (let r = 0, y = yB - ph; y > oy - ph; r++, y -= ph) for (let x = bx - (r % 2 ? pl / 2 : 0); x < bx + bw; x += pl) {
        const k = 0.75 + Math.random() * 0.35, x0 = Math.max(bx, x + 1.5), w = Math.min(pl - 3, bx + bw - x - 1.5); if (w <= 0) continue;
        R(gc, `rgb(${(118 * k) | 0},${(58 * k) | 0},${(38 * k) | 0})`, x0, y + 1.5, w, ph - 3); R(gh, `rgb(${(150 * k) | 0},${(150 * k) | 0},${(150 * k) | 0})`, x0, y + 2, w, ph - 4);
      }
    }
    // les joues : la même brique, dressée en perspective, colonne par colonne
    const jw = bx - ox, tuile = M.briques && M.briques.c;
    if (tuile) for (const s of [0, 1]) for (let i = 0; i < jw; i++) {
      const t = i / jw, z = 1 / (1 + t * 0.9), x = s ? ox + ow - i - 1 : ox + i, yb = yF + (yB - yF) * t, haut = yb - oy, ech = (H * 0.36 * (1.25 - 0.25 * t)) / tuile.width;
      const sx = ((((1 / z - 1) / 0.9) * tuile.width * 0.62) % tuile.width) | 0;
      for (const [g, im] of [[gc, tuile], [gh, M.briques.h]]) for (let y = yb; y > oy; y -= tuile.height * ech) { const d = Math.min(tuile.height, haut / ech + 1, (y - oy) / ech); g.drawImage(im, sx, tuile.height - d, 1, d, x, y - d * ech, 1.6, d * ech); }
    }
    for (const s of [0, 1]) { const a = s ? ox + ow : ox, b = s ? bx + bw : bx; ombre(a, 0, b, 0, 0.1, 0.5, Math.min(a, b), oy, jw, yF - oy); ombre(b, 0, b + (s ? -1 : 1) * 60 * u, 0, 0.45, 0, s ? b - 60 * u : b, oy, 60 * u, yB - oy); }
    // la plaque de fonte au contrecœur : cintrée, bordée, un soleil en relief
    {
      const pwi = bw * 0.44, ph = (yB - oy) * 0.56, x0 = cx - pwi / 2, y0 = yB - ph, forme = (g, m) => { g.beginPath(); g.moveTo(x0 + m, yB); g.lineTo(x0 + m, y0 + ph * 0.22); g.quadraticCurveTo(x0 + m, y0 + m, cx, y0 + m - ph * 0.02); g.quadraticCurveTo(x0 + pwi - m, y0 + m, x0 + pwi - m, y0 + ph * 0.22); g.lineTo(x0 + pwi - m, yB); g.closePath(); };
      for (const [g, a, b, c] of [[gc, '#35302e', '#4a4442', '#2b2725'], [gh, '#a8a8a8', '#d8d8d8', '#808080']]) {
        g.fillStyle = b; forme(g, 0); g.fill(); g.fillStyle = c; forme(g, 9 * u); g.fill();
        g.save(); g.translate(cx, y0 + ph * 0.42); g.fillStyle = b; g.strokeStyle = b;
        for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(-5 * u, -ph * 0.13); g.quadraticCurveTo((i % 2 ? 6 : -2) * u, -ph * 0.2, 0, -ph * (i % 2 ? 0.27 : 0.32)); g.quadraticCurveTo(4 * u, -ph * 0.18, 5 * u, -ph * 0.13); g.fill(); }
        g.beginPath(); g.arc(0, 0, ph * 0.125, 0, TAU); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(0, 0, ph * 0.09, 0, TAU); g.fill(); g.restore();
      }
    }
    // la sole de l'âtre, en trapèze
    const trap = (g) => { g.beginPath(); g.moveTo(ox, yF); g.lineTo(bx, yB); g.lineTo(bx + bw, yB); g.lineTo(ox + ow, yF); g.closePath(); };
    for (const g of [gc, gh]) { g.save(); trap(g); g.clip(); }
    if (!paveSur('sole', ox, yB, ow, yF - yB, H * 0.5, cx, yB, 0.24, 0.25)) R(gc, '#3d3630', ox, yB, ow, yF - yB);
    for (let i = 0; i < 1100 * Math.min(1, ow / (784)); i++) {   // cendres
      const a = rnd(TAU), d = Math.sqrt(Math.random()), x = cx + Math.cos(a) * d * ow * 0.42, y = (yB + yF) / 2 + Math.sin(a) * d * (yF - yB) * 0.5, k = 90 + Math.random() * 90;
      gc.fillStyle = `rgba(${k},${k * 0.96},${k * 0.92},.5)`; gc.fillRect(x, y, (1 + Math.random() * 3) * u, (1 + Math.random() * 1.6) * u); gh.fillStyle = 'rgba(255,255,255,.2)'; gh.fillRect(x, y, 2 * u, 1.4 * u);
    }
    for (const g of [gc, gh]) g.restore();
    // la suie de l'âtre : tout le haut, et la langue noire que le feu a laissée au milieu
    let s = gc.createLinearGradient(0, oy, 0, yB); s.addColorStop(0, 'rgba(6,5,4,.9)'); s.addColorStop(0.4, 'rgba(6,5,4,.5)'); s.addColorStop(1, 'rgba(6,5,4,.05)'); gc.fillStyle = s; gc.fillRect(ox, oy, ow, yF - oy);
    s = gc.createRadialGradient(cx, oy, 0, cx, oy, ow * 0.42); s.addColorStop(0, 'rgba(4,3,3,.8)'); s.addColorStop(1, 'rgba(4,3,3,0)'); gc.fillStyle = s; gc.fillRect(ox, oy, ow, yB - oy);
    // les tableaux : la tranche des jambages, éclairée de près
    const ep = 9 * u;
    for (const x of [ox, ox + ow - ep]) { R(gc, 'rgba(120,102,86,.85)', x, oy, ep, yF - oy); R(gh, '#c0c0c0', x, oy, ep, yF - oy); for (let y = oy + rnd(40) * u; y < yF; y += rnd(74, 42) * u) { R(gc, 'rgba(20,14,10,.7)', x, y, ep, 2 * u); R(gh, '#404040', x, y, ep, 2 * u); } }
    ombre(0, oy, 0, oy + 90 * u, 0.85, 0, ox, oy, ow, 90 * u);
    // le sol de la pièce, puis la dalle du foyer et sa tranche
    const dx0 = g0 - 34 * u, dw = mw + 68 * u, yD = yF + 34 * u, yT = yD + 15 * u;
    R(gc, '#2c251f', 0, yF - 2 * u, W, H - yF + 2 * u); R(gh, '#707070', 0, yF - 2 * u, W, H - yF + 2 * u);
    paveSur('sole', 0, yF - 2 * u, W, H - yF + 2 * u, H * 0.62, cx, yF, 0.4, 0.42);
    ombre(0, yF - 2 * u, 0, yF + 26 * u, 0.6, 0, 0, yF - 2 * u, W, 28 * u);
    R(gc, '#6a5e52', dx0, yF, dw, yD - yF); R(gh, '#a0a0a0', dx0, yF, dw, yD - yF);
    paveSur('sole', dx0, yF, dw, yD - yF, H * 0.5, cx - H * 0.12, yF, 0.22, 0);
    R(gc, '#4d443b', dx0, yD, dw, yT - yD); R(gh, '#c8c8c8', dx0, yD, dw, 2 * u); R(gh, '#7a7a7a', dx0, yD + 2 * u, dw, yT - yD - 2 * u); R(gc, 'rgba(255,230,200,.16)', dx0, yD - u, dw, 2 * u);
    ombre(0, yT, 0, yT + 24 * u, 0.7, 0, dx0, yT, dw, 24 * u);
    for (let x = dx0 + dw * 0.31; x < dx0 + dw - 10; x += dw * 0.36) for (const g of [gc, gh]) { g.fillStyle = 'rgba(8,6,5,.7)'; g.fillRect(x, yF, 2 * u, yT - yF); }
    try { gh.filter = 'blur(1px)'; gh.drawImage(gh.canvas, 0, 0, W, H); gh.filter = 'none'; } catch (e) { /* sans flou */ }
    // masques
    R(gm, '#000', 0, 0, W, H);
    const gr = gm.createLinearGradient(0, yF, 0, H); gr.addColorStop(0, 'rgb(0,0,215)'); gr.addColorStop(0.3, 'rgb(0,0,120)'); gr.addColorStop(1, 'rgb(0,0,50)'); gm.fillStyle = gr; gm.fillRect(0, yF, W, H - yF);
    const cote = gm.createLinearGradient(cx - mw * 0.62, 0, cx + mw * 0.62, 0); for (const [t, a] of [[0, 1], [0.16, 0], [0.84, 0], [1, 1]]) cote.addColorStop(t, `rgba(0,0,0,${a})`); gm.fillStyle = cote; gm.fillRect(0, yF, W, H - yF);
    R(gm, 'rgb(0,0,150)', px0 + 14 * u, oy - 5 * u, pw - 28 * u, 5 * u);
    R(gm, 'rgb(0,255,255)', ox, oy, ow, yF - oy);
  }

  /* les chenets de fer forgé, devant les bûches : une image posée (silhouette contre la flamme) */
  function chenet() {
    const c = document.createElement('canvas'); c.width = 120; c.height = 240; const g = c.getContext('2d');
    const fer = g.createLinearGradient(48, 0, 74, 0); fer.addColorStop(0, '#26211e'); fer.addColorStop(0.35, '#6e655e'); fer.addColorStop(1, '#1b1715');
    g.strokeStyle = g.fillStyle = fer; g.lineCap = 'round';
    g.beginPath(); g.moveTo(54, 236); g.lineTo(56, 60); g.lineTo(66, 60); g.lineTo(68, 236); g.fill();
    g.fillRect(48, 150, 26, 9); g.fillRect(50, 64, 22, 7);
    g.lineWidth = 9; g.beginPath(); g.moveTo(61, 196); g.bezierCurveTo(40, 200, 24, 212, 14, 235); g.moveTo(61, 196); g.bezierCurveTo(82, 200, 98, 212, 108, 235); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.arc(20, 226, 9, 0, 4.2); g.moveTo(111, 226); g.arc(102, 226, 9, 0, 4.2); g.stroke();
    const b = g.createRadialGradient(54, 32, 2, 61, 40, 24); b.addColorStop(0, '#d9a765'); b.addColorStop(0.4, '#8a5f31'); b.addColorStop(1, '#2a1a0d'); g.fillStyle = b; g.beginPath(); g.arc(61, 40, 21, 0, TAU); g.fill(); g.beginPath(); g.arc(61, 15, 6, 0, TAU); g.fill();
    return c;
  }

  /* ───────── un décor de plein air, quand la scène n'a pas (encore) d'image : ciel de nuit, étoiles, sol de terre ───────── */
  function peindrePlein(gc, gh, gm, W, H, solY, D, M) {
    const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, im = D.image;
    if (im) {
      const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, li = D.ligne || 0.8;
      const k = Math.max(W / iw, solY / (li * ih), (H - solY) / ((1 - li) * ih)), x = (W - iw * k) * (D.cadre == null ? 0.5 : D.cadre), y = solY - li * ih * k;
      gc.drawImage(im, x, y, iw * k, ih * k);
      R(gh, '#808080', 0, 0, W, H);
      try { gh.filter = 'grayscale(1) contrast(1.4) blur(1px)'; gh.drawImage(im, x, y, iw * k, ih * k); gh.filter = 'none'; } catch (e) { /* plat */ }
    } else {
      const g = gc.createLinearGradient(0, 0, 0, solY); const c = D.ciel || ['#141d36', '#36405f', '#8a6a66']; c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); gc.fillStyle = g; gc.fillRect(0, 0, W, H);
      R(gh, '#808080', 0, 0, W, H);
      for (let i = 0; i < W * 0.3; i++) { const y = Math.pow(Math.random(), 1.4) * solY * 0.92, s = Math.random(); gc.fillStyle = `rgba(${225 + s * 30},${228},${255 - s * 40},${0.15 + 0.75 * Math.pow(Math.random(), 4)})`; const t = 0.6 + Math.random() * Math.random() * 1.8; gc.fillRect(Math.random() * W, y, t, t); }
      R(gc, D.terre || '#4a4036', 0, solY, W, H - solY);
      if (M && M.sole) try { paver(gc, M.sole.c, 0, solY, W, H - solY, H * 0.7, W / 2, solY, 0.22); paver(gh, M.sole.h, 0, solY, W, H - solY, H * 0.7, W / 2, solY, 0.22); } catch (e) { /* uni */ }
      const o = gc.createLinearGradient(0, solY, 0, H); o.addColorStop(0, 'rgba(0,0,0,.1)'); o.addColorStop(1, 'rgba(0,0,0,.55)'); gc.fillStyle = o; gc.fillRect(0, solY, W, H - solY);
    }
    R(gm, 'rgb(0,255,0)', 0, 0, W, H); const g = gm.createLinearGradient(0, solY - 3, 0, solY + 3); g.addColorStop(0, 'rgb(0,255,0)'); g.addColorStop(1, 'rgb(0,255,255)'); gm.fillStyle = g; gm.fillRect(0, solY - 3, W, H - solY + 3);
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
    let muet = false;
    const sonne = (n, a, b) => { try { if (!muet && son && son.evenement) son.evenement(n, a, b); } catch (e) { /* rien */ } };

    /* option « calque » (brique raccord) : le moteur sans sa page. Il partage le canevas (donc le contexte WebGL 2) de son hôte,
       écrit flammes, bûches, braises, fumée et objets, sans décor, dans une texture (R.sortie, couleur prémultipliée, valeurs linéaires d'affichage),
       et n’a pas de boucle : l’hôte appelle tracer(dt). calque = { canvas, W, H, U, echelle: {qualité: points par unité}, atre: { ox, oy, ow, oh, floor, yF, yB, cx, L },
       forme(g, col) : trace l'ouverture de l'âtre, duree: lenteur de la combustion, braises: masse qui reste toujours, dureeSel } */
    const CQ = opt.calque || null;
    if (getComputedStyle(hote).position === 'static') hote.style.position = 'relative';
    const canvas = CQ ? CQ.canvas : document.createElement('canvas');
    if (!CQ) canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    if (!CQ) canvas.setAttribute('aria-hidden', 'true');
    const hud = document.createElement('canvas');
    hud.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    hud.setAttribute('aria-hidden', 'true');
    if (!CQ) hote.appendChild(canvas); hote.appendChild(hud);
    const hctx = hud.getContext('2d');
    hud.width = Math.max(1, Math.round((hote.clientWidth || window.innerWidth) * Math.min(2, window.devicePixelRatio || 1))); hud.height = Math.max(1, Math.round((hote.clientHeight || window.innerHeight) * Math.min(2, window.devicePixelRatio || 1)));   // à sa taille dès le départ

    let W = CQ ? CQ.W : Math.max(2, hote.clientWidth || window.innerWidth), H = CQ ? CQ.H : Math.max(2, hote.clientHeight || window.innerHeight);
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
      if (CQ) cs = CQ.echelle[qk] || 1;
      const cw = Math.max(2, Math.round(W * cs)), ch = Math.max(2, Math.round(H * cs));
      if (!CQ) { canvas.width = cw; canvas.height = ch; }
      const K = kit(canvas, G.VS), gl = K.gl;
      const EW = Math.max(8, Math.round(cw / 2)), EH = Math.max(8, Math.round(ch / 2));
      const r = {
        K, gl, Q, qk, cw, ch, cs, EW, EH, dc: '',
        Fu: K.target(EW, EH), O0: null, O1: null, oOn: 0, tex: new Map(),
        lit: { t: K.target(LX, LY * 2, 'u8'), pbo: gl.createBuffer(), sync: null, d: new Uint8Array(LX * LY * 8), vu: false },
        P: K.double(Q.side, Q.side, 'f32', gl.NEAREST), Pq: K.double(Q.side, Q.side, 'f32', gl.NEAREST), Pt: K.double(Q.side, Q.side, 'f32', gl.NEAREST),
        E: K.target(EW, EH), V: K.double(Math.max(8, Math.round(EW * 0.75)), Math.max(8, Math.round(EH * 0.75))), vT: -1,
        D: [], Up: [],
        bb: K.texture(256, 1, 'h', gl.LINEAR, BB),
        bg: null, ht: null, pg: {},
      };
      // pyramide du halo : 1/2 … 1/32 de l'image d'émission
      let w = EW, h = EH;
      for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); r.D.push(K.target(w, h)); if (i < 4) r.Up.push(K.target(w, h)); }
      if (CQ) { r.sortie = K.target(cw, ch); K.sortieSur(r.sortie); r.lueur = { pbo: gl.createBuffer(), sync: null, d: null, rgb: [0, 0, 0] }; }
      for (const k in G.FS) r.pg[k] = K.program(G.FS[k]);
      r.pg.spark = K.program(G.FS_SPARK, G.VS_SPARK);
      r.pg.emet = K.program(G.FS_EMET, G.VS_EMET); r.pg.boite = K.program(G.FS_BOITE, G.VS_BOITE); r.pg.spr = K.program(G.FS_SPR, G.VS_SPR);
      // tampons des passes instanciées : émetteurs (six vec4) et murs mobiles (deux)
      const tampon = (n, v) => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * v * 16, gl.DYNAMIC_DRAW); for (let i = 0; i < v; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, v * 16, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { vao, b }; };
      r.tEm = tampon(MAXEM, 6); r.tMur = tampon(MAXMUR, 2);
      r.emi = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, r.emi); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAXEM, 1, 0, gl.RGBA, gl.FLOAT, null);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.lit.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, LX * LY * 8, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      fluide(r);
      return r;
    }
    /* les champs du fluide, à la forme du domaine de la scène (l'âtre n'a pas la forme de l'écran : toutes les mailles servent au feu) */
    function fluide(r) {
      const { K, gl, Q } = r, D = lay.dom, k = SC().sc;
      const GVW = Math.max(24, Math.round(Math.sqrt((Q.vel * D.w) / D.h))), GVH = Math.max(24, Math.round((GVW * D.h) / D.w)), GSW = Math.round(GVW * Q.sc * k), GSH = Math.round(GVH * Q.sc * k), cle = [GVW, GVH, GSW, GSH].join();
      if (r.dc === cle) return;
      if (r.dc) for (const x of [r.vel.r, r.vel.w, r.prs.r, r.prs.w, r.curl, r.div, r.S.r, r.S.w, r.C.r, r.C.w, r.F.r, r.F.w, r.obs, r.bord, r.em, r.emC, r.emV]) K.rend(x);
      Object.assign(r, { dc: cle, GVW, GVH, GSW, GSH, vel: K.double(GVW, GVH), prs: K.double(GVW, GVH), curl: K.target(GVW, GVH), div: K.target(GVW, GVH), obs: K.target(GVW, GVH), bord: K.target(GVW, GVH, 'h', gl.NEAREST),
        S: K.double(GSW, GSH), C: K.double(GSW, GSH), F: K.double(GSW, GSH), em: K.target(GSW, GSH), emC: K.target(GSW, GSH), emV: K.target(GSW, GSH), emN: 0, dKey: null });
      if (!r.mur) { r.mur = K.texture(1, 1, 'h', gl.LINEAR); }
    }
    function onLost(e) { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; }
    function onRestored() { try { layout(); R = initGL(cfg.q); lost = false; peindre(); for (let i = 0; i < 30; i++) { monde(1 / 30); pack(); step(1 / 30); } planifier(); } catch (e) { basculerRepli(e); } }
    if (!CQ) { canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored); }

    /* ───────── l'état de la scène ───────── */
    let E = [], uid = 0, VT = 0, lastAdd = 0, gen = 0;
    let lay = null, foci = [], sph = { x: 0, y: 0, r: 0 };
    let proj = [], effets = [], imps = [], bursts = [], rev = [];
    let drag = null, aim = null, blow = null, selId = -1;
    let lull = 1, lullT = 1, nextLull = 6.5, ph1 = 0.4, ph2 = 1.9, pocket = 0.5, pocketT = 0.5, nextPocket = 1.6;
    const SC = () => GENRES[cfg.scene];
    let VF = 0, noir = 0.25, debord = 0, tir = 1, nEm = 0, nMur = 0, litT = -1;   // temps du fluide, suie du linteau, débordement de la fumée, tirage du conduit
    const EM = new Float32Array(MAXEM * PAS_EM), EMI = new Float32Array(MAXEM * 4), MU = new Float32Array(MAXMUR * 8), listesEm = new Map(), listesMur = new Map(), listesIm = new Map(), bouffees = [], eclairs = [], IMG = new Map(), DEC = {}, ecoute = {};
    let murSale = true, therm = 0;
    const dire = (k, ...a) => { const l = ecoute[k]; if (l) for (const f of l.slice()) { try { f(...a); } catch (e) { console.warn('feu, ' + k + ' : ' + (e && e.stack || e)); } } };
    let sInt = cfg.int, sDraft = cfg.draft, crackT = 0, micLvl = 0, micro = null;

    function mk(o) { return Object.assign({ id: ++uid, mass: 1, char: 0, wet: 0, lit: true, glow: 0, boost: 0, age: 0, salt: null, saltT: 0, seed: Math.random(), flame: 0, sag: 0, flip: 0 }, o); }
    function addLog(sp, x, y, len, ang, o) {
      const nLogs = E.length;
      if (nLogs >= MAXE) return null;
      const e = mk(Object.assign({ sp, x, y, len, ang, r: len * 0.115, char: 0.05 }, o || {}));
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
      U = CQ ? CQ.U : Math.min(H, W * 1.4);
      const D = DEC[cfg.scene] || {};
      lay = { dom: { x: 0, y: 0, w: W, h: H }, sol: H };
      if (CQ) {
        const a = CQ.atre, L = a.L;
        lay = Object.assign({ mw: a.ow, L, r: L * 0.115, bx: a.cx - a.ow * 0.4, bw: a.ow * 0.8, bh: H * 0.085, sol: a.floor }, a);
        lay.bed = Object.assign({ x: a.cx, y: a.floor - lay.r * 0.1, w: L * 0.86, h: lay.r * 0.8 }, CQ.lit);
        lay.dom = { x: 0, y: 0, w: W, h: H };
        lay.tir = { x: a.cx, y: a.oy + H * 0.04, w: a.ow * 0.2, h: H * 0.17 };
        return;
      }
      if (cfg.scene === 'foyer') {
        const portrait = W < H, bas = H < 480;
        const floor = H * (portrait ? 0.76 : bas ? 0.78 : 0.8), cx = W / 2;
        const ow = Math.min(W * (portrait ? 0.86 : 0.64), H * 0.98), oh = Math.min(H * (portrait ? 0.46 : 0.56), ow * 0.86), ox = cx - ow / 2, oy = floor - oh;
        const mw = Math.min(ow + H * 0.27, W * 1.02), yF = floor + H * 0.034, yB = floor - H * 0.03, bw = ow * 0.8, bx = cx - bw / 2;
        const L = ow * 0.47;
        lay = { cx, floor, ow, oh, ox, oy, mw, L, r: L * 0.115, yF, yB, bx, bw, bh: H * (portrait ? 0.055 : 0.085), sol: floor };
        lay.bed = { x: cx, y: floor - lay.r * 0.1, w: L * 0.86, h: lay.r * 0.8 };
        const y0 = Math.max(0, oy - H * 0.24), y1 = floor + H * 0.02;
        lay.dom = { x: ox - ow * 0.05, y: y0, w: ow * 1.1, h: y1 - y0 };
        lay.tir = { x: cx, y: oy - H * 0.07, w: ow * 0.24, h: H * 0.17 };
      }
      if (SC().g === 3) {
        const sol = H * (D.sol || SC().sol), y1 = Math.min(H * 1.02, sol + H * 0.025);
        lay = { cx: W / 2, sol, dom: { x: -W * 0.05, y: -H * 0.03, w: W * 1.1, h: y1 + H * 0.03 } };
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
      if (CQ && CQ.buches) { for (const [sp, dx, dy, k, ang] of CQ.buches) addLog(sp, cx + L * dx, floor + r * dy, L * k, ang, { char: 0.3, glow: 0.6, seed: Math.random() }); return; }
      addLog('chene', cx - L * 0.33, floor - r * 1.0, L, 0.05, { char: 0.35, glow: 0.4, seed: 0.62 + rnd(0.3) });
      addLog('chene', cx + L * 0.36, floor - r * 1.0, L * 0.92, -0.06, { char: 0.35, glow: 0.4, seed: 0.1 + rnd(0.3) });
      addLog('bouleau', cx + L * 0.03, floor - r * 2.75, L * 1.02, -0.13, { char: 0.15, seed: 0.55 + rnd(0.4) });
    }
    function viderChamps() {
      if (!R) return;
      for (const t of [R.vel.r, R.vel.w, R.prs.r, R.prs.w, R.S.r, R.S.w, R.C.r, R.C.w, R.F.r, R.F.w, R.em, R.emC, R.emV, R.Fu, R.P.r, R.P.w, R.Pq.r, R.Pq.w, R.Pt.r, R.Pt.w, R.E, R.V.r, R.V.w]) R.K.clear(t);
    }
    /* changer de scène : tout ce qui appartient à l'ancienne s'arrête ici (projectiles, effets différés,
       impulsions, souffle, glissé, étincelles, champs) ; la génération invalide les sons programmés */
    function setScene(id, garderEtat) {
      cfg.scene = SCENES.includes(id) ? id : 'foyer';
      gen++;
      proj = []; effets = []; imps = []; bursts = []; rev = []; drag = null; aim = null; blow = null; selId = -1;
      E = []; VT = 0; VF = 0; lastAdd = 0; bouffees.length = eclairs.length = 0; listesEm.clear(); listesMur.clear(); listesIm.clear(); murSale = true; therm = 0; debord = 0; noir = 0.25; lull = lullT = 1; nextLull = 6.5;
      if (cfg.tool === 'buches' && cfg.scene !== 'foyer') cfg.tool = 'souffle';
      layout();
      if (cfg.scene === 'foyer') logsDeDepart();
      if (cfg.scene === 'front') initFoci();
      if (repli) { repli.regler({ scene: cfg.scene }); dire('scene', cfg.scene); return; }
      fluide(R); viderChamps(); R.vT = -1; R.lit.vu = false; R.lit.jeter = !!R.lit.sync;   // la relecture en route appartient à l'ancienne scène
      peindre();
      if (cfg.scene === 'foyer' && !CQ) { const h = lay.oh * 0.36; if (!IMG.has('chenet')) IMG.set('chenet', chenet()); listesIm.set('chenets', [-1, 1].map((k) => ({ image: 'chenet', x: lay.cx + k * lay.ow * 0.31, y: lay.yF - lay.oh * 0.02 - h / 2, w: h / 2, h, devant: 0.92, miroir: k > 0 }))); }
      dire('scene', cfg.scene);
      if (!garderEtat && !CQ) prechauffer();   // en calque : une braise d'abord, puis le feu prend sous les yeux
    }
    function prechauffer() {
      // quelques secondes de simulation pour que le feu soit déjà pris à l'ouverture
      const n = cfg.scene === 'boule' ? 50 : SC().g === 3 ? 0 : 66;
      for (let i = 0; i < n; i++) { monde(1 / 30); pack(); step(1 / 30); }
      bursts = []; imps = [];
    }

    /* décor : seul le foyer en a un ; front et boule brûlent sur le noir */
    function peindre() {
      if (!R) return;
      const gl = R.gl;
      if (!R.bg) { R.bg = R.K.texture(1, 1, 'h', gl.LINEAR, new Float32Array(4)); R.ht = R.K.texture(1, 1, 'h', gl.LINEAR, new Float32Array(4)); R.bk = R.K.texture(1, 1, 'h', gl.LINEAR, new Float32Array([0.5, 0.5, 0.5, 1])); R.bkOn = 0; }
      R.fond = 0;
      murs();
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
      if (CQ) {
        // pas de décor : seulement l'ouverture (vert), d'où la flamme se voit
        const [cm, gm] = mkc(); gm.fillStyle = '#000'; gm.fillRect(0, 0, W, H); gm.fillStyle = 'rgb(128,255,0)'; CQ.forme(gm, 0); gm.fill();
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, R.ht); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cm); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        return;
      }
      const [cc, gc] = mkc(), [ch, gh] = mkc(), [cm, gm] = mkc();
      if (SC().g === 3) peindrePlein(gc, gh, gm, W, H, lay.sol, DEC[cfg.scene] || {}, matieres); else peindreFoyer(gc, gh, gm, W, H, lay, matieres);
      try { const a = gh.getImageData(0, 0, R.cw, R.ch), b = gm.getImageData(0, 0, R.cw, R.ch).data, d = a.data; for (let i = 0; i < d.length; i += 4) { d[i + 1] = b[i + 1]; d[i + 2] = b[i + 2]; } gh.setTransform(1, 0, 0, 1, 0, 0); gh.putImageData(a, 0, 0); } catch (e) { /* image d'une autre origine : pas de masque */ }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (const [t, c] of [[R.bg, cc], [R.ht, ch]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }

    /* les murs fixes de la scène : rouge plein, vert devant le manteau (s'ouvre quand la fumée déborde), bleu ouverture sur la pièce */
    function murs() {
      if (!R) return;
      const gl = R.gl, D = lay.dom, c = document.createElement('canvas'); c.width = R.GVW * 2; c.height = R.GVH * 2;
      const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.setTransform(c.width / D.w, 0, 0, c.height / D.h, -D.x * c.width / D.w, -D.y * c.height / D.h);
      const genre = SC().g;
      if (genre === 0 && CQ) {
        const col = lay.tir.w;
        g.fillStyle = '#f00'; g.fillRect(D.x, D.y, D.w, D.h);
        g.fillStyle = '#00f'; CQ.forme(g, col); g.fill();
      } else if (genre === 0) {
        const { ox, oy, ow, floor, cx, tir: t } = lay, col = t.w, gorge = oy - H * 0.075;
        g.fillStyle = '#f00'; g.fillRect(D.x, D.y, D.w, D.h);
        g.fillStyle = '#000'; g.fillRect(ox, oy, ow, floor - oy);
        g.beginPath(); g.moveTo(ox, oy + 1); g.lineTo(ox + ow * 0.02, oy - H * 0.012); g.lineTo(cx - col, gorge); g.lineTo(cx - col, D.y - 5); g.lineTo(cx + col, D.y - 5); g.lineTo(cx + col, gorge); g.lineTo(ox + ow * 0.98, oy - H * 0.012); g.lineTo(ox + ow, oy + 1); g.fill();
        g.globalCompositeOperation = 'lighter'; g.fillStyle = '#0f0'; g.fillRect(D.x, D.y - 5, D.w, oy - D.y + 5); g.fillStyle = '#00f'; g.fillRect(ox, oy, ow, floor - oy);
      } else if (genre === 3) {
        g.fillStyle = '#00f'; g.fillRect(D.x, D.y - 5, D.w, lay.sol - D.y + 5); g.fillStyle = '#f00'; g.fillRect(D.x, lay.sol, D.w, D.h);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, R.mur); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      murSale = true;
    }
    function composerMurs() {
      if (!murSale) return; murSale = false;
      const { K, gl, pg } = R, D = lay.dom;
      pg.copie.use().t('uT', R.mur); K.run(pg.copie, R.obs);
      let n = 0;
      for (const l of listesMur.values()) for (const b of l) {
        if (n >= MAXMUR) break; const o = n++ * 8; let x = b.x, y = b.y, l2 = (b.l || 0) / 2, h2 = (b.h || 0) / 2, a = b.angle || 0;
        if (b.x1 != null) { x = (b.x1 + b.x2) / 2; y = (b.y1 + b.y2) / 2; l2 = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) / 2; h2 = (b.e || 4) / 2; a = Math.atan2(b.y2 - b.y1, b.x2 - b.x1); }
        MU[o] = x; MU[o + 1] = y; MU[o + 2] = l2; MU[o + 3] = h2; MU[o + 4] = a; MU[o + 5] = b.plein == null ? 1 : b.plein; MU[o + 6] = MU[o + 7] = 0;
      }
      nMur = n;
      if (n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, R.tMur.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, MU, 0, n * 8);
        gl.bindFramebuffer(gl.FRAMEBUFFER, R.obs.fb); gl.viewport(0, 0, R.GVW, R.GVH); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
        pg.boite.use().f('uDom', D.x, D.y, D.w, D.h).f('uMin', D.w / R.GVW, D.h / R.GVH);
        gl.bindVertexArray(R.tMur.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
      }
      pg.bords.use().t('uObs', R.obs).f('uVt', 1 / R.GVW, 1 / R.GVH).f('uDebord', debord); K.run(pg.bords, R.bord);
    }

    /* ───────── les émetteurs : des listes tenues par clé (sources continues), plus des bouffées qui s'éteignent d'elles-mêmes ───────── */
    function poserEm(e, k) {
      if (nEm >= MAXEM || !(e.r > 0)) return;
      const o = nEm * PAS_EM, s = e.sel, t = e.teinte, T = 1 / SC().temps; k = k == null ? 1 : k;
      EM[o] = e.x; EM[o + 1] = e.y; EM[o + 2] = e.r; EM[o + 3] = e.langue == null ? 0.7 : e.langue;
      EM[o + 4] = (e.gaz || 0) * 8 * k; EM[o + 5] = (e.suie || 0) * k; EM[o + 6] = (e.vapeur || 0) * k; EM[o + 7] = (e.chaleur || 0) * Math.min(1, k * 1.5);
      EM[o + 8] = s ? s[0] * k : 0; EM[o + 9] = s ? s[1] * k : 0; EM[o + 10] = s ? s[2] * k : 0; EM[o + 11] = (e.gonfle || 0) * k; const gras = t && e.fumee && t[0] + t[1] + t[2] < 0.12 ? 1 : 0; if (gras && !e.gonfle) EM[o + 11] = Math.min(3.5, e.fumee * 0.45) * k;   // la fumée grasse se dilate en gros paquets
      const v = e.vx || e.vy ? (e.prise == null ? 1 : e.prise) * k : 0;
      EM[o + 12] = (e.vx || 0) * T; EM[o + 13] = (e.vy || 0) * T; EM[o + 14] = v; EM[o + 15] = (e.froid || 0) * k;
      EM[o + 16] = t ? t[0] : 0.03; EM[o + 17] = t ? t[1] : 0.028; EM[o + 18] = t ? t[2] : 0.027; EM[o + 19] = (e.fumee || 0) * (gras ? 1.7 : 1) * k;
      EM[o + 20] = e.graine == null ? (nEm * 0.618) % 1 : e.graine; EM[o + 21] = e.etire || 1; EM[o + 22] = e.angle || 0; EM[o + 23] = 0;
      EMI[nEm * 4] = e.x; EMI[nEm * 4 + 1] = e.y; EMI[nEm * 4 + 2] = e.r; EMI[nEm * 4 + 3] = (e.etincelles || 0) * k;
      nEm++;
    }
    function rassemblerEm(dt) {
      nEm = 0;
      if (cfg.scene === 'foyer') {
        // la fumée du bois : blanche quand il est mouillé, grise et rousse quand il couve ; le conduit fermé la garde
        const etouffe = 1 - tir0();
        for (const e of E) {
          const g = geom(e), f = Math.min(1.3, e.wet * (e.glow + e.flame) * 2.6), c = (e.lit ? 0.12 : e.glow * 0.8) + etouffe * 0.5 * (e.flame + e.glow);
          for (const h of [0.2, 0.5, 0.8]) {
            const x = g.ax + (g.bx - g.ax) * h, y = g.ay + (g.by - g.ay) * h - g.r * 1.2;
            if (f > 0.02) poserEm({ x, y, r: g.r * 1.5, fumee: 5.5 * f, teinte: [0.72, 0.73, 0.75], graine: e.seed });
            if (c > 0.14) poserEm({ x, y, r: g.r * 1.5, fumee: 3 * c, teinte: [0.3, 0.27, 0.24], graine: e.seed + 0.3 });
          }
        }
      }
      const n0 = nEm; for (const l of listesEm.values()) for (const e of l) poserEm(e);
      for (let i = bouffees.length - 1; i >= 0; i--) {
        const b = bouffees[i]; b._t += dt; const t = b._t / b.duree; if (t >= 1) { bouffees.splice(i, 1); continue; }
        b.x += (b.dx || 0) * dt; b.y += (b.dy || 0) * dt;
        poserEm(b, smooth(0, 0.12, t + 0.03) * (1 - smooth(1 - (b.fondu == null ? 0.6 : b.fondu), 1, t)));
      }
      if (cfg.scene === 'foyer') { let q = 0; for (let i = n0; i < nEm; i++) q += EM[i * PAS_EM + 19] * EM[i * PAS_EM + 2] * EM[i * PAS_EM + 2]; q /= lay.ow * lay.oh; encombre += (smooth(0.05, 0.28, q) * 0.92 - encombre) * (1 - Math.exp(-dt * 0.7)); } else encombre = 0;
    }
    let encombre = 0;   // le conduit n'avale qu'un certain débit de fumée : au-delà, elle déborde du manteau
    function deposerEm(dt) {
      const { K, gl, pg } = R, D = lay.dom;
      if (!nEm) { if (R.emN) { K.clear(R.em); K.clear(R.emC); K.clear(R.emV); R.emN = 0; } return; }
      gl.bindBuffer(gl.ARRAY_BUFFER, R.tEm.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, EM, 0, nEm * PAS_EM);
      gl.bindTexture(gl.TEXTURE_2D, R.emi); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nEm, 1, gl.RGBA, gl.FLOAT, EMI);
      const P = pg.emet.use().f('uDom', D.x, D.y, D.w, D.h).f('uMin', D.w / R.GSW * 1.1, D.h / R.GSH * 1.1).f('uTime', VF).f('uDt', dt).f('uSeule', 0);
      K.vers([R.em, R.emC, R.emV]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(R.tEm.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nEm); K.relache(3);
      gl.blendEquation(gl.FUNC_ADD);
      let fume = false; for (let i = 0; i < nEm && !fume; i++) fume = EM[i * PAS_EM + 19] > 0;
      if (fume) { P.f('uSeule', 1); gl.bindFramebuffer(gl.FRAMEBUFFER, R.F.r.fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.viewport(0, 0, R.GSW, R.GSH); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nEm); }
      gl.disable(gl.BLEND); R.emN = nEm;
    }
    // le conduit : la manette « tirage » l'ouvre (tout à gauche : fermé) ; 0 fermé, 1 bien ouvert
    const tir0 = () => smooth(0.03, 0.3, (sDraft + 1) / 2);

    /* ───────── relecture du fluide, sans bloquer : une copie très réduite, relue quand la carte a fini ───────── */
    function relire(force) {
      const { K, gl, pg } = R, l = R.lit;
      if (l.sync && !force) {
        const st = gl.clientWaitSync(l.sync, 0, 0); if (st === gl.TIMEOUT_EXPIRED) return;
        gl.deleteSync(l.sync); l.sync = null;
        if (st !== gl.WAIT_FAILED) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, l.d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); l.vu = !l.jeter; l.jeter = false; }
      }
      pg.relu.use().t('uS', R.S.r).t('uF', R.F.r).t('uVel', R.vel.r).f('uCell', R.GVW / lay.dom.w, R.GVH / lay.dom.h).f('uVm', VMAX); K.run(pg.relu, l.t);
      if (force) { gl.readPixels(0, 0, LX, LY * 2, gl.RGBA, gl.UNSIGNED_BYTE, l.d); l.vu = true; return; }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo); gl.readPixels(0, 0, LX, LY * 2, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      l.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    }
    const RIEN = { chaleur: 0, celsius: 20, gaz: 0, vapeur: 0, fumee: 0, vx: 0, vy: 0 };
    function lire(x, y) {
      const l = R && R.lit; if (!l || !l.vu) return RIEN;
      const D = lay.dom, u = (x - D.x) / D.w, v = 1 - (y - D.y) / D.h; if (u < 0 || u > 1 || v < 0 || v > 1) return RIEN;
      const fx = clamp(u * LX - 0.5, 0, LX - 1.001), fy = clamp(v * LY - 0.5, 0, LY - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, d = l.d;
      const q = (c, h) => { const o = ((j + h * LY) * LX + i) * 4 + c, p = o + LX * 4; return ((d[o] * (1 - a) + d[o + 4] * a) * (1 - b) + (d[p] * (1 - a) + d[p + 4] * a) * b) / 255; };
      const T = q(0, 0) * 3, k = SC().temps, vx = (q(0, 1) - 0.5) * 2 * VMAX * k, vy = (q(1, 1) - 0.5) * 2 * VMAX * k;
      return { chaleur: T, celsius: Math.round(20 + 950 * T), gaz: q(1, 0) * 3, vapeur: q(2, 0) * 3, fumee: q(3, 0) * 4, vx: Math.abs(vx) < 14 ? 0 : vx, vy: Math.abs(vy) < 14 ? 0 : vy };
    }

    /* ───────── les images posées : objets lancés, éléments de décor ───────── */
    function textureDe(nom) {
      let t = R.tex.get(nom); if (t) return t;
      const im = IMG.get(nom); if (!im || !(im.naturalWidth || im.width)) return null;
      const gl = R.gl; t = R.K.texture(1, 1, 'h', gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      R.tex.set(nom, t); return t;
    }
    function calque() {
      const { K, gl, pg } = R; let n = 0; for (const l of listesIm.values()) n += l.length;
      const pieces = ecoute.calque && ecoute.calque.length;
      if (!n && !pieces) { R.oOn = 0; return; }
      if (!R.O0) { R.O0 = K.target(R.cw, R.ch, 'u8'); R.O1 = K.target(R.cw, R.ch, 'u8'); }
      K.vers([R.O0, R.O1]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const poser = (devant) => {
        gl.bindVertexArray(K.vao);
        for (const l of listesIm.values()) for (const s of l) {
          if (!!s.dessus !== devant) continue; const t = textureDe(s.image); if (!t) continue;
          const a = s.angle || 0, uv = s.uv || [0, 0, 1, 1], c = s.teinte;
          pg.spr.use().t('uT', t).f('uRes', W, H).f('uXY', s.x, s.y, s.w, s.h).f('uUV', s.miroir ? uv[2] : uv[0], uv[1], s.miroir ? uv[0] : uv[2], uv[3]).f('uCS', Math.cos(a), Math.sin(a))
            .f('uK', s.consume || 0, s.noirci || 0, s.fonte || 0, s.braise || 0).f('uK2', s.graine || 0, s.devant == null ? 0.35 : s.devant, s.opacite == null ? 1 : s.opacite, s.gonfle || 0).f('uTeinte', c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1, VT % 500).f('uTherm', therm);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      };
      poser(false);
      if (pieces) dire('calque', { gl, K, R, W, H, temps: VT });
      K.vers([R.O0, R.O1]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      poser(true);
      gl.disable(gl.BLEND); K.relache(2); R.oOn = 1;
    }
    function eclairer(x, y, r, force, couleur, duree) { if (eclairs.length >= 4) eclairs.shift(); eclairs.push({ x, y, r, f: Math.min(2.7, force * 0.67), c: couleur || [1, 0.8, 0.5], d: Math.max(0.5, (duree || 0.8) * 1.4), t: 0 }); }

    /* ───────── le caractère du feu : respirations, accalmies, reprises (version v4, réécrite) ───────── */
    function caractere(dt) {
      const k = 1 - Math.exp(-4.5 * dt);
      sInt += (cfg.int - sInt) * k; sDraft += (cfg.draft - sDraft) * k;
      if (cfg.scene === 'foyer') {
        const d = Math.max(1 - tir0(), encombre), o = debord; debord += (d - debord) * (1 - Math.exp(-dt * 0.8)); if (debord < 0.002) debord = 0; if (Math.abs(o - debord) > 0.004 || (debord === 0) !== (o === 0)) murSale = true;
        const n = clamp(0.2 + 0.85 * smooth(0.62, 1, sInt) + 0.6 * d, 0, 1); noir += (n - noir) * (1 - Math.exp(-dt / (n > noir ? 9 : 60)));   // la suie vient vite, s'use lentement
      }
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
        e.mass -= (dt * burn * (0.55 + 0.9 * sInt)) / (S.life * ((CQ && CQ.duree) || 1));
        if (CQ && CQ.braises && e.mass < CQ.braises) e.mass = CQ.braises;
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
      if (bursts.length >= MAXGERBE) bursts.shift();
      const l = Math.hypot(dx, dy) || 1;
      bursts.push({ x, y, p: Math.min(0.35, n / NP), s: speed * (U / 800), dx: dx / l * (l > 0.01 ? 1 : 0), dy: dy / l * (l > 0.01 ? 1 : 0), spread, tint, life: lifeK || 1 });
    }
    function dirLocale(x, y) {
      if (cfg.scene === 'boule') {
        const dx = x - sph.x, dy = y - sph.y, l = Math.hypot(dx, dy);
        if (l < 4) { const a = rnd(TAU); return [Math.cos(a), Math.sin(a)]; }
        return [dx / l, dy / l];
      }
      const vx = cfg.scene === 'foyer' ? 0 : sDraft * 0.55, l = Math.hypot(vx, 1);
      return [vx / l, -1 / l];
    }
    function selCouleur(k) { const s = SP.SELS[k] || SP.SELS.cu; return s.col; }
    function depart(tx, ty) {
      if (cfg.scene === 'boule' && ty > H * 0.64) return [tx >= W / 2 ? W * 0.14 : W * 0.86, H * 0.96, 0.14 * H];
      const sx = W / 2 + (tx - W / 2) * 0.25, sy = H * 0.97;
      return [sx, sy, (0.12 + Math.min(0.2, (Math.hypot(tx - sx, ty - sy) / H) * 0.24)) * H];
    }
    // dans le foyer, tout ce qu'on lance tombe dans l'âtre : rien ne brûle devant la pierre
    const dansAtre = (x, y) => (cfg.scene === 'foyer' ? [clamp(x, lay.ox + lay.ow * 0.06, lay.ox + lay.ow * 0.94), clamp(y, lay.oy + lay.oh * 0.42, lay.floor - 2)] : [x, y]);
    function lancer(kind, tx, ty, sel) {
      [tx, ty] = dansAtre(tx, ty);
      const [sx, sy, arc] = depart(tx, ty);
      if (proj.length >= 16) proj.shift();
      const dist = Math.hypot(tx - sx, ty - sy) / H;
      proj.push({ kind, sx, sy, tx, ty, arc, t: 0, dur: clamp(0.24 + dist * 0.36, 0.28, 0.56), sel, trail: [], g: gen });
      sonne('lance', kind);
    }
    function effet(kind, x, y, dx, dy, dur, sel) { if (effets.length >= 14) effets.shift(); effets.push({ kind, x, y, dx, dy, t: 0, dur, phase: 0, sel }); }
    function impact(p) {
      const x = p.tx, y = p.ty, [dx, dy] = dirLocale(x, y);
      dire('impact', p.kind, x, y, p.sel);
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
        for (const e of E) if (Math.hypot(e.x - x, e.y - y) < ((CQ ? 0.34 : 0.2)) * ru) { e.salt = p.sel === 'tous' ? SP.ORDRE[(Math.random() * 6) | 0] : p.sel; e.saltT = (CQ && CQ.dureeSel) || 14; }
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
      VT += dt; VF += dt * SC().temps;
      caractere(dt);
      dire('pas', dt, VT);
      for (let i = eclairs.length - 1; i >= 0; i--) { eclairs[i].t += dt; if (eclairs[i].t > eclairs[i].d * 5) eclairs.splice(i, 1); }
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
        impulsion(blow.x, blow.y, 0.135 * U, 1, blow.vx, blow.vy, dt * 7.5); dire('souffle', blow.x, blow.y, blow.vx, blow.vy, dt);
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
    const uBA = new Float32Array(MAXGERBE * 4), uBB = new Float32Array(MAXGERBE * 4), uBC = new Float32Array(MAXGERBE * 4);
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
        uL[nL * 4] = (g.ax + g.bx) / 2; uL[nL * 4 + 1] = Math.min(g.ay, g.by) - g.r * 3; uL[nL * 4 + 2] = (e.flame * 0.055 * S.flame + e.glow * 0.018 + e.flip * 0.01) * fl * (0.7 + 0.5 * sInt); nL++;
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
        uIB[o] = m.dx; uIB[o + 1] = m.dy; uIB[o + 2] = m.str; uIB[o + 3] = R ? (R.GVH * H) / lay.dom.h : 0;
        uIC[o] = m.col[0]; uIC[o + 1] = m.col[1]; uIC[o + 2] = m.col[2];
      }
      nBu = Math.min(bursts.length, MAXGERBE);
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
    const sceneN = () => SC().g;
    const domDe = (P) => P.f('uDom', lay.dom.x, lay.dom.y, lay.dom.w, lay.dom.h);
    const lint = () => (cfg.scene === 'foyer' ? lay.oy : -1e4);

    const sc0 = () => SC().g === 0;
    /* ───────── un pas de simulation (carte graphique) ───────── */
    function step(dtr) {
      const { K, pg, GVW, GVH, GSW, GSH } = R, Z = SC(), dt = dtr * Z.temps, D = lay.dom, bk = sc0() ? U / D.h : 1;
      rassemblerEm(dt); composerMurs(); deposerEm(dt);
      const mursOn = Z.g === 0 || Z.g === 3 ? 1 : 0;
      const vt = [1 / GVW, 1 / GVH], st = [1 / GSW, 1 / GSH];
      const g = cfg.g, vent = VENT(), ox = o2f(), sc = sceneN(), life = souffleVivant();
      const wall = sc === 2 ? 0 : sc === 1 ? 2 : 1;
      const gB = sc === 2 ? 1 : g;
      pg.curl.use().t('uVel', R.vel.r).f('uVt', vt[0], vt[1]);
      K.run(pg.curl, R.curl);
      const turb = Z.turb;
      domDe(uSolDe(pg.force.use())).t('uVel', R.vel.r).t('uCurl', R.curl).t('uS', R.S.r).t('uF', R.F.r).t('uObs', R.obs).t('uEmV', R.emV).f('uDebord', debord).f('uLint', lint())
        .f('uTir', lay.tir ? lay.tir.x : 0, lay.tir ? lay.tir.y : 0, lay.tir ? lay.tir.w : 1, lay.tir ? lay.tir.h : 1).f('uTirK', sc0() ? tir0() * (1 - 0.8 * encombre) * (0.6 + 1.5 * ((sDraft + 1) / 2)) * GVH : 0)
        .f('uVt', vt[0], vt[1]).f('uRes', W, H).f('uCell', GVW / D.w, GVH / D.h)
        .f('uDt', dt).f('uBuoy', gB * Z.buoy * GVH * (sc === 3 ? 1.05 : 0.75 + 0.45 * sInt) * ((CQ && CQ.ampleur) || 1)).f('uWeight', g * 0.05 * GVH).f('uVort', 3 + 14 * turb).f('uTurb', turb * 0.14 * GVH).f('uTime', VF)
        .f('uDrag', Math.exp(-dt * Z.trainee)).f('uWind', sc === 0 ? 0 : (sc === 3 && Math.abs(sDraft) < 0.09 ? 0 : sDraft) * 0.5 * GVW, 0).f('uJet', 1.1 * GVH * (0.4 + 0.8 * sInt)).f('uVmax', 3 * GVH)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB)
        .i('uNI', nImp).v4('uIA', uIA).v4('uIB', uIB).v4('uFoci', uFoci);
      K.run(pg.force, R.vel.w); R.vel.swap();
      pg.div.use().t('uVel', R.vel.r).t('uObs', R.obs).t('uEmC', R.emC).f('uFuite', Z.fuite).f('uVt', vt[0], vt[1]).f('uWall', wall);
      K.run(pg.div, R.div);
      for (let i = 0; i < R.Q.jac; i++) {
        pg.jacobi.use().t('uP', R.prs.r).t('uDiv', R.div).t('uBord', R.bord).f('uMurs', mursOn).f('uVt', vt[0], vt[1]).f('uWall', wall);
        K.run(pg.jacobi, R.prs.w); R.prs.swap();
      }
      pg.grad.use().t('uP', R.prs.r).t('uVel', R.vel.r).t('uBord', R.bord).f('uMurs', mursOn).f('uVt', vt[0], vt[1]).f('uWall', wall);
      K.run(pg.grad, R.vel.w); R.vel.swap();
      const kv = Math.exp(-dt * 0.1);
      pg.advect.use().t('uVel', R.vel.r).t('uSrc', R.vel.r).f('uVt', vt[0], vt[1]).f('uDt', dt).f('uKeep', kv, kv, 1, 1);
      K.run(pg.advect, R.vel.w); R.vel.swap();
      // combustible, chaleur, suie, vapeur, sels
      domDe(uSolDe(pg.inject.use())).t('uS', R.S.r).t('uC', R.C.r).t('uEm', R.em).t('uEmC', R.emC).t('uEmV', R.emV).t('uObs', R.obs).f('uDebord', debord).f('uLint', lint()).f('uRes', W, H).f('uDt', dt).f('uTime', VF).f('uFuelK', sc === 0 ? 0.2 + 0.75 * sInt + 1.05 * sInt * sInt : (0.35 + 1.0 * sInt) * life).f('uFuelK', (sc === 0 ? 0.2 + 0.75 * sInt + 1.05 * sInt * sInt : (0.35 + 1.0 * sInt) * life) * ((CQ && CQ.ampleur) || 1)).f('uInt', sInt).f('uDraft', sDraft)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEG', uEG).v4('uEI', uEI).v4('uEC', uEC)
        .f('uBed', sc === 0 && lay ? lay.bed.x : 0, sc === 0 && lay ? lay.bed.y : 0, sc === 0 && lay ? lay.bed.w : 0, sc === 0 && lay ? lay.bed.h : 1)
        .f('uBedK', 0.55 * bedHeat, 0.5 * bedHeat, 0, 0).v4('uRev', uRev)
        .v4('uFoci', uFoci).i('uNI', nImp).v4('uIA', uIA).v4('uIB', uIB).v4('uIC', uIC);
      K.run(pg.inject, R.S.w, R.C.w); R.S.swap(); R.C.swap();
      imps = []; nImp = 0;
      const gg = clamp(sc === 2 ? 1 : g, 0, 1);
      pg.react.use().t('uS', R.S.r).t('uC', R.C.r).f('uSt', st[0], st[1]).f('uDt', dt)
        .f('uO2', ox * (sc === 0 ? 0.55 + 0.45 * tir0() : 1)).f('uIgn', 0.3).f('uBurn', BURN * Z.brule).f('uHeat', 1.55).f('uSoot', Z.suie * (0.02 + 0.98 * gg)).f('uRad', 0.5).f('uConv', Z.conv * (sc === 0 ? 1.25 - 0.5 * sInt : 1) * (0.25 + 0.75 * gg)).f('uVent', sc === 2 ? 1 : vent)
        .f('uDiff', 1.5 + 5 * (1 - gg), 2 + 22 * (1 - gg), 0.8, 1.2);
      K.run(pg.react, R.S.w, R.C.w); R.S.swap(); R.C.swap();
      const ks = Math.exp(-dt * (cfg.smoke ? (sc === 0 ? 0.45 + 0.5 * tir0() : sc === 3 ? 0.5 : 0.9) : 2.5));
      domDe(pg.advect2.use()).t('uVel', R.vel.r).t('uS', R.S.r).t('uC', R.C.r).t('uF', R.F.r).f('uKeepF', Math.exp(-dt * (cfg.smoke ? Z.tenue : 3))).f('uVt', vt[0], vt[1]).f('uRes', W, H).f('uDt', dt)
        .f('uKeepS', Math.exp(-dt * 0.12), Math.exp(-dt * 0.5), ks, Math.exp(-dt * 0.7)).f('uKeepC', Math.exp(-dt * 0.42), Math.exp(-dt * 0.42), Math.exp(-dt * 0.42), 1).f('uTop', Math.exp(-dt * 3))
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r);
      K.run(pg.advect2, R.S.w, R.C.w, R.F.w); R.S.swap(); R.C.swap(); R.F.swap();
      // étincelles
      const NP = R.Q.side * R.Q.side;
      const spawnK = cfg.sparks ? ((sc === 0 ? 26 * Math.max(1, E.length) : sc === 1 ? 170 : sc === 3 ? 1 : 150) / NP) * (U / 800) * (sc === 3 ? 1 : (0.5 + 0.7 * sInt) * life) : 0;
      domDe(uSolDe(pg.part.use())).t('uObs', R.obs).t('uEmi', R.emi).i('uNEm', nEm).f('uG0', U / 800).f('uDebord', debord).f('uSolE', lay.sol, sc === 0 ? (lay.yF - lay.floor) + H * 0.05 : H * 0.05).t('uP', R.P.r).t('uQ', R.Pq.r).t('uT', R.Pt.r).t('uVel', R.vel.r).f('uRes', W, H).f('uCell', GVW / D.w, GVH / D.h)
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
        .f('uStreak', streak).f('uGain', gain).f('uW', w).f('uLdr', ldr ? 1 : 0).f('uLint', lint());
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.fb : R.sortie ? R.sortie.fb : null);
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
      calque();
      const fin = sc === 2 ? 0 : 1, uEc = new Float32Array(16), uEcC = new Float32Array(16), O1 = R.oOn ? R.O1 : R.bg;
      eclairs.forEach((e, i) => { const a = Math.min(1, e.t / 0.07) * Math.exp(-Math.max(0, e.t - 0.07) / e.d * 2.6); uEc.set([e.x, e.y, e.r, e.f * a], i * 4); uEcC.set(e.c.slice(0, 3), i * 4); });
      domDe(uSolDe(pg.emit.use())).t('uS', R.S.r).t('uC', R.C.r).t('uBB', R.bb).t('uV', R.V.r).t('uHt', R.ht).t('uO1', O1).t('uF', R.F.r).t('uVel', R.vel.r).f('uOOn', R.oOn).f('uFin', fin).f('uEch', (800 / U) * (SC().fin || 1)).f('uVoile', SC().voile == null ? [0.4, 0.4, 0, 0.6][sc] : SC().voile).f('uCell', R.GVW / lay.dom.w, R.GVH / lay.dom.h).v4('uEcl', uEc).v4('uEclC', uEcC)
        .f('uRes', W, H).f('uGS', R.GSW, R.GSH).f('uTime', VF)
        .f('uO2', ox).f('uIgn', 0.3).f('uBurn', BURN * SC().brule).f('uVent', vent).f('uFlame', SC().eclat || [0.42, 0.44, 1, 0.52][sc]).f('uSalt', 2.4).f('uBlue0', (sc === 1 ? 0.025 : sc === 3 ? 0.03 : 0.06) + 0.5 * (1 - clamp(cfg.g, 0, 1))).f('uWob', 1.2).f('uDecor', dec).f('uInt', sInt).f('uDetail', sc === 3 ? 0.8 : 1)
        .i('uScene', sc).f('uSph', sph.x, sph.y, sph.r)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEG', uEG)
        .f('uBed', sc === 0 && lay ? lay.bed.x : 0, sc === 0 && lay ? lay.bed.y : 0, sc === 0 && lay ? lay.bed.w : 0, sc === 0 && lay ? lay.bed.h : 1)
        .f('uBedK', 0, 0, bedHeat * ((CQ && CQ.braisier) || 1), 0).v4('uRev', uRev);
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
      const Dc = DEC[cfg.scene] || {}, amb = sc === 3 ? (Dc.ambiance == null ? 0.6 : Dc.ambiance) : 0.09, ac = Dc.couleurAmbiante || (sc === 3 ? [0.62, 0.74, 1] : [1, 0.92, 0.85]);
      domDe(pg.comp.use()); domDe(pg.fum.use()).t('uS', R.S.r).t('uF', R.F.r).t('uLt', R.Up[2]).t('uHt', R.ht).t('uVel', R.vel.r).f('uCell', R.GVW / lay.dom.w, R.GVH / lay.dom.h).f('uEch', 800 / U).f('uRes', W, H).f('uGS', R.GSW, R.GSH).f('uTime', VF)
        .f('uSmoke', cfg.smoke ? 0.65 : 0).f('uLint', lint()).f('uDebord', debord).f('uClair', 1.1).f('uAmbF', ac[0] * (sc === 3 ? amb * 0.3 : 0.02), ac[1] * (sc === 3 ? amb * 0.3 : 0.02), ac[2] * (sc === 3 ? amb * 0.3 : 0.02)).i('uScene', sc);
      K.run(pg.fum, R.Fu);
      uSolDe(pg.comp.use()).t('uBg', R.bg).t('uHt', R.ht).t('uBark', R.bk).f('uBarkOn', R.bkOn).f('uFond', sc === 1 ? R.fond : 0).t('uFu', R.Fu).t('uS', R.S.r).f('uTherm', therm).f('uGain', Dc.clarte || 1).t('uLo', R.Up[3]).t('uO0', R.oOn ? R.O0 : R.bg).t('uO1', O1).f('uOOn', R.oOn)
        .f('uTon', fin).f('uNoir', noir).f('uLint', lint()).f('uPiece', W < H ? 9 : 6).f('uSolY', lay.sol).f('uAtre', lay.ox || 0, lay.oy || 0, (lay.ox || 0) + (lay.ow || 1), lay.yF || 1).f('uBed', lay.bed ? lay.bed.x : 0, lay.bed ? lay.bed.y : 0, lay.bed ? lay.bed.w : 0, lay.bed ? lay.bed.h : 1).t('uE', R.E).t('uBl', R.Up[0]).t('uLt', R.Up[2])
        .f('uCalque', CQ ? 1 : 0).f('uRes', W, H).f('uHtx', 1.5 / R.cw, 1.5 / R.ch).f('uTime', VF).f('uAmb', amb).f('uAmbCol', ac[0], ac[1], ac[2])
        .f('uBloom', (sc === 0 ? 0.27 : 0.42) * cfg.glow).f('uExpo', sc === 0 ? 1.15 : sc === 1 ? 1.25 : sc === 3 ? 1.15 : 1.05).f('uDecor', dec).f('uVig', sc === 0 ? 0.5 : 0.25).f('uRelief', 5)
        .f('uInt', sInt).i('uScene', sc).f('uSph', sph.x, sph.y, sph.r).i('uNL', sc === 0 ? nL : 0).v4('uL', uL).i('uSel', selId)
        .i('uN', sc === 0 ? E.length : 0).v4('uEA', uEA).v4('uEB', uEB).v4('uEG', uEG).v4('uEC', uEC);
      K.run(pg.comp, null);
      // second tracé des étincelles, net, à pleine définition (le premier nourrit le halo)
      if (cfg.sparks && !therm) etincelles(null, 0.85, 0.95, 0.025, true);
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
      if (detruit || lost || (!CQ && document.hidden) || cfg.pause) return;
      const brut = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      const dt = clamp(brut, 0, 0.3);
      if (brut > 0 && brut < 0.5) ips += (1 / brut - ips) * 0.05;
      if (repli) { repli.image(now, dt, cfg); } else {
        // temps réel même à cadence basse (jusqu'à 300 ms par image) ; si ce sont les pas eux-mêmes qui coûtent, on y renonce (sinon chaque image appellerait encore plus de pas)
        let left = Math.min(dt, essaiPas(brut)) * cfg.vitesse;
        while (left > 1e-4) { const h = Math.min(left, 0.035); monde(h); pack(); step(h); left -= h; }
        rendu(); relire();
        if (son && son.maj) {
          let pw = 0;
          if (cfg.scene === 'foyer') for (const e of E) pw += e.flame + e.glow * 0.15; else if (SC().g === 3) { for (let i = 0; i < nEm; i++) pw += EM[i * PAS_EM + 4] / 6 * EM[i * PAS_EM + 2]; pw = Math.min(3.2, pw / (U * 0.5)); } else pw = 1.2 * sInt * lull;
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
    function planifier() { if (!CQ && !raf && !detruit && !lost && !document.hidden && !cfg.pause) { raf = requestAnimationFrame(boucle); } }
    function onVis() {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; blow = null; if (micro) { micro.arreter(); micro = null; if (opt.quandMicro) opt.quandMicro(false, 'onglet caché : micro coupé'); } }
      else { last = 0; planifier(); }
    }
    document.addEventListener('visibilitychange', onVis);

    function redimensionner() {
      if (CQ) return;
      const w = Math.max(2, hote.clientWidth || window.innerWidth), h = Math.max(2, hote.clientHeight || window.innerHeight);
      if (Math.abs(w - W) < 1 && Math.abs(h - H) < 1) return;
      const sx = w / W, sy = h / H, sU = Math.min(h, w * 1.4) / U;
      W = w; H = h;
      if (repli) { repli.taille(W, H); return; }
      const ancien = R;
      layout();
      try { R = initGL(cfg.q); } catch (e) { basculerRepli(e); return; }
      ancien.K.free();
      if (cfg.scene === 'foyer') { const l = listesIm.get('chenets'), h = lay.oh * 0.36; if (l) l.forEach((c, i) => Object.assign(c, { x: lay.cx + (i ? 1 : -1) * lay.ow * 0.31, y: lay.yF - lay.oh * 0.02 - h / 2, w: h / 2, h })); }
      murSale = true; dire('taille', W, H);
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
    if (!CQ) try { ro = new ResizeObserver(onResize); ro.observe(hote); } catch (e) { /* ancien navigateur */ }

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
      layout();
      R = initGL(cfg.q);
      setScene(cfg.scene);
    } catch (e) {
      if (CQ) throw e;
      basculerRepli(e);
      layout();
    }
    planifier();

    /* calque : la teinte et la puissance de ce que le feu émet (le plus petit palier du halo, relu sans bloquer) */
    function mesurerLueur() {
      const l = R.lueur, gl = R.gl, t = R.D[4];
      if (l.sync) {
        if (gl.clientWaitSync(l.sync, 0, 0) === gl.TIMEOUT_EXPIRED) return;
        gl.deleteSync(l.sync); l.sync = null;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, l.d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        const m = [0, 0, 0], n = l.d.length / 4;
        for (let i = 0; i < l.d.length; i += 4) for (let k = 0; k < 3; k++) { const v = l.d[i + k]; if (v > 0 && v < 100) m[k] += v / n; }
        l.rgb = m;
      }
      const neuf = !l.d; if (neuf) l.d = new Float32Array(t.w * t.h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo); if (neuf) gl.bufferData(gl.PIXEL_PACK_BUFFER, l.d.byteLength, gl.STREAM_READ); gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      l.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    }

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
        { const q = dansAtre(x, y); aim = { kind: t, sx, sy, tx: q[0], ty: q[1], arc }; }
      } else if (type === 'bouge') {
        if (drag) {
          const e = drag.e;
          if (!E.includes(e)) { drag = null; selId = -1; return; }
          e.x = clamp(x + drag.ox, lay.ox + lay.ow * 0.2, lay.ox + lay.ow * 0.8);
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
        if (aim) { const [sx, sy, arc] = depart(x, y); const q = dansAtre(x, y); Object.assign(aim, { sx, sy, tx: q[0], ty: q[1], arc }); }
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
      if (R) { R.K.free(); if (!CQ) R.K.lose(); }
      if (repli) repli.detruire();
      hote.innerHTML = '';
    }
    function mesurer(x, y) {
      if (!R) return null;
      try {
        const u = (x - lay.dom.x) / lay.dom.w, v = 1 - (y - lay.dom.y) / lay.dom.h;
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
      /* ── calque ── */
      tracer(dt) { if (!CQ || !R || detruit) return; const t = performance.now(); last = t - dt * 1000; boucle(t); mesurerLueur(); },
      get sortie() { return R && R.sortie; },
      get lueur() { return R && R.lueur ? R.lueur.rgb : [0, 0, 0]; },
      get hud() { return hud; },
      leger(oui) { if (R) R.Q = oui ? Object.assign({}, QUAL[cfg.q], { jac: 10 }) : QUAL[cfg.q]; cfg.sparks = !oui; },   // vu de loin : pression moins affinée, sans étincelles
      vieillir(s) {   // le temps passé sans qu'on regarde : le bois se consume, les sels s'usent (aucun calcul d'image)
        muet = true; for (let t = 0, n = Math.min(3600, Math.round(s * 2)); t < n; t++) { VT += 0.5; bruler(0.5); } muet = false;
        bursts = []; imps = []; proj = []; effets = []; bouffees.length = eclairs.length = 0;
      },
      surBuche: (x, y) => !!nearest(x, y, Math.max(12, 0.03 * U)),
      /* ── l'atelier : émetteurs, murs, images, décor, lecture (voir l'en-tête et l'API) ── */
      emetteurs(cle, liste) { if (liste && liste.length) listesEm.set(cle, liste); else listesEm.delete(cle); },
      bouffee(e) { const b = Object.assign({ duree: 0.5 }, e, { _t: 0 }); if (bouffees.length >= 160) bouffees.shift(); bouffees.push(b); return b; },
      murs(cle, liste) { if (liste && liste.length) listesMur.set(cle, liste); else if (!listesMur.delete(cle)) return; murSale = true; },
      images(cle, liste) { if (liste && liste.length) listesIm.set(cle, liste); else listesIm.delete(cle); },
      image(nom, im) { IMG.set(nom, im); if (R && R.tex.has(nom)) { R.gl.deleteTexture(R.tex.get(nom)); R.tex.delete(nom); } },
      aImage: (nom) => IMG.has(nom),
      decor(scene, d) { DEC[scene] = Object.assign(DEC[scene] || {}, d); if (scene === cfg.scene && R) { layout(); fluide(R); peindre(); } },
      eclats: (x, y, n, vitesse, dx, dy, ouverture, teinte, vie) => addBurst(x, y, n, vitesse, dx, dy, ouverture == null ? 1 : ouverture, teinte || null, vie),
      vider() { bouffees.length = eclairs.length = 0; bursts = []; if (R) viderChamps(); },
      ambiance(scene, v, couleur) { const d = DEC[scene] || (DEC[scene] = {}); d.ambiance = v; if (couleur) d.couleurAmbiante = couleur; },
      eclair: eclairer, sonner: (n, a, b) => sonne(n, a, b), thermique(v) { therm = v ? 1 : 0; },
      sur(quoi, f) { (ecoute[quoi] = ecoute[quoi] || []).push(f); return () => { const l = ecoute[quoi], i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }; },
      lire, temperature: (x, y) => lire(x, y).celsius,
      avancer(s, h) { if (!R) return; h = h || 1 / 30; for (let t = 0; t < s - 1e-6; t += h) { monde(h); pack(); step(h); } relire(true); rendu(); },
      get vue() { const m = SC().metres || 1; return { scene: cfg.scene, W, H, U, sol: lay.sol, dom: Object.assign({}, lay.dom), metre: H / m, atre: cfg.scene === 'foyer' ? { x: lay.ox, y: lay.oy, l: lay.ow, h: lay.floor - lay.oy } : null }; },
      get buches() { return E; },
      get _R() { return R; }, // pour les essais automatisés
      ajouterBuche: () => ajouterBuche(false), reinitBuches,
      get _q() { return encombre; },
      get etat() {
        return {
          scene: cfg.scene, outil: cfg.tool, sel: cfg.sel, ips: Math.round(ips), qualite: cfg.q, qualiteAuto: !!juge && juge.mode() === 'auto', juge: juge ? juge.stats() : null, repli: !!repli, pause: cfg.pause,
          grille: R ? [R.GVW, R.GVH, R.GSW, R.GSH] : null, etincelles: R ? R.Q.side * R.Q.side : 0, image: R ? [R.cw, R.ch] : null,
          buches: E.length, projectiles: proj.length, effets: effets.length, emetteurs: nEm, murs: nMur, debord, noir, impulsions: imps.length, braises: rev.length, souffle: !!blow, micro: micLvl, temps: VT, gen,
          buchesPos: E.map((e) => ({ x: e.x, y: e.y, r: e.r, flip: e.flip, lit: e.lit, wet: e.wet })),
        };
      },
    };
  }

  window.FEU = { creer, preparer, SCENES, OUTILS, QUAL, GENRES };
})();
