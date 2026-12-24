/* Voyages — briques/sable · le moteur : worker, images du sable, rendu WebGL2, doigt, caméra
   SABLE.creer(hote, réglages) → { regler(o), action(nom), detruire(), etat() }
   Repris de briques/lave : le worker fabriqué depuis la source d'une fonction, avec repli dans la page
   (« coureur ») ; le mélange des deux dernières images d'une simulation lente ; le filtre One Euro sur
   le doigt ; la baisse de définition « tôt, au plus deux fois ». Repris de briques/feu : le halo en
   pyramide, les segments doux, l'arrêt réel quand l'onglet se cache. */
(function () {
  'use strict';
  const G = window.SABLE_GLSL;
  const NOYAU = window.SABLE_NOYAU;
  const K = NOYAU();
  const { NX, NZ, DX, WX, WZ, N } = K;

  const lin = (hex) => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => Math.pow(c / 255, 2.2)); };
  const mul = (a, k) => a.map((x) => x * k);
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return a.map((x) => x / l); };

  /* ───────── les ambiances ───────── */
  const LUMIERES = {
    couchant: { sun: nrm([-0.62, 0.19, -0.76]), sunCol: mul([1.0, 0.56, 0.27], 4.6), skyHi: mul([0.16, 0.24, 0.52], 0.42), skyLo: mul([0.45, 0.26, 0.2], 0.25), hor: mul([1.0, 0.52, 0.28], 0.8), bounce: mul([0.3, 0.12, 0.05], 0.45), fogK: 0.026, haze: 1, expo: 0.95 },
    rasante: { sun: nrm([-0.85, 0.2, -0.42]), sunCol: mul([1.0, 0.66, 0.38], 3.8), skyHi: mul([0.18, 0.26, 0.5], 0.45), skyLo: mul([0.45, 0.3, 0.22], 0.25), hor: mul([0.95, 0.6, 0.38], 0.75), bounce: mul([0.3, 0.14, 0.06], 0.4), fogK: 0.024, haze: 0.7, expo: 1.0 },
    lune: { sun: nrm([0.3, 0.32, -0.9]), sunCol: mul([0.55, 0.68, 1.0], 1.25), skyHi: mul([0.03, 0.045, 0.1], 0.9), skyLo: mul([0.02, 0.02, 0.03], 1), hor: mul([0.06, 0.08, 0.16], 1), bounce: mul([0.03, 0.035, 0.06], 1), fogK: 0.03, haze: 0.8, expo: 1.35 },
  };
  const SCENES = {
    dunes: {
      titre: 'Dune vivante', pal: ['#E4B98C', '#D79E62', '#D99C84', '#C27A50', '#E2C6A2'], bed: '#C9996A', loin: true, glow: [0, 0, 0],
      cam: { large: { pos: [0.35, 2.35, 6.9], vise: [0, 0.12, -0.8], fov: 32, derive: [0.2, 0.06] }, haut: { pos: [6.4, 3.3, 1.6], vise: [-0.9, 0.15, -0.5], fov: 46, derive: [0.1, 0.05], cote: true } },
      // [vague 2] sous le ciel de Nimbus : le regard se relève pour lui laisser le haut de l'image (un cinquième environ)
      camCiel: { large: { pos: [0.35, 2.35, 6.9], vise: [0, 0.85, -0.8], fov: 36, derive: [0.2, 0.06] }, haut: { pos: [6.4, 3.3, 1.6], vise: [-0.9, 0.98, -0.5], fov: 50, derive: [0.1, 0.05], cote: true } },
    },
    archipel: {
      titre: 'Archipel', pal: ['#E6D8C0', '#D2B48C', '#C4A2B8', '#9FB0C8', '#E0C8A4'], bed: '#5E5868', loin: false, glow: mul([1.0, 0.45, 0.16], 0.3), mist: mul([1.0, 0.55, 0.3], 0.07),
      lumiere: { sun: nrm([-0.72, 0.45, 0.52]), sunCol: mul([0.84, 0.88, 1.0], 1.35), skyHi: mul([0.014, 0.02, 0.05], 1), skyLo: mul([0.05, 0.026, 0.016], 1), hor: mul([0.035, 0.038, 0.07], 1), bounce: mul([0.02, 0.022, 0.035], 1), fogK: 0.008, haze: 1, expo: 1.5 },
      // la pile se cadre d'elle-même (camera) ; ces valeurs ne servent qu'au repli
      cam: { large: { pos: [0, 4, 14], vise: [0, 2.6, 0], fov: 40, derive: [0.3, 0.1] }, haut: { pos: [0, 4, 15], vise: [0, 2.6, 0], fov: 40, derive: [0.1, 0.05] } },
    },
  };
  const COUL_OUTIL = { pousser: [1.0, 0.9, 0.7], arroser: [0.45, 0.75, 1.0], sculpter: [1.0, 0.86, 0.6], digue: [0.45, 0.95, 0.75], breche: [1.0, 0.42, 0.25], mouiller: [0.45, 0.75, 1.0], souffler: [0.95, 0.95, 1.0], filet: [1.0, 0.8, 0.45] };

  /* ───────── filtre One Euro (Casiez, Roussel, Vogel 2012), repris de briques/lave ───────── */
  function unEuro(minCutoff, beta, dCutoff) {
    let x = null, dx = 0, t0 = null;
    const alpha = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    return {
      reset() { x = null; dx = 0; t0 = null; },
      filtre(v, t) {
        const dt = t0 === null ? 1 / 60 : Math.min(1, Math.max(1e-4, t - t0)); t0 = t;
        if (x === null) { x = v; return v; }
        const d = (v - x) / dt; dx += (d - dx) * alpha(dCutoff, dt);
        x += (v - x) * alpha(minCutoff + beta * Math.abs(dx), dt);
        return x;
      },
    };
  }

  /* ───────── la simulation : un worker fait de la source du noyau, ou la page (repris de briques/lave) ───────── */
  function coureur(recevoir) {
    let worker = null, url = '', page = null, dernier = null, entendu = false, veille = 0;
    // un worker parti mais muet (bridé par la vue intégrée…) : passé 8 s sans rien, la simulation tourne dans la page
    const guetter = () => { clearTimeout(veille); if (worker && !entendu) veille = setTimeout(() => { if (entendu || !worker) return; if (document.hidden) guetter(); else versPage(); }, 8000); };
    const versPage = () => {
      if (worker) worker.terminate(); worker = null;
      if (page) return;
      page = NOYAU().boucle((m) => recevoir(m), 8);
      if (dernier) page.handle(dernier);
    };
    try {
      const su = window.SABLE_SUSPENDU ? window.SABLE_SUSPENDU.toString() + '\n' : '';
      const src = '"use strict";\n' + NOYAU.toString() + '\n' + su + 'const B = SABLE_NOYAU().boucle((m, tr) => postMessage(m, tr), 0);\nonmessage = (e) => B.handle(e.data);\n';
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (e) => { entendu = true; recevoir(e.data); };
      worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); if (!entendu) versPage(); };
    } catch (e) { versPage(); }
    const envoyer = (m, tr) => { if (page) page.handle(m); else if (worker) worker.postMessage(m, tr || []); };
    return {
      demarrer(m) { dernier = m; envoyer(m); guetter(); },
      envoyer,
      get dansLaPage() { return !!page; },
      detruire() { clearTimeout(veille); if (worker) worker.terminate(); if (page) page.stop(); if (url) URL.revokeObjectURL(url); },
    };
  }

  /* ───────── petites matrices ───────── */
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); }
  function regard(e, c) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xz); xx /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  }
  function mult(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function inv(a) {
    const o = new Float32Array(16);
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  }
  const xf = (m, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; };

  /* ═══════════════════ le rendu WebGL2 ═══════════════════ */
  function Rendu(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float');
    const lineaire = !!gl.getExtension('OES_texture_float_linear');
    const progs = {};
    /* les programmes sont compilés d'avance, sans attendre (VGL.preparer), puis relevés à leur premier emploi */
    const V = window.VGL;
    let VC = null;
    if (V && V.preparer) {
      VC = canvas.__vgl || null;
      if (!VC) {
        const g = window.SOCLE && window.SOCLE.gardeGL;
        if (g) window.SOCLE.gardeGL = null;
        try { VC = V.creer(canvas, { nom: 'sable' }); } catch (e) { console.warn(e); } finally { if (g) window.SOCLE.gardeGL = g; }
        canvas.__vgl = VC;
      }
    }
    const sources = {};
    function prog(nom, vs, fs) {
      sources[nom] = [vs, fs, 'sable ' + nom];
      let fait = null;
      const r = () => {
        if (fait) return fait;
        if (VC) { fait = VC.programme(vs, fs, 'sable ' + nom); if (!fait) throw new Error(nom + ' : nuanceur refusé'); return fait; }
        const mk = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(nom + ' : ' + gl.getShaderInfoLog(o)); return o; };
        const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(nom + ' : ' + gl.getProgramInfoLog(p));
        const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
        return (fait = { p, u });
      };
      return (progs[nom] = { get p() { return r().p; }, get u() { return r().u; } });
    }
    const def = (src, d) => src.replace('precision highp int;\n', 'precision highp int;\n' + d);
    prog('relief', G.VS_PLEIN, def(G.FS_RELIEF, lineaire ? '#define LINEAIRE\n' : ''));
    // une variante par scène : pas de branche de scène à l'exécution (les GPU logiciels exécutent les deux côtés)
    prog('terrain', G.VS_TERRAIN, G.FS_TERRAIN);
    prog('ciel', G.VS_FOND, G.FS_CIEL);
    prog('grain', G.VS_GRAIN, G.FS_GRAIN);
    prog('air', G.VS_PLEIN, G.FS_AIR);
    // l'Archipel suspendu : son ciel (mer de nuages plus bas) et son air (ombres des plateaux) ; le reste dans sable-suspendu-rendu.js
    const dS = '#define ARCHIPEL\n#define SUSPENDU\n';
    prog('ciel_a', G.VS_FOND, def(G.FS_CIEL, dS));
    prog('air_a', G.VS_PLEIN, def(G.FS_AIR, dS));
    prog('loin', G.VS_LOIN, G.FS_LOIN);
    prog('bas', G.VS_PLEIN, G.FS_BAS);
    prog('haut', G.VS_PLEIN, G.FS_HAUT);
    prog('compo', G.VS_PLEIN, G.FS_COMPO);

    function tex(w, h, intF, fmt, type, filtre, data) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, intF, w, h, 0, fmt, type, data || null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function fbo(texs, profondeur) {
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      if (profondeur) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, profondeur);
      gl.drawBuffers(texs.map((t, i) => gl.COLOR_ATTACHMENT0 + i));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo');
      return f;
    }
    const FL = lineaire ? gl.LINEAR : gl.NEAREST;
    const tH = [tex(NX, NZ, gl.R32F, gl.RED, gl.FLOAT, FL), tex(NX, NZ, gl.R32F, gl.RED, gl.FLOAT, FL)];
    const tA = tex(NX, NZ, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    const tB = tex(NX, NZ, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR);
    const tR0 = tex(NX, NZ, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR), tR1 = tex(NX, NZ, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    const fRel = fbo([tR0, tR1]);

    // le maillage du champ : une case = deux triangles, sommets numérotés (pas d'attribut)
    // deux ordres de tracé, de l'avant vers l'arrière (caméra au sud, ou à l'est en portrait) : la profondeur
    // rejette tôt ce qui est caché et le nuanceur n'est calculé qu'une fois par pixel
    const nT = (NX - 1) * (NZ - 1) * 6;
    const indices = (coteX) => {
      const idx = new Uint32Array(nT); let k = 0;
      const quad = (x, z) => { const a = z * NX + x, b = a + 1, c = a + NX, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; };
      if (coteX) { for (let x = NX - 2; x >= 0; x--) for (let z = 0; z < NZ - 1; z++) quad(x, z); }
      else for (let z = NZ - 2; z >= 0; z--) for (let x = 0; x < NX - 1; x++) quad(x, z);
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      return v;
    };
    const vaoTz = indices(false), vaoTx = indices(true);
    // le désert lointain
    const GL_ = 150;
    const vaoL = gl.createVertexArray(); gl.bindVertexArray(vaoL);
    const idxL = new Uint32Array((GL_ - 1) * (GL_ - 1) * 6); let k = 0;
    for (let z = 0; z < GL_ - 1; z++) for (let x = 0; x < GL_ - 1; x++) { const a = z * GL_ + x, b = a + 1, c = a + GL_, d = c + 1; idxL[k++] = a; idxL[k++] = c; idxL[k++] = b; idxL[k++] = b; idxL[k++] = c; idxL[k++] = d; }
    const ibL = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibL); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxL, gl.STATIC_DRAW);
    // les grains : six sommets par grain, trois vec4 par grain (instances)
    const vaoG = gl.createVertexArray(); gl.bindVertexArray(vaoG);
    const vbG = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbG); gl.bufferData(gl.ARRAY_BUFFER, 16000 * 48, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    const vaoV = gl.createVertexArray();
    // bruits de valeur répétables (quatre fréquences), pré-calculés une fois et mip-mappés
    const tBruit = (() => {
      const T = 256, d = new Uint8Array(T * T * 4), F = [8, 24, 64, 64];
      let sd = 12345; const r = () => { sd ^= sd << 13; sd >>>= 0; sd ^= sd >>> 17; sd ^= sd << 5; sd >>>= 0; return sd / 4294967296; };
      for (let c = 0; c < 4; c++) {
        const n = F[c], L = new Float32Array(n * n); for (let i = 0; i < n * n; i++) L[i] = r();
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
          const fx = x / T * n, fy = y / T * n, ix = Math.floor(fx), iy = Math.floor(fy); let u = fx - ix, v = fy - iy;
          u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
          const a = L[iy % n * n + ix % n], b = L[iy % n * n + (ix + 1) % n], cc = L[(iy + 1) % n * n + ix % n], dd = L[(iy + 1) % n * n + (ix + 1) % n];
          d[(y * T + x) * 4 + c] = Math.round(255 * (a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v));
        }
      }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, T, T, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    })();
    gl.bindVertexArray(null);
    // [Images générées, déc. 2026] la mer de nuages et le bronze patiné de l'Archipel (sable-images.js) : un texel neutre
    // en attendant le décodage ; uMerK = 0 tant que la mer n'est pas là (le bruit d'origine prend le relais)
    const IMGS = { mer: null, bronze: null, erg: null, merOk: false, bronzeOk: false, ergOk: false };
    const texVide = (rgba) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba)); return t; };
    IMGS.mer = texVide([30, 40, 60, 255]); IMGS.bronze = texVide([140, 92, 46, 255]); IMGS.erg = texVide([0, 0, 0, 255]);
    for (const k of ['mer', 'bronze', 'erg']) {
      const src = (window.SABLE_IMAGES || {})[k]; if (!src) continue;
      const im = new Image();
      im.onload = () => {
        if (gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, IMGS[k]);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const enr = k === 'bronze' ? gl.REPEAT : gl.MIRRORED_REPEAT;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, enr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, k === 'bronze' ? gl.REPEAT : k === 'erg' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
        IMGS[k + 'Ok'] = true;
      };
      im.onerror = () => console.warn('sable : image illisible', k);
      im.src = src;
    }
    const lierBruit = (P) => { if (P.u.uBruit) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tBruit); gl.uniform1i(P.u.uBruit, 6); } };
    const RS = window.SABLE_SUSPENDU_RENDU ? window.SABLE_SUSPENDU_RENDU.creer(gl, { G, prog, tex, lineaire, uScene: (P, s) => uScene(P, s), lierBruit }) : null;

    /* ───── [vague 2] le ciel de Nimbus derrière les Dunes (briques/ciel/ciel-gl.js, sur le socle briques/gl/gl.js) ─────
       Le même contexte WebGL que le sable : VGL.creer() sur ce canevas rend le contexte déjà ouvert. La garde de contexte reste
       celle du sable (une seule bulle « l'image se reconstruit ») ; le socle suit la perte et le retour de son côté, et le ciel
       est recréé avec le rendu. Le ciel est rendu en lumière linéaire (uCielT), puis passe par le halo et le tirage du sable. */
    let CS = null, tCiel = null, tMes = null;
    const avecCiel = !!(VC && window.CIEL && window.CIEL_REEL && window.CIEL_REEL.etatCiel);
    function creerCiel() {
      if (CS || !avecCiel) return;
      try { CS = window.CIEL.creer(VC); tMes = VC.cible(8, 8, { format: 'rgba32f' }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); } catch (e) { console.warn('sable : ciel indisponible', e); CS = null; }
    }
    // les nuanceurs du ciel, relevés sans rien compiler
    function sourcesCiel() {
      const l = [];
      if (avecCiel) try { window.CIEL.creer({ gl: {}, programme: (...a) => { l.push(a); return null; }, texture: () => { throw 0; } }); } catch (e) { /* voulu */ }
      return l;
    }
    const COMMUNS = ['bas', 'haut', 'compo'];
    const PAR_SCENE = { dunes: ['relief', 'terrain', 'ciel', 'grain', 'air', 'loin'].concat(COMMUNS), archipel: ['ciel_a', 'air_a', 's_sable', 's_metal', 's_bassin', 's_dessus', 's_verre', 's_grain'].concat(COMMUNS) };
    const pretes = {}, travaux = {};
    function preparer(scene, urgent, calme) {
      const sc = PAR_SCENE[scene] ? scene : 'dunes';
      if (travaux[sc]) { if (urgent) travaux[sc].w.presser(); return travaux[sc].p; }
      const noms = PAR_SCENE[sc].filter((n) => sources[n]);
      const w = VC ? V.preparer(gl, noms.map((n) => sources[n]).concat(sourcesCiel()), { urgent, calme }) : { promesse: Promise.resolve(), presser() {} };
      const p = w.promesse.then(() => { if (gl.isContextLost()) return false; noms.forEach((n) => progs[n].p); creerCiel(); pretes[sc] = true; return true; });
      travaux[sc] = { w, p };
      return p;
    }

    // ce que le ciel envoie au sable, lu dans le ciel lui-même (lumière linéaire, exposition 1) : le zénith, l'horizon côté
    // Soleil et à l'opposé, le disque du Soleil (relevé à 1,2° s'il est couché, pour garder sa teinte au crépuscule)
    function mesurerCiel(e) {
      if (!CS || !tMes || VC.perdu || tMes.format !== 'rgba32f') return null;
      const deg = 180 / Math.PI, az = Math.atan2(e.soleil[0], -e.soleil[2]) * deg, alt = Math.asin(Math.max(-1, Math.min(1, e.soleil[1]))) * deg;
      const moy = (ee, o) => {
        CS.rendre(tMes, ee, Object.assign({ expo: 1, hdr: true, temps: 0, etoiles: 0, turbidite: o.turbidite }, o));
        const px = VC.lire(tMes), c = [0, 0, 0], n = px.length / 4;
        for (let i = 0; i < px.length; i += 4) { c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2]; }
        return c.map((x) => x / n);
      };
      const tb = e.turbidite;
      const Z = moy(e, { lacet: az, tangage: 89, champ: 30, turbidite: tb });
      const Hs = moy(e, { lacet: az, tangage: 4, champ: 6, turbidite: tb });
      const Ha = moy(e, { lacet: az + 180, tangage: 4, champ: 6, turbidite: tb });
      const hs = Math.max(alt, 1.2) / deg, es = Object.assign({}, e, { soleil: [e.soleil[0] / Math.max(1e-6, Math.hypot(e.soleil[0], e.soleil[2])) * Math.cos(hs), Math.sin(hs), e.soleil[2] / Math.max(1e-6, Math.hypot(e.soleil[0], e.soleil[2])) * Math.cos(hs)] });
      const D = moy(es, { lacet: az, tangage: hs * deg, champ: 0.2, turbidite: tb });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { Z, Hs, Ha, soleil: D.map((x) => x / 23), alt };
    }

    let W = 1, H = 1, cible = null;
    function tailles(w, h) {
      if (cible && w === W && h === H) return;
      W = w; H = h;
      if (cible) { cible.textures.forEach((t) => gl.deleteTexture(t)); cible.fbos.forEach((f) => gl.deleteFramebuffer(f)); gl.deleteRenderbuffer(cible.prof); }
      const textures = [], fbos = [];
      const tS = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); textures.push(tS);
      const prof = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, prof); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      const fS = fbo([tS], prof); fbos.push(fS);
      const aw = Math.max(1, Math.round(w / 3)), ah = Math.max(1, Math.round(h / 3));
      const tAir = tex(aw, ah, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); textures.push(tAir);
      const fAir = fbo([tAir]); fbos.push(fAir);
      const bas = [], haut = [];
      let bw = w, bh = h;
      for (let i = 0; i < 5; i++) {
        bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
        const t = tex(bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR), f = fbo([t]);
        textures.push(t); fbos.push(f); bas.push({ t, f, w: bw, h: bh });
        if (i < 4) { const t2 = tex(bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR), f2 = fbo([t2]); textures.push(t2); fbos.push(f2); haut.push({ t: t2, f: f2, w: bw, h: bh }); }
        if (bw <= 8 || bh <= 8) break;
      }
      cible = { textures, fbos, prof, tS, fS, tAir, fAir, aw, ah, bas, haut };
      if (CS) { if (tCiel) VC.liberer(tCiel); tCiel = VC.cible(w, h, { format: 'rgba16f' }); }
    }

    let courant = 0, aRecu = false;
    function champ(img) {
      if (img.suspendu) { if (RS) RS.champ(img); return; }
      if (sans.has('envoi') && aRecu) return;
      courant ^= 1;
      gl.bindTexture(gl.TEXTURE_2D, tH[courant]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RED, gl.FLOAT, img.h);
      if (!aRecu) { gl.bindTexture(gl.TEXTURE_2D, tH[courant ^ 1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RED, gl.FLOAT, img.h); aRecu = true; }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.bindTexture(gl.TEXTURE_2D, tA); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RGBA, gl.UNSIGNED_BYTE, img.a);
      gl.bindTexture(gl.TEXTURE_2D, tB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RG, gl.UNSIGNED_BYTE, img.b);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbG); gl.bufferSubData(gl.ARRAY_BUFFER, 0, img.g, 0, img.ng * 12);
      nG = img.ng;
    }
    let nG = 0, texLune = null;
    const SANS_PL = new Float32Array(20);
    const lier = (unite, t) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); };
    function uScene(P, s) {
      const u = P.u;
      if (u.uSun) gl.uniform3fv(u.uSun, s.L.sun); if (u.uSunCol) gl.uniform3fv(u.uSunCol, s.L.sunCol);
      if (u.uSkyHi) gl.uniform3fv(u.uSkyHi, s.L.skyHi); if (u.uSkyLo) gl.uniform3fv(u.uSkyLo, s.L.skyLo);
      if (u.uHor) gl.uniform3fv(u.uHor, s.L.hor); if (u.uBounce) gl.uniform3fv(u.uBounce, s.L.bounce); if (u.uGlow) gl.uniform3fv(u.uGlow, s.glow);
      if (u.uMist) gl.uniform3fv(u.uMist, s.mist);
      if (u.uBruit) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tBruit); gl.uniform1i(u.uBruit, 6); }
      if (u.uMer) { gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, IMGS.mer); gl.uniform1i(u.uMer, 9); gl.uniform1f(u.uMerK, IMGS.merOk && s.images !== false ? 1 : 0); }
      if (u.uBronze) { gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, IMGS.bronze); gl.uniform1i(u.uBronze, 10); gl.uniform1f(u.uBronzeK, IMGS.bronzeOk && s.images !== false ? 1 : 0); }
      if (u.uErg) { gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, IMGS.erg); gl.uniform1i(u.uErg, 11); gl.uniform1f(u.uErgK, IMGS.ergOk && s.images !== false ? 1 : 0); }
      if (u.uCielK) {       // [vague 2] le ciel de Nimbus (rendu au début de l'image)
        const ok = !!(s.ciel && tCiel && CS);
        gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, ok ? tCiel.t : null); gl.uniform1i(u.uCielT, 12);
        gl.uniform1f(u.uCielK, ok ? 1 : 0); gl.uniform2f(u.uPixC, 1 / W, 1 / H);
      }
      if (u.uPal) gl.uniform3fv(u.uPal, s.pal); if (u.uBed) gl.uniform3fv(u.uBed, s.bed);
      if (u.uCam) gl.uniform3fv(u.uCam, s.cam); if (u.uTime) gl.uniform1f(u.uTime, s.t);
      if (u.uScene) gl.uniform1f(u.uScene, s.scene === 'archipel' ? 1 : 0);
      if (u.uFogK) gl.uniform1f(u.uFogK, s.L.fogK); if (u.uHaze) gl.uniform1f(u.uHaze, s.L.haze * s.poussiere);
      if (u.uWorld) gl.uniform2f(u.uWorld, WX, WZ);
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, s.VP);
      if (u.uMoonPh) {       // [Lot 5] la lune réelle de l'Archipel (w = 0 : pas de lune, le disque d'origine)
        const m = s.lune;
        gl.uniform4f(u.uMoonPh, m ? m.ph[0] : 0, m ? m.ph[1] : 0, m ? m.ph[2] : 1, m ? m.ph[3] : 0);
        gl.uniform3f(u.uMoonDir, m ? m.dir[0] : 0, m ? m.dir[1] : 1, m ? m.dir[2] : 0); gl.uniform3f(u.uMoonCol, m ? m.col[0] : 0, m ? m.col[1] : 0, m ? m.col[2] : 0);
        const M = m ? m.rep : [1, 0, 0, 0, 1, 0, 0, 0, 1];      // [lot 6] l'écran vers le repère de la lune (lignes), et la carte
        gl.uniform3f(u.uMoonX, M[0], M[1], M[2]); gl.uniform3f(u.uMoonY, M[3], M[4], M[5]); gl.uniform3f(u.uMoonZ, M[6], M[7], M[8]);
        if (!texLune) texLune = window.CIEL_REEL.textureLune(gl, 11);
        gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, texLune); gl.uniform1i(u.uMoonT, 11);
        gl.uniform4fv(u.uPlD, s.planetes ? s.planetes.d : SANS_PL); gl.uniform4fv(u.uPlC, s.planetes ? s.planetes.c : SANS_PL);
      }
    }
    let frame = 0;
    const sans = new Set((new URLSearchParams(location.search).get('sans') || '').split(','));   // diagnostic : passes sautées
    // s : { L (lumière), pal, bed, glow, cam, VP, IVP, t, scene, mix, filet, curseur, curCol, tau, focus, expo, halo, air, dof, loin, eclats }
    function dessiner(s) {
      const susp = s.scene === 'archipel' && RS;
      if (susp ? !RS.recu : !aRecu) return;
      frame++;
      tailles(canvas.width, canvas.height);
      s.W = W; s.H = H;
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      if (susp) { dessinerSuspendu(s); return; }
      // 0. [vague 2] le ciel de Nimbus, avec la caméra des Dunes
      if (s.ciel && CS && tCiel && !VC.perdu && !sans.has('ciel')) {
        CS.rendre(tCiel, s.ciel.e, s.ciel.o);
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false);
      }
      // 1. le relief
      gl.bindFramebuffer(gl.FRAMEBUFFER, fRel); gl.viewport(0, 0, NX, NZ);
      let P = progs.relief; gl.useProgram(P.p); gl.bindVertexArray(vaoV);
      lier(0, tH[courant ^ 1]); lier(1, tH[courant]);
      gl.uniform1i(P.u.uH0, 0); gl.uniform1i(P.u.uH1, 1); gl.uniform1f(P.u.uMix, s.mix); gl.uniform1f(P.u.uDX, DX); gl.uniform2f(P.u.uN, NX, NZ); gl.uniform3fv(P.u.uSun, s.L.sun);
      if (!sans.has('relief') || frame < 3) gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 2. l'image HDR : ciel, désert lointain, champ, grains
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible.fS); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 400); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      const sf = s.scene === 'archipel' ? '_a' : '';
      P = progs['terrain' + sf]; gl.useProgram(P.p); uScene(P, s);
      lier(0, tH[courant ^ 1]); lier(1, tH[courant]); lier(2, tR0); lier(3, tR1); lier(4, tA); lier(5, tB);
      gl.uniform1i(P.u.uH0, 0); gl.uniform1i(P.u.uH1, 1); gl.uniform1i(P.u.uRel, 2); gl.uniform1i(P.u.uRel2, 3); gl.uniform1i(P.u.uA, 4); gl.uniform1i(P.u.uB, 5);
      gl.uniform1f(P.u.uMix, s.mix); gl.uniform1f(P.u.uDX, DX); gl.uniform2f(P.u.uN, NX, NZ);
      gl.uniform4fv(P.u.uFilet, s.filet); gl.uniform4fv(P.u.uCurseur, s.curseur); gl.uniform3fv(P.u.uCurCol, s.curCol); gl.uniform1f(P.u.uEclats, s.eclats);
      lier(6, tBruit); gl.uniform1i(P.u.uBruit, 6);
      gl.bindVertexArray(s.coteX ? vaoTx : vaoTz); if (!sans.has('terrain')) gl.drawElements(gl.TRIANGLES, nT, gl.UNSIGNED_INT, 0);
      // de l'avant vers l'arrière : le désert lointain puis le ciel ne sont calculés que là où ils se voient
      if (s.loin && !sans.has('loin')) {
        P = progs.loin; gl.useProgram(P.p); uScene(P, s); gl.uniform1i(P.u.uG, GL_);
        gl.bindVertexArray(vaoL); gl.drawElements(gl.TRIANGLES, idxL.length, gl.UNSIGNED_INT, 0);
      }
      gl.depthMask(false);
      P = progs['ciel' + sf]; gl.useProgram(P.p); uScene(P, s); gl.uniformMatrix4fv(P.u.uIVP, false, s.IVP);
      gl.bindVertexArray(vaoV); if (!sans.has('ciel')) gl.drawArrays(gl.TRIANGLES, 0, 3);
      // grains : profondeur lue, non écrite ; alpha prémultiplié ; la distance (canal a) est gardée
      if (nG > 0 && !sans.has('grains')) {
        gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false);
        P = progs['grain' + sf]; gl.useProgram(P.p); uScene(P, s);
        lier(3, tR1); gl.uniform1i(P.u.uRel2, 3);
        gl.uniform2f(P.u.uRes, W, H); gl.uniform1f(P.u.uTau, s.tau); gl.uniform1f(P.u.uFocus, s.focus); gl.uniform1f(P.u.uDof, s.dofGrain * H / 800);
        gl.uniform1f(P.u.uExpo, 1 / 75); gl.uniform1f(P.u.uPx, s.px);
        gl.bindVertexArray(vaoG); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nG);
        gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
      }
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.bindVertexArray(vaoV);
      // 3. l'air éclairé, à mi-définition
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible.fAir); gl.viewport(0, 0, cible.aw, cible.ah);
      P = progs['air' + sf]; gl.useProgram(P.p); uScene(P, s);
      lier(0, cible.tS); lier(3, tR1); gl.uniform1i(P.u.uImg, 0); gl.uniform1i(P.u.uRel2, 3);
      gl.uniformMatrix4fv(P.u.uIVP, false, s.IVP); gl.uniform2f(P.u.uRes, cible.aw, cible.ah); gl.uniform1f(P.u.uFrame, frame % 64); gl.uniform1f(P.u.uAir, s.air);
      if (!sans.has('air')) gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 4. le halo
      P = progs.bas; gl.useProgram(P.p);
      let src = cible.tS, sw = W, sh = H;
      cible.bas.forEach((l, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.viewport(0, 0, l.w, l.h);
        lier(0, src); lier(1, cible.tAir); gl.uniform1i(P.u.uT, 0); gl.uniform1i(P.u.uAir, 1);
        gl.uniform2f(P.u.uTx, 1 / sw, 1 / sh); gl.uniform1f(P.u.uFirst, i === 0 ? 1 : 0);
        if (!sans.has('halo')) gl.drawArrays(gl.TRIANGLES, 0, 3);
        src = l.t; sw = l.w; sh = l.h;
      });
      P = progs.haut; gl.useProgram(P.p);
      let petit = cible.bas[cible.bas.length - 1];
      for (let i = cible.bas.length - 2; i >= 0; i--) {
        const d = cible.haut[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h);
        lier(0, petit.t); lier(1, cible.bas[i].t); gl.uniform1i(P.u.uSmall, 0); gl.uniform1i(P.u.uCur, 1);
        gl.uniform2f(P.u.uTx, 1 / petit.w, 1 / petit.h); gl.uniform1f(P.u.uK, 1);
        if (!sans.has('halo')) gl.drawArrays(gl.TRIANGLES, 0, 3);
        petit = d;
      }
      // 5. la composition
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      P = progs.compo; gl.useProgram(P.p);
      lier(0, cible.tS); lier(1, cible.tAir); lier(2, petit.t); lier(3, cible.bas[1] ? cible.bas[1].t : cible.bas[0].t);
      gl.uniform1i(P.u.uScene, 0); gl.uniform1i(P.u.uAir, 1); gl.uniform1i(P.u.uBl, 2); gl.uniform1i(P.u.uFlou, 3);
      gl.uniform2f(P.u.uRes, W, H); gl.uniform1f(P.u.uExpo, s.expo); gl.uniform1f(P.u.uBloom, s.halo / cible.bas.length); gl.uniform1f(P.u.uVig, 1);
      gl.uniform1f(P.u.uTime, s.t); gl.uniform1f(P.u.uFocus, s.focus); gl.uniform1f(P.u.uDofK, s.dof); gl.uniform1f(P.u.uNuit, s.ciel && CS ? CS.nuit(s.ciel.e) : 0);
      if (!sans.has('compo')) gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // l'Archipel suspendu : plateaux, métal, vitrine, ciel, grains, verre ; puis l'air, le halo et la composition communs
    function dessinerSuspendu(s) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible.fS); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 400); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      if (!sans.has('terrain')) RS.dessiner(s);
      gl.depthMask(false);
      let P = progs.ciel_a; gl.useProgram(P.p); uScene(P, s); gl.uniformMatrix4fv(P.u.uIVP, false, s.IVP);
      gl.bindVertexArray(vaoV); if (!sans.has('ciel')) gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false);
      if (!sans.has('grains')) RS.dessinerGrains(s);
      RS.dessinerVerre(s);
      gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.bindVertexArray(vaoV);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible.fAir); gl.viewport(0, 0, cible.aw, cible.ah);
      P = progs.air_a; gl.useProgram(P.p); uScene(P, s); RS.uniformesPlateaux(P);
      lier(0, cible.tS); gl.uniform1i(P.u.uImg, 0);
      gl.uniformMatrix4fv(P.u.uIVP, false, s.IVP); gl.uniform2f(P.u.uRes, cible.aw, cible.ah); gl.uniform1f(P.u.uFrame, frame % 64); gl.uniform1f(P.u.uAir, s.air);
      if (!sans.has('air')) gl.drawArrays(gl.TRIANGLES, 0, 3);
      halo(s);
    }
    function halo(s) {
      let P = progs.bas; gl.useProgram(P.p);
      let src = cible.tS, sw = W, sh = H;
      cible.bas.forEach((l, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.viewport(0, 0, l.w, l.h);
        lier(0, src); lier(1, cible.tAir); gl.uniform1i(P.u.uT, 0); gl.uniform1i(P.u.uAir, 1);
        gl.uniform2f(P.u.uTx, 1 / sw, 1 / sh); gl.uniform1f(P.u.uFirst, i === 0 ? 1 : 0);
        if (!sans.has('halo')) gl.drawArrays(gl.TRIANGLES, 0, 3);
        src = l.t; sw = l.w; sh = l.h;
      });
      P = progs.haut; gl.useProgram(P.p);
      let petit = cible.bas[cible.bas.length - 1];
      for (let i = cible.bas.length - 2; i >= 0; i--) {
        const d = cible.haut[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h);
        lier(0, petit.t); lier(1, cible.bas[i].t); gl.uniform1i(P.u.uSmall, 0); gl.uniform1i(P.u.uCur, 1);
        gl.uniform2f(P.u.uTx, 1 / petit.w, 1 / petit.h); gl.uniform1f(P.u.uK, 1);
        if (!sans.has('halo')) gl.drawArrays(gl.TRIANGLES, 0, 3);
        petit = d;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      P = progs.compo; gl.useProgram(P.p);
      lier(0, cible.tS); lier(1, cible.tAir); lier(2, petit.t); lier(3, cible.bas[1] ? cible.bas[1].t : cible.bas[0].t);
      gl.uniform1i(P.u.uScene, 0); gl.uniform1i(P.u.uAir, 1); gl.uniform1i(P.u.uBl, 2); gl.uniform1i(P.u.uFlou, 3);
      gl.uniform2f(P.u.uRes, W, H); gl.uniform1f(P.u.uExpo, s.expo); gl.uniform1f(P.u.uBloom, s.halo / cible.bas.length); gl.uniform1f(P.u.uVig, 1);
      gl.uniform1f(P.u.uTime, s.t); gl.uniform1f(P.u.uFocus, s.focus); gl.uniform1f(P.u.uDofK, s.dof); gl.uniform1f(P.u.uNuit, s.ciel && CS ? CS.nuit(s.ciel.e) : 0);
      if (!sans.has('compo')) gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function lire() { const px = new Uint8Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, W, H }; }
    return { gl, champ, dessiner, lire, mesurerCiel, preparer, pret: (sc) => !!pretes[sc === 'archipel' && RS ? 'archipel' : 'dunes'], get ciel() { return CS; }, oublier() { aRecu = false; nG = 0; if (RS) RS.oublier(); }, get suspendu() { return !!RS; }, get lineaire() { return lineaire; }, perdu: () => gl.isContextLost() };
  }

  /* ═══════════════════ le moteur ═══════════════════ */
  const DEFAUT = { scene: 'dunes', outil: 'sculpter', vent: 1, debit: 1, auto: true, lumiere: 'reelle', lunea: 'reelle', halo: 1, poussiere: 1, eclats: 1, profondeur: 1, pause: false, qualite: 1 };
  const JUGE = 90, LENT = 40, BAISSE = 0.8, BAISSES = 2;

  function creer(hote, options) {
    const cfg = Object.assign({}, DEFAUT, options || {});
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    hote.appendChild(canvas);
    let rendu = null, repli = null, detruit = false, raf = 0;
    try { rendu = Rendu(canvas); } catch (e) { rendu = null; window.__sableErreur = String(e && e.message || e); }
    // Android peut reprendre le contexte WebGL (écran éteint, application en arrière-plan) : on recrée tout le rendu et on rejoue la dernière image
    if (rendu && window.SOCLE && window.SOCLE.gardeGL) {
      window.SOCLE.gardeGL(canvas, { perdu() { /* la boucle saute les images tant que le contexte est perdu */ },
        restaure() { try { rendu = Rendu(canvas); preparerScene(); if (derniere) rendu.champ(derniere); } catch (e) { rendu = null; window.__sableErreur = String(e && e.message || e); } } });
    }
    const automate = !!navigator.webdriver;

    // les images de la simulation
    let gen = 0, precedente = null, derniere = null, arrivee = 0, ecart = 1 / 30, recu = 0, ipsSim = 0;
    const hCPU = new Float32Array(N); let aH = false;
    const SU = window.SABLE_SUSPENDU ? window.SABLE_SUSPENDU() : null;
    const posesCPU = new Float32Array(SU ? SU.NP * 16 : 16), hpCPU = new Float32Array(SU ? SU.NP * SU.NC : 1);
    const quand = cfg.quandImage || null;
    // la page ne garde que l'image la plus récente et ne l'envoie au GPU qu'une fois par image affichée ;
    // les images dépassées sont rendues aussitôt au worker (qui n'en envoie pas plus de trois d'avance)
    let attente = null;
    const run = coureur((img) => {
      if (detruit || img.kind !== 'image' || img.gen !== gen) { rendre(img); return; }
      if (attente) rendre(attente);
      attente = img;
      if (quand) quand(img);
    });
    function prendreImage() {
      if (!attente) return;
      const img = attente; attente = null;
      const t = performance.now() / 1000;
      if (derniere) { const e = Math.min(0.25, Math.max(1 / 120, t - arrivee)); ecart += (e - ecart) * 0.3; }
      arrivee = t;
      if (img.h) { hCPU.set(img.h); aH = true; }
      if (img.suspendu) { posesCPU.set(img.poses); hpCPU.set(img.hp); aH = true; }
      if (rendu) rendu.champ(img); else if (repli) repli.champ(img);
      if (precedente) rendre(precedente);
      precedente = derniere; derniere = img; recu++;
    }
    const TAMPONS = ['h', 'a', 'b', 'g', 'hp', 'ap', 'bp', 'poses', 'bassin', 'profil'];
    function rendre(img) {
      if (!img || !img.g) return;
      const m = { type: 'rendre' }, tr = [];
      for (const k of TAMPONS) if (img[k] && img[k].buffer) { m[k] = img[k]; tr.push(img[k].buffer); img[k] = null; }
      run.envoyer(m, tr);
    }
    function demarrer(neuf) {
      gen++; precedente = derniere = null; aH = false;
      if (attente) { rendre(attente); attente = null; }
      if (rendu) rendu.oublier();
      const chaud = !neuf && window.SABLE_CHAUD && window.SABLE_CHAUD[cfg.scene];
      run.demarrer({ type: 'start', gen, scene: cfg.scene, chaud: chaud ? chaud.b64 : null, graineChaud: chaud ? chaud.graine : 0, pause: cfg.pause || document.hidden,
        reglages: { vent: cfg.vent, debit: cfg.debit, auto: cfg.auto, pluie: cfg.pluie || 'auto' } });
      if (/sans=[^&]*calcul/.test(location.search)) setTimeout(() => run.envoyer({ type: 'pause', pause: true }), 1500);
    }

    if (!rendu) repli = window.SABLE_REPLI ? window.SABLE_REPLI.creer(hote, canvas) : null;

    // taille et caméra
    let qualite = cfg.qualite, juges = 0, baisses = 0, ips = 60, avant = 0;
    // [vague 3] le juge commun (briques/qualite/qualite.js) : il baisse ET remonte, mesuré sur la durée réelle des images, avec une
    // mémoire par appareil. Les niveaux restent ceux du sable (la définition : 1, puis les deux paliers d'origine 0,8 et 0,64) ;
    // tout en bas, la brique baisse encore la définition jusqu'à ×0,8. Sous automate, pas de jugement (images comparables),
    // sauf avec ?qualite=essai.
    const NIV_Q = { eco: 0.64, normal: 0.8, beau: 1 };
    const jugeQ = !automate || /qualite=essai/.test(location.search);
    const Q = window.QUALITE && rendu ? window.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-sable', depart: jugeQ ? 'auto' : 'beau', echelleMin: 0.8,
      surChange() { qualite = cfg.qualite * NIV_Q[Q.niveau] * Q.echelle; taille(); } }) : null;
    if (Q) qualite = cfg.qualite * NIV_Q[Q.niveau] * Q.echelle;
    let dpr = 1, cssW = 1, cssH = 1;
    function taille() {
      cssW = Math.max(1, hote.clientWidth || innerWidth); cssH = Math.max(1, hote.clientHeight || innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      if (!window.VoyagesAndroid && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) dpr = Math.min(dpr, Math.sqrt(2073600 / (cssW * cssH))); // ordinateur : 1920×1080 de rendu au plus
      dpr *= qualite;
      const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    taille();
    const ro = window.ResizeObserver ? new ResizeObserver(taille) : null;
    if (ro) ro.observe(hote); else addEventListener('resize', taille);

    let camFwd = [0, 0, -1];
    let VP = null, IVP = null, camPos = [0, 0, 0], regX = 0, focus = 8, fovCourant = 0.6, coteX = false;
    // l'Archipel suspendu : la pile entière en portrait ; en paysage, un cadre plus serré qui glisse vers ce qui se tend
    let viseY = 1.0, interet = 1.0;
    function cameraSuspendu(t) {
      const asp = cssW / cssH, portrait = asp < 0.95;
      const fov = 40 * Math.PI / 180, tv = Math.tan(fov / 2);
      const yMin = -2.65, yMax = 8.55, xDemi = 2.55;
      let dist = Math.max((yMax - yMin) / 2 / tv, xDemi / (tv * asp)) * 1.04;
      let haut = (yMax - yMin) / 2;
      if (!portrait) { dist *= 0.72; haut *= 0.72; }
      // ce qui se tend : le plateau le plus près de céder, sinon le milieu de la pile
      if (derniere && derniere.poses) {
        let best = -1, by = 2.6;
        for (let k = 0; k < SU.NP; k++) { const tn = derniere.poses[k * 16 + 6]; if (tn > best) { best = tn; by = derniere.poses[k * 16 + 1]; } }
        const cible = best > 0.6 ? by - 0.9 : 1.0;
        interet += (cible - interet) * 0.01;
      }
      const yc0 = (yMin + yMax) / 2, marge = (yMax - yMin) / 2 - haut;
      viseY += (Math.max(yc0 - marge, Math.min(yc0 + marge, interet)) - viseY) * 0.03;
      const yaw = 0.09 * Math.sin(t * 0.021) + 0.03 * Math.sin(t * 0.053), el = 0.2 + 0.025 * Math.sin(t * 0.031);
      const vise = [0.1 * Math.sin(t * 0.017), viseY, -0.1];
      camPos = [vise[0] + Math.sin(yaw) * Math.cos(el) * dist, vise[1] + Math.sin(el) * dist, vise[2] + Math.cos(yaw) * Math.cos(el) * dist];
      // la mise au point suit le plateau le plus tendu
      const fd = Math.hypot(camPos[0], camPos[1] - interet, camPos[2]);
      focus += (fd - focus) * 0.03;
      coteX = false;
      const V = regard(camPos, vise), Pm = persp(fov, asp, 0.05, 300);
      VP = mult(Pm, V); IVP = inv(VP); fovCourant = fov;
      return { fov };
    }
    function camera(t) {
      if (cfg.scene === 'archipel' && SU) return cameraSuspendu(t);
      const S = SCENES[cfg.scene], portrait = cssW < cssH * 0.95, CC = (rendu && rendu.ciel && S.camCiel) || S.cam, C = portrait ? CC.haut : CC.large;
      const src = derniere ? derniere.filet : [0, 0, 7, 0, 0, 0];
      regX += (src[0] * 0.45 - regX) * 0.006;
      const asp = cssW / cssH;
      let fov = C.fov * Math.PI / 180;
      if (!portrait && asp < 1.35) fov = Math.min(2 * Math.atan(Math.tan(fov / 2) * 1.35 / asp), 62 * Math.PI / 180);
      // la caméra suit doucement le filet, de côté (paysage) ou en profondeur (portrait, vue le long de x)
      const k = C.cote ? 0 : 1, dz = C.cote ? 1 : 0; coteX = !!C.cote;
      camPos = [C.pos[0] + regX * 0.6 * k + Math.sin(t * 0.045) * C.derive[0] * k, C.pos[1] + Math.sin(t * 0.031) * C.derive[1], C.pos[2] + Math.sin(t * 0.045) * C.derive[0] * dz];
      const vise = [C.vise[0] + regX * 0.5 * k + Math.sin(t * 0.027) * C.derive[0] * 0.7 * k, C.vise[1], C.vise[2] + Math.sin(t * 0.027) * C.derive[0] * 0.7 * dz];
      const V = regard(camPos, vise), Pm = persp(fov, asp, 0.05, 300);
      VP = mult(Pm, V); IVP = inv(VP); fovCourant = fov;
      camFwd = nrm([vise[0] - camPos[0], vise[1] - camPos[1], vise[2] - camPos[2]]);
      const fd = Math.hypot(camPos[0] - src[0], camPos[1] - (src[3] + 0.4), camPos[2] - src[1]);
      focus += (fd - focus) * 0.03;
      return { fov };
    }

    // le doigt : rayon depuis l'écran jusqu'au relief
    function hauteur(wx, wz) {
      let gx = (wx + WX / 2) / DX - 0.5, gz = (wz + WZ / 2) / DX - 0.5;
      if (gx < 0 || gz < 0 || gx > NX - 1.001 || gz > NZ - 1.001) return cfg.scene === 'archipel' ? -3.4 : 0;
      const x0 = gx | 0, z0 = gz | 0; gx -= x0; gz -= z0;
      const i = z0 * NX + x0, a = hCPU[i] + (hCPU[i + 1] - hCPU[i]) * gx, b = hCPU[i + NX] + (hCPU[i + NX + 1] - hCPU[i + NX]) * gx;
      return a + (b - a) * gz;
    }
    function rayon(cx, cy) {
      const r = canvas.getBoundingClientRect();
      const x = ((cx - r.left) / r.width) * 2 - 1, y = -(((cy - r.top) / r.height) * 2 - 1);
      const a = xf(IVP, x, y, -1), b = xf(IVP, x, y, 1);
      let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz);
      return [dx / L, dy / L, dz / L];
    }
    // hauteur du sable d'un plateau dans son repère (dernier champ reçu)
    function hPl(k, lx, lz) {
      const p = SU.PLATEAUX[k];
      let gx = lx / p.dx + (SU.NXp - 1) / 2, gz = lz / p.dx + (SU.NZp - 1) / 2;
      gx = Math.max(1, Math.min(SU.NXp - 2.001, gx)); gz = Math.max(1, Math.min(SU.NZp - 2.001, gz));
      const x0 = gx | 0, z0 = gz | 0, fx = gx - x0, fz = gz - z0, i = k * SU.NC + z0 * SU.NXp + x0, h = hpCPU;
      const a = h[i] + (h[i + 1] - h[i]) * fx, c = h[i + SU.NXp] + (h[i + SU.NXp + 1] - h[i + SU.NXp]) * fx;
      return a + (c - a) * fz;
    }
    function versPl(k, x, y, z) {
      const o = k * 16, th = posesCPU[o + 3], c = Math.cos(th), s = Math.sin(th), dx = x - posesCPU[o], dy = y - posesCPU[o + 1];
      return [c * dx + s * dy, -s * dx + c * dy, z - posesCPU[o + 2]];
    }
    // le doigt sur l'Archipel : le premier plateau touché par le rayon (sable ou tôle), sinon le plan vertical de la pile
    function viserSuspendu(cx, cy, garder) {
      if (!IVP || !aH) return null;
      const d = rayon(cx, cy), o = camPos;
      let best = null;
      for (let k = 0; k < SU.NP; k++) {
        if (garder !== undefined && garder >= 0 && k !== garder) continue;
        const P = SU.PLATEAUX[k];
        let dessus = false;
        for (let t = 2; t < 40; t += 0.012) {
          const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
          const q = versPl(k, x, y, z);
          if (Math.abs(q[0]) > P.W / 2 || Math.abs(q[2]) > P.D / 2) { dessus = false; continue; }
          const hs = hPl(k, q[0], q[2]);
          if (q[1] > hs) { dessus = true; continue; }
          // la surface traversée par le dessus ; un rayon entré sous la tôle passe son chemin
          if (dessus) { if (!best || t < best.t) best = { t, x, y, z, plateau: k, lx: q[0], lz: q[2], ly: hs }; break; }
          if (q[1] < -0.12) continue;
          if (!best || t < best.t) best = { t, x, y, z, plateau: k, lx: q[0], lz: q[2], ly: hs };   // le chant de la tôle
          break;
        }
      }
      if (best) return best;
      // pas de plateau sous le doigt : le plan vertical de la pile (z = 0)
      if (Math.abs(d[2]) < 1e-4) return null;
      const t = -o[2] / d[2], x = o[0] + d[0] * t, y = o[1] + d[1] * t;
      let pk = -1, pd = 0.7;
      for (let k = 0; k < SU.NP; k++) {
        const q = versPl(k, x, y, 0), P = SU.PLATEAUX[k];
        const dd = Math.hypot(Math.max(0, Math.abs(q[0]) - P.W / 2), q[1] - 0.05);
        if (dd < pd) { pd = dd; pk = k; }
      }
      if (garder !== undefined && garder >= 0) pk = garder;
      const r = { t, x, y, z: 0, plateau: pk, lx: 0, lz: 0 };
      if (pk >= 0) { const q = versPl(pk, x, y, 0); r.lx = q[0]; r.lz = 0; }
      return r;
    }
    function viser(cx, cy) {
      if (repli) return repli.viser(cx, cy);
      if (cfg.scene === 'archipel' && SU && (rendu || !repli)) return viserSuspendu(cx, cy);
      if (!IVP || !aH) return null;
      let [dx, dy, dz] = rayon(cx, cy);
      let prev = null;
      for (let t = 0.3; t < 80; t += 0.02 + t * 0.004) {
        const px = camPos[0] + dx * t, py = camPos[1] + dy * t, pz = camPos[2] + dz * t;
        if (Math.abs(px) > WX / 2 + 2 && Math.abs(pz) > WZ / 2 + 2 && t > 30) break;
        const hh = hauteur(px, pz);
        if (py <= hh) {
          if (prev) { // affiner
            let lo = prev, hi = t; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (camPos[1] + dy * m <= hauteur(camPos[0] + dx * m, camPos[2] + dz * m)) hi = m; else lo = m; }
            t = hi;
          }
          const x = camPos[0] + dx * t, z = camPos[2] + dz * t;
          if (Math.abs(x) > WX / 2 - 0.15 || Math.abs(z) > WZ / 2 - 0.15) return null;
          return { x, z };
        }
        prev = t;
      }
      return null;
    }
    const fx = unEuro(1.6, 0.9, 1), fz = unEuro(1.6, 0.9, 1);
    let doigt = null, curseur = [0, 0, 0.3, 0], curCible = 0;
    // les gestes sur l'Archipel : le plateau touché reste celui du geste jusqu'au lever du doigt
    let doigtS = null, curK = -1;
    const OUTILS_PL = { sculpter: 1, mouiller: 1, souffler: 1 };
    function surPlan(k, ly, cx, cy) {
      const d = rayon(cx, cy), o = camPos, q0 = versPl(k, o[0], o[1], o[2]);
      const th = posesCPU[k * 16 + 3], c = Math.cos(th), sn = Math.sin(th);
      const dl = [c * d[0] + sn * d[1], -sn * d[0] + c * d[1], d[2]];
      if (Math.abs(dl[1]) < 1e-4) return null;
      const t = (ly - q0[1]) / dl[1]; if (t < 0) return null;
      return { lx: q0[0] + dl[0] * t, lz: q0[2] + dl[2] * t };
    }
    function surPile(cx, cy, z) {
      const d = rayon(cx, cy), o = camPos; if (Math.abs(d[2]) < 1e-4) return null;
      const t = (z - o[2]) / d[2]; return { x: o[0] + d[0] * t, y: o[1] + d[1] * t };
    }
    function pointeurSuspendu(phase, cx, cy, ex) {
      const t = performance.now() / 1000, o = cfg.outil;
      if (!rendu) {
        // le repli (vue de côté) : la visée vient de lui, sans plan du plateau
        const p = repli ? repli.viser(cx, cy, true) : null;
        if (phase === 'haut') { if (doigtS) envoyerS('haut', 0, 0); doigtS = null; return true; }
        if (!p || (phase === 'bas' && OUTILS_PL[o] && p.plateau < 0)) return phase !== 'bas';
        if (phase === 'bas' || !doigtS) doigtS = { k: p.plateau, x: p.x, y: p.y, lx: p.lx, lz: 0, ly: 0.05, t, vx: 0, vy: 0, vz: 0, vl: 0 };
        const g = doigtS, dt = Math.max(1 / 240, t - g.t), dlx = p.lx - g.lx;
        g.vx += ((p.x - g.x) / dt - g.vx) * 0.5; g.vy += ((p.y - g.y) / dt - g.vy) * 0.5; g.vl += (Math.abs(dlx) / dt - g.vl) * 0.5;
        g.x = p.x; g.y = p.y; g.lx = p.lx; g.t = t;
        envoyerS(phase, dlx, 0); return true;
      }
      if (phase === 'bas') {
        const p = viserSuspendu(cx, cy);
        if (!p) return false;
        if (OUTILS_PL[o] && p.plateau < 0) return false;
        doigtS = { k: p.plateau, x: p.x, y: p.y, lx: p.lx, lz: p.lz, ly: p.ly || 0.05, t, vx: 0, vy: 0, vz: 0, vl: 0 };
        envoyerS('bas', 0, 0);
        curseur = [p.lx, p.lz, rayonOutil(false), OUTILS_PL[o] ? 1 : 0]; curCible = OUTILS_PL[o] ? 1 : 0; curK = p.plateau;
        return true;
      }
      if (!doigtS) return false;
      if (phase === 'haut') { envoyerS('haut', 0, 0); doigtS = null; curCible = 0; return true; }
      const g = doigtS, dt = Math.max(1 / 240, t - g.t);
      let dlx = 0, dlz = 0, chem = null, decal = null;
      if (g.k >= 0 && OUTILS_PL[o]) {
        const q = surPlan(g.k, g.ly, cx, cy); if (!q) return true;
        // les points intermédiaires reçus du doigt, posés sur le même plateau, dans l'ordre
        if (ex && ex.avant && ex.avant.length) { chem = []; for (const a of ex.avant) { const w = surPlan(g.k, g.ly, a.x, a.y); if (w) chem.push(w.lx, w.lz); } }
        // le point prévu : seulement pour le curseur affiché
        if (ex && ex.predit) { const w = surPlan(g.k, g.ly, ex.predit.x, ex.predit.y); if (w) { const ox = w.lx - q.lx, oz = w.lz - q.lz, l = Math.hypot(ox, oz), c = l > 0.5 ? 0.5 / l : 1; decal = [ox * c, oz * c]; } }
        dlx = q.lx - g.lx; dlz = q.lz - g.lz;
        g.vl += (Math.hypot(dlx, dlz) / dt - g.vl) * 0.5;
        g.lx = q.lx; g.lz = q.lz;
      }
      const w = surPile(cx, cy, g.k >= 0 ? posesCPU[g.k * 16 + 2] : 0);
      if (w) {
        g.vx += ((w.x - g.x) / dt - g.vx) * 0.5; g.vy += ((w.y - g.y) / dt - g.vy) * 0.5;
        g.x = w.x; g.y = w.y;
        if (g.k >= 0 && !OUTILS_PL[o]) { const q = versPl(g.k, w.x, w.y, 0); g.lx = q[0]; }
      }
      g.t = t;
      envoyerS('bouge', dlx, dlz, chem);
      curseur = [g.lx + (decal ? decal[0] : 0), g.lz + (decal ? decal[1] : 0), rayonOutil(g.vl > 1.25), OUTILS_PL[o] ? 1 : 0];
      return true;
    }
    function envoyerS(phase, dlx, dlz, chem) {
      const g = doigtS; if (!g) return;
      const v = OUTILS_PL[cfg.outil] ? g.vl : Math.hypot(g.vx, g.vy);
      run.envoyer({ type: 'geste', outil: cfg.outil, phase, x: g.x, y: g.y, z: 0, plateau: g.k, lx: g.lx, lz: g.lz, dlx, dlz, chemin: chem && chem.length ? chem : undefined, vx: g.vx, vy: g.vy, vz: 0, v });
      dernierGeste = performance.now();
      if (cfg.quandGeste) cfg.quandGeste(cfg.outil, phase, v);
    }
    // ex (facultatif) : { avant: [{ x, y, dt }] les points intermédiaires reçus depuis le dernier évènement (dt : secondes avant lui),
    // predit: { x, y } le point que le navigateur prévoit }. Les points reçus passent par le filtre, dans l'ordre, avant le point d'arrivée ;
    // le point prévu ne sert qu'à placer le curseur affiché, jamais au geste.
    function pointeur(phase, cx, cy, ex) {
      if (cfg.scene === 'archipel' && SU) return pointeurSuspendu(phase, cx, cy, ex);
      const t = performance.now() / 1000;
      const p = viser(cx, cy);
      if (phase === 'bas') {
        if (!p) return false;
        fx.reset(); fz.reset();
        const x = fx.filtre(p.x, t), z = fz.filtre(p.z, t);
        doigt = { x, z, t, vx: 0, vz: 0 };
        envoyerGeste('bas', x, z, null);
        curseur = [x, z, rayonOutil(false), 1]; curCible = 1;
        return true;
      }
      if (!doigt) return false;
      if (phase === 'haut') { envoyerGeste('haut', doigt.x, doigt.z, null); doigt = null; curCible = 0; return true; }
      if (!p) return true;
      let chemin = null;
      if (ex && ex.avant && ex.avant.length) {
        chemin = [];
        for (const q of ex.avant) { const w = viser(q.x, q.y); if (w) chemin.push(fx.filtre(w.x, t - q.dt), fz.filtre(w.z, t - q.dt)); }
      }
      const x = fx.filtre(p.x, t), z = fz.filtre(p.z, t), dt = Math.max(1 / 240, t - doigt.t);
      const vx = (x - doigt.x) / dt, vz = (z - doigt.z) / dt;
      doigt.vx += (vx - doigt.vx) * 0.5; doigt.vz += (vz - doigt.vz) * 0.5;
      const prev = { x: doigt.x, z: doigt.z };
      doigt.x = x; doigt.z = z; doigt.t = t;
      envoyerGeste('bouge', x, z, prev, chemin);
      const v = Math.hypot(doigt.vx, doigt.vz);
      curseur = [x, z, rayonOutil(v > 1.25), 1];
      if (ex && ex.predit) { const w = viser(ex.predit.x, ex.predit.y); if (w) { const ox = w.x - p.x, oz = w.z - p.z, o = Math.hypot(ox, oz), k = o > 0.5 ? 0.5 / o : 1; curseur[0] += ox * k; curseur[1] += oz * k; } }
      return true;
    }
    function rayonOutil(vif) { const o = cfg.outil; if (cfg.scene === 'archipel') return o === 'mouiller' ? 0.3 : o === 'souffler' ? 0.45 : vif ? 0.36 : 0.24; return o === 'filet' ? 0.18 : o === 'breche' ? 0.8 : o === 'mouiller' ? 0.36 : o === 'souffler' ? 0.55 : o === 'digue' ? 0.32 : vif ? 0.45 : 0.28; }
    let dernierGeste = 0;
    function envoyerGeste(phase, x, z, prev, chemin) {
      const v = doigt ? Math.hypot(doigt.vx, doigt.vz) : 0;
      const dx = prev ? x - prev.x : 0, dz = prev ? z - prev.z : 0;
      run.envoyer({ type: 'geste', outil: cfg.outil, phase, x, z, px: prev ? prev.x : undefined, pz: prev ? prev.z : undefined, chemin: chemin && chemin.length ? chemin : undefined,
        dx: dx || (doigt ? doigt.vx : 0), dz: dz || (doigt ? doigt.vz : 0), vx: doigt ? doigt.vx : 0, vz: doigt ? doigt.vz : 0, v });
      dernierGeste = performance.now();
      if (cfg.quandGeste) cfg.quandGeste(cfg.outil, phase, v);
    }

    // [Lot 5] photo de la scène seule : une copie du canevas prise dans la même tâche que le dessin (le tampon WebGL n'est
    // pas gardé), sans l'anneau de l'outil ; les commandes sont des éléments HTML posés par-dessus, elles n'y sont jamais
    let photoAttente = null;
    function copieToile() {
      const cv = repli ? [...hote.querySelectorAll('canvas')].filter((q) => q.style.display !== 'none').pop() || canvas : canvas;
      const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0);
      return c;
    }
    /* ───── [Lot 5] le ciel réel ─────
       Dunes, lumière « réelle » : le Soleil (le jour), la Lune (la nuit) d'Astronomy Engine, à l'heure de l'appareil et pour le lieu par
       défaut (ciel-reel.js). Archipel : la Lune réelle (phase, position) en disque dans le ciel, et son éclat qui suit la phase.
       Le beau prime sur le réel :
       - la hauteur du Soleil est compressée dans [3°, 25°] (jamais de midi plat : un soleil haut garde les ombres longues de
         la lumière rasante) et descend vers 0,5° dans le crépuscule ; la Lune de la nuit dans [10°, 30°] ;
       - l'azimut est compté depuis un cadrage fixe : ±39° du centre (le soleil du matin à droite, celui du soir à gauche,
         droit devant à midi), jamais derrière la caméra ; le ciel n'est pas dans le cadre des dunes, seules comptent l'ombre,
         la couleur et l'éclat ;
       - les couleurs passent du couchant (soleil bas) à la rasante (soleil plus haut) ; entre -9° et -3° de hauteur du
         Soleil, le ciel glisse vers la nuit ; une Lune sous l'horizon ne laisse que la lumière d'étoiles de la nuit d'origine
         (la scène reste lisible), une Lune nouvelle garde 35 % de l'éclat d'origine ;
       - Archipel : la lumière du décor garde sa direction (celle qui montre le mieux les plateaux) ; seul son éclat suit la phase
         (55 à 100 %) ; la Lune est dessinée dans le ciel à sa place compressée (au-dessus de l'horizon de l'image, selon son azimut)
         quand elle est levée, et n'est pas dessinée sinon. */
    const CR = window.CIEL_REEL, rad = Math.PI / 180;
    const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const mixV = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
    let cielE = null, cielT = -1e9, cielL = null, cielEC = null;
    function etatCiel() {
      const t = performance.now();
      if (!cielE || t - cielT > 10000) { cielT = t; cielE = CR ? CR.etat() : null; cielEC = cielE && CR.etatCiel ? CR.etatCiel(cielE.date) : null; cielL = null; }
      return cielE;
    }
    function dirDe(az, h) {       // x à droite, y en haut, la caméra regarde vers −z ; theta : −39° (à gauche) … +39° (à droite)
      const th = 39 * Math.max(-1, Math.min(1, (180 - az) / 60)) * rad, c = Math.cos(h * rad);
      return [Math.sin(th) * c, Math.sin(h * rad), -Math.cos(th) * c];
    }
    function lumiereDunes(E) {
      const so = E.soleil, lu = E.lune, J = LUMIERES.couchant, R = LUMIERES.rasante, N = LUMIERES.lune;
      const w = 1 - lisse(2, 24, so.alt), wd = lisse(-9, -3, so.alt);
      const hS = so.alt >= 0 ? 3 + 22 * (1 - Math.exp(-so.alt / 22)) : 3 + 0.5 * so.alt;
      const dayK = lisse(-6, 0.5, so.alt), nightK = lisse(-6, -10, so.alt);
      const vL = lisse(-0.8, 6, lu.alt), hL = 10 + 20 * (1 - Math.exp(-Math.max(lu.alt, 0) / 25));
      const lunaire = so.alt < -6;
      const sunJ = mixV(R.sunCol, J.sunCol, w).map((x) => x * dayK);
      const kL = vL > 0 ? (0.35 + 0.65 * lu.fraction) * (0.6 + 0.4 * vL) : 0.5;
      const sunN = N.sunCol.map((x) => x * kL * nightK);
      const amb = (k) => mixV(N[k], mixV(R[k], J[k], w), wd);
      return {
        sun: nrm(lunaire ? (vL > 0 ? dirDe(lu.az, hL) : N.sun) : dirDe(so.az, hS)),
        sunCol: lunaire ? sunN : sunJ,
        skyHi: amb('skyHi'), skyLo: amb('skyLo'), hor: amb('hor'), bounce: amb('bounce'),
        fogK: N.fogK + (R.fogK + (J.fogK - R.fogK) * w - N.fogK) * wd, haze: N.haze + (R.haze + (J.haze - R.haze) * w - N.haze) * wd,
        expo: N.expo * (1 + 0.25 * (1 - kL)) + (R.expo + (J.expo - R.expo) * w - N.expo) * wd,
      };
    }
    /* ───── [vague 2] les Dunes sous le ciel de Nimbus ─────
       Le monde des Dunes tourne d'un cap psi (cap de la direction −z du monde) : la caméra regarde le ciel réel, et le Soleil
       (la Lune la nuit) tombe là où le cadrage le voulait (±39°, jamais derrière la caméra). La lumière n'est plus inventée :
       couleur du Soleil, ciel, horizon et rebond sont lus dans le ciel lui-même (mesurerCiel). La hauteur de la lumière est celle
       du Soleil jusqu'à 12°, puis s'infléchit vers 25° (les ombres longues des Dunes, sans midi plat ; le Soleil n'est dans le
       cadre que bas sur l'horizon, où les deux hauteurs se confondent) ; couché, il éclaire encore à ras quelques minutes.
       Couchant, rasante et lune gardent leur lumière d'origine et reçoivent un ciel accordé (Soleil bas, plus haut, nuit lunaire). */
    const thetaDe = (az) => 39 * Math.max(-1, Math.min(1, (180 - az) / 60));
    let psi = null;
    const versMonde = (v) => { const a = Math.atan2(v[0], -v[2]) - (psi || 0) * rad, r = Math.hypot(v[0], v[2]); return [r * Math.sin(a), v[1], -r * Math.cos(a)]; };
    const dirCiel = (az, alt) => CR.direction(az, alt);
    const TURB = 1.25;            // l'air du désert : un peu plus d'aérosols que Nimbus (horizon plus laiteux, couchant plus chaud)
    const PRESETS_CIEL = {         // ciel accordé aux lumières d'origine : hauteur du Soleil dans le ciel, cap où tombe la lumière
      couchant: { alt: 1.5, az: 245 }, rasante: { alt: 6.5, az: 232 }, lune: { lune: true, az: 150 },
    };
    function lumiereDunesCiel(E, EC) {
      const so = E.soleil, lu = E.lune, N = LUMIERES.lune;
      const preset = cfg.lumiere !== 'reelle' ? (LUMIERES[cfg.lumiere] || LUMIERES.couchant) : null;
      let e = EC, psiC, sunSky = null, L;
      if (preset) {
        const pc = PRESETS_CIEL[cfg.lumiere] || PRESETS_CIEL.couchant, sp = preset.sun;
        const th = Math.atan2(sp[0], -sp[2]) / rad, altL = Math.asin(sp[1]) / rad;
        psiC = pc.az - th;
        if (pc.lune) {
          const m = dirCiel(pc.az, altL), sn = dirCiel(pc.az + 180 + 28, -26);
          e = Object.assign({}, EC, { lune: m, soleil: sn, fraction: 0.88, ombre: null, soleilVisible: 1 });
        } else e = Object.assign({}, EC, { soleil: dirCiel(pc.az, pc.alt), ombre: null, soleilVisible: 1 });
        L = Object.assign({}, preset);
      } else {
        const lunaire = so.alt < -6, vL = lisse(-0.8, 6, lu.alt);
        const ref = lunaire && vL > 0 ? lu : so;
        psiC = ref.az - thetaDe(ref.az);
        const base = lumiereDunes(E);
        const M = rendu && rendu.mesurerCiel(Object.assign({}, EC, { turbidite: TURB }));
        if (!M) return null;
        const wd = lisse(-9, -3, so.alt), dayK = lisse(-4, 1, so.alt);
        const hS = so.alt >= 12 ? 12 + 7 * (1 - Math.exp(-(so.alt - 12) / 16)) : so.alt >= 0 ? 4 + so.alt * 8 / 12 : Math.max(1.5, 4 + so.alt * 0.6);
        const hL = 7 + 12 * (1 - Math.exp(-Math.max(lu.alt, 0) / 22));      // la Lune reste rasante elle aussi : haute, elle aplatissait tout le relief
        const plein = lisse(9, 24, so.alt);      // le grand jour : moins de lumière diffuse et une pose plus courte, pour que le sable garde sa couleur et ses ombres
        sunSky = lunaire ? (vL > 0 ? dirCiel(lu.az, hL) : null) : dirCiel(so.az, hS);
        const KS = 3.3, kE = rendu.ciel.exposition(EC, 0, 10, 0) / 0.95;      // le ciel vu à l'exposition des Dunes
        // l'éclat du Soleil bas est relevé (racine de sa luminance) : le couchant garde sa teinte vraie sans éteindre les Dunes
        const lumS = Math.max(1e-3, 0.2126 * M.soleil[0] + 0.7152 * M.soleil[1] + 0.0722 * M.soleil[2]);
        const sunJ = M.soleil.map((x) => x * KS * dayK / Math.sqrt(lumS));
        const amb = { skyHi: M.Z.map((x) => x * kE * (0.58 - 0.20 * plein) * (1 + 0.9 * (1 - lisse(2, 12, so.alt)))), hor: M.Hs.map((x) => x * kE * 0.7), skyLo: M.Ha.map((x, i) => (x * 0.09 + M.Hs[i] * 0.16 * (1 - lisse(3, 16, so.alt))) * kE + sunJ[i] * [0.014, 0.009, 0.006][i]) };     // Soleil bas : les ombres reçoivent la lueur de l'horizon
        amb.bounce = sunJ.map((x, i) => x * [0.03, 0.021, 0.016][i]);
        L = Object.assign({}, base, {
          sunCol: lunaire ? base.sunCol.map((x, i) => x * [0.86, 1.08, 1.34][i]) : sunJ,
          skyHi: mixV(N.skyHi.map((x, i) => x * [0.58, 0.80, 1.20][i]), amb.skyHi, wd), skyLo: mixV(N.skyLo.map((x) => x * 0.8), amb.skyLo, wd),      // la nuit : des ombres bleues et profondes, une lune qui sculpte
          hor: mixV(N.hor, amb.hor, wd), bounce: mixV(N.bounce, amb.bounce, wd),
          expo: 0.86 + (0.95 - 0.20 * plein - 0.86) * wd,        // la nuit sous le ciel de Nimbus : plus sombre que la nuit d'origine (1,35), toujours lisible
        });
        if (!sunSky) L.sun = N.sun;
        L.mesure = M;
      }
      L.fogK = (L.fogK || 0.026) * (preset ? 0.28 : 0.28 - 0.09 * lisse(9, 24, so.alt));
      L.haze = (L.haze || 1) * 0.65;               // un voile plus léger : le relief lointain se lit, l'horizon reste laiteux
      L.sunSky = sunSky || (preset ? null : null);
      L.cielE = e; L.psi = psiC;
      if (preset) L.psiFixe = true;
      return L;
    }
    function lumiereArchipel(E) {
      const A = SCENES.archipel.lumiere, lu = E.lune, vL = lisse(-0.8, 6, lu.alt);
      const k = vL > 0 ? 0.55 + 0.45 * lu.fraction : 0.7;
      return Object.assign({}, A, { sunCol: mul(A.sunCol, k), expo: A.expo * (1 + 0.1 * (1 - k)) });
    }
    // la Lune dans le ciel de l'Archipel : placée à l'écran (azimut replié, hauteur compressée) ; la caméra ne fait que dériver doucement autour de la pile, la Lune suit donc le cadre
    function lunePlacee(E) {
      const L = E.lune, vis = lisse(-0.8, 3, L.alt);
      if (vis <= 0 || !IVP) return null;
      const du = (((L.az - 180) % 360) + 540) % 360 - 180, u = Math.max(-1.3, Math.min(1.3, du / 95));
      const nx = 0.55 * Math.tanh(1.1 * u), ny = 0.58 + 0.2 * (1 - Math.exp(-Math.max(0, L.alt) / 30));
      const a = xf(IVP, nx, ny, -1), b = xf(IVP, nx, ny, 1), d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const chaud = lisse(0, 14, L.alt), t0 = [1, 0.72, 0.45], t1 = [1, 0.95, 0.84];
      return { dir: d, ph: [L.soleilEcran[0], L.soleilEcran[1], L.soleilEcran[2], vis], rep: L.repere, col: t0.map((x, i) => (x + (t1[i] - x) * chaud) * 0.9 * vis) };
    }
    // [lot 6] les planètes à l'œil nu, placées comme la Lune (azimut replié, hauteur compressée) : points fixes, plus vifs que les étoiles sans crier
    function planetesPlacees(E) {
      if (!IVP) return null;
      const lu = E.lune, mvis = lisse(-0.8, 3, lu.alt), tv = Math.tan(fovCourant / 2), asp = canvas.width / canvas.height;
      const dul = (((lu.az - 180) % 360) + 540) % 360 - 180, ul = Math.max(-1.3, Math.min(1.3, dul / 95));
      const mx = 0.55 * Math.tanh(1.1 * ul), my = 0.58 + 0.2 * (1 - Math.exp(-Math.max(0, lu.alt) / 30)), rm = 0.03 / tv;      // le disque de la Lune en unités d'écran (hauteur : 2)
      const d = new Float32Array(20), c = new Float32Array(20), H = canvas.height, pxAng = 1 / (H * 0.5 / Math.tan(fovCourant / 2)), k = Math.max(0.7, H / 1000);
      (E.planetes || []).forEach((q, i) => {
        const vis = lisse(-0.8, 3, q.alt); if (vis <= 0) return;
        const du = (((q.az - 180) % 360) + 540) % 360 - 180, u = Math.max(-1.3, Math.min(1.3, du / 95));
        let nx = 0.55 * Math.tanh(1.1 * u), ny = 0.58 + 0.2 * (1 - Math.exp(-Math.max(0, q.alt) / 30));
        if (mvis > 0) {       // le beau prime : une planète ne se pose jamais sur le disque de la Lune (le ciel est replié : 3,4 rayons au moins)
          let dx = (nx - mx) * asp, dy = ny - my, dm = Math.hypot(dx, dy); const mini = 3.4 * rm;
          if (dm < mini) { if (dm < 1e-4) { dx = 0.6; dy = -0.8; dm = 1; } nx = mx + dx / dm * mini / asp; ny = my + dy / dm * mini; }
        }
        const a = xf(IVP, nx, ny, -1), b = xf(IVP, nx, ny, 1), v = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        const bas = lisse(0, 12, q.alt), ext = 0.4 + 0.6 * bas;
        const eclat = Math.min(1.5, Math.max(0.4, 0.45 + 0.22 * (1.5 - q.mag))) * ext * vis * 1.25;
        const rayon = k * Math.min(1.7, Math.max(0.85, 0.95 + 0.11 * (1.5 - q.mag))) * pxAng;
        d.set([v[0], v[1], v[2], rayon], i * 4);
        c.set([q.couleur[0], q.couleur[1] * (0.8 + 0.2 * bas), q.couleur[2] * (0.55 + 0.45 * bas), eclat], i * 4);
      });
      return { d, c };
    }
    function cielDuMoment() {
      if (cfg.scene === 'dunes' && rendu && rendu.ciel && CR && CR.etatCiel) {
        const E = etatCiel();
        if (E && cielEC) {
          if (!cielL || cielL.scene !== 'dunes' || cielL.lum !== cfg.lumiere) { const Lc = lumiereDunesCiel(E, cielEC); if (Lc) cielL = { scene: 'dunes', lum: cfg.lumiere, L: Lc }; }
          if (cielL && cielL.L.cielE) {
            const L = cielL.L;
            if (psi === null || L.psiFixe) psi = L.psi;
            else { const d = ((L.psi - psi) % 360 + 540) % 360 - 180; psi += Math.max(-0.05, Math.min(0.05, d)); }   // le ciel ne tourne jamais d'un coup
            if (L.sunSky) L.sun = nrm(versMonde(L.sunSky));
            if (automate) window.__sableCiel = { L, psi };      // pour les essais
            return { L, lune: null, planetes: null, cielE: L.cielE };
          }
        }
      }
      const E = (cfg.scene === 'archipel' ? cfg.lunea !== 'origine' : cfg.lumiere === 'reelle') ? etatCiel() : null;
      if (!E) return { L: cfg.scene === 'archipel' ? SCENES.archipel.lumiere : LUMIERES[cfg.lumiere] || LUMIERES.couchant, lune: null };
      if (!cielL || cielL.scene !== cfg.scene) cielL = { scene: cfg.scene, L: cfg.scene === 'archipel' ? lumiereArchipel(E) : lumiereDunes(E) };
      return { L: cielL.L, lune: cfg.scene === 'archipel' ? lunePlacee(E) : null, planetes: cfg.scene === 'archipel' ? planetesPlacees(E) : null };
    }
    // [vague 2] la caméra des Dunes dans le repère du ciel (x est, y zénith, z sud) ; l'exposition de Nimbus, ramenée à celle des Dunes
    function optionsCiel(e, expo) {
      const lacet = Math.atan2(camFwd[0], -camFwd[2]) / rad + psi, tangage = Math.asin(Math.max(-1, Math.min(1, camFwd[1]))) / rad;
      const k = rendu.ciel.exposition(e, lacet, tangage, 0) / expo;
      return { e, o: { lacet, tangage, champ: fovCourant / rad, temps: tAff, turbidite: TURB, expo: k, hdr: true } };
    }
    // la boucle d'affichage
    let tAff = 0, dernierT = performance.now();
    function image(now) {
      if (detruit) return;
      raf = requestAnimationFrame(image);
      prendreImage();
      const dt = Math.min(0.1, (now - dernierT) / 1000); dernierT = now;
      if (!cfg.pause) tAff += dt;
      ips += (1 / Math.max(dt, 1e-3) - ips) * 0.05;
      if (!derniere) return;
      const t = now / 1000;
      const mix = cfg.pause ? 1 : Math.min(1, (t - arrivee) / Math.max(ecart, 1e-3));
      const tau = cfg.pause ? 0 : (mix - 1) * ecart;
      camera(tAff);
      curseur[3] += (curCible - curseur[3]) * Math.min(1, dt * 10);
      const S = SCENES[cfg.scene];
      const ciel = cielDuMoment(), L = ciel.L;
      const f = derniere.filet;
      const cu = photoAttente ? [curseur[0], curseur[1], curseur[2], 0] : curseur;      // la photo n'a pas l'anneau de l'outil
      if (rendu) {
        if (rendu.perdu() || !rendu.pret(cfg.scene)) return;
        rendu.dessiner({
          L, lune: ciel.lune, planetes: ciel.planetes, pal: S.palLin || (S.palLin = new Float32Array([].concat(...S.pal.map(lin)))), bed: S.bedLin || (S.bedLin = lin(S.bed)), glow: S.glow, mist: S.mist || [0, 0, 0],
          cam: camPos, VP, IVP, t: derniere.t + tau, scene: cfg.scene, mix, tau,
          filet: [f[0], f[1], f[3], f[4]], curseur: cu, curCol: COUL_OUTIL[cfg.outil] || COUL_OUTIL.sculpter, curseurPl: cu, curK,
          focus, expo: L.expo, halo: 0.1 * cfg.halo, air: cfg.poussiere, poussiere: 0.4 + 0.6 * cfg.poussiere, dof: 2.2 * cfg.profondeur, dofGrain: 0.9 * cfg.profondeur,
          loin: S.loin, eclats: cfg.eclats, px: 1 / (2 * Math.tan(fovCourant / 2)), coteX: coteX,
          ciel: ciel.cielE ? optionsCiel(ciel.cielE, L.expo) : null,
        });
      } else if (repli) repli.dessiner(derniere, cfg, mix);
      if (photoAttente) { const ok = photoAttente; photoAttente = null; ok(copieToile()); }
      // baisse de définition : tôt, au plus deux fois, jamais sous automate
      if (Q) { if (jugeQ && !(window.VGL.enTravail && window.VGL.enTravail())) Q.image(); }
      else if (!automate && baisses < BAISSES && rendu) {
        juges++;
        if (juges > JUGE && now - avant > 1500) { avant = now; if (ips < LENT) { qualite *= BAISSE; baisses++; taille(); } juges = 0; }
      }
    }

    // la scène demandée se prépare sans geler la page ; l'autre ensuite, au repos
    let voulue = null;
    function lacher(e) { console.warn(e); window.__sableErreur = String(e && e.message || e); rendu = null; }
    function preparerScene() {
      if (!rendu) return;
      const r = rendu, sc = cfg.scene;
      r.preparer(sc, true).then((ok) => {
        if (!ok || detruit || r !== rendu) return;
        cielL = null;
        r.preparer(sc === 'archipel' ? 'dunes' : 'archipel', false, () => !doigt).catch(console.warn);
      }).catch(lacher);
    }

    function visibilite() { run.envoyer({ type: 'pause', pause: cfg.pause || document.hidden }); }
    document.addEventListener('visibilitychange', visibilite);

    demarrer();
    preparerScene();
    raf = requestAnimationFrame(image);

    return {
      canvas,
      get rendu() { return !!rendu; },
      get repli() { return !!repli; },
      get dansLaPage() { return run.dansLaPage; },
      pointeur,
      regler(o) {
        const avantScene = cfg.scene;
        Object.assign(cfg, o);
        if (o.nouveau) { delete cfg.nouveau; demarrer(true); return; }
        if (o.scene) {
          voulue = null;
          if (o.scene !== avantScene) {
            if (!rendu || rendu.pret(o.scene)) { cielL = null; demarrer(); preparerScene(); return; }
            // l'ancienne scène reste là, vivante, pendant que la suivante se prépare
            const cible = voulue = o.scene; cfg.scene = avantScene;
            rendu.preparer(cible, true).then((ok) => { if (ok && !detruit && voulue === cible) { voulue = null; cfg.scene = cible; cielL = null; demarrer(); } }).catch(lacher);
            return;
          }
        }
        if (o.pause !== undefined) visibilite();
        const r = {};
        ['vent', 'debit', 'auto', 'vitesse', 'micro', 'pluie'].forEach((k) => { if (o[k] !== undefined) r[k] = o[k]; });
        if (Object.keys(r).length) run.envoyer(Object.assign({ type: 'set' }, r));
        if (o.outil && doigt) { doigt = null; curCible = 0; }
      },
      action(nom) { run.envoyer({ type: 'action', nom }); },
      avance(pas) { run.envoyer({ type: 'avance', pas }); },
      etat() {
        return { ips, recu, qualite, niveau: Q ? Q.niveau : null, echelleQ: Q ? Q.echelle : 1, gen, scene: cfg.scene, t: derniere ? derniere.t : 0, stats: derniere ? derniere.stats : null, ng: derniere ? derniere.ng : 0,
          lineaire: rendu ? rendu.lineaire : false, dansLaPage: run.dansLaPage, focus, ecart };
      },
      // [Lot 5] ce que dit le ciel de la page : Soleil et Lune réels, et le régime de lumière retenu pour les Dunes
      ciel() {
        const E = CR && CR.etat(); if (!E) return null;
        const so = E.soleil, lu = E.lune, regime = so.alt > 2 ? 'jour' : so.alt > -6 ? 'crépuscule' : lu.alt > -0.8 ? 'nuit éclairée par la Lune' : 'nuit sans Lune';
        return { regime, soleil: so, lune: lu, lieu: E.lieu.nom, date: E.date, leve: lu.alt > -0.8 ? null : CR.prochain(E.date, true) };
      },
      photo() { return new Promise((ok) => { photoAttente = ok; setTimeout(() => { if (photoAttente === ok) { photoAttente = null; ok(derniere ? copieToile() : null); } }, 1500); }); },
      hauteur, viser,
      // pour les essais de l'Archipel : les plateaux à l'écran (centre de la tôle), leur pose, le bassin
      plateaux() {
        if (!derniere || !derniere.poses || !VP) return null;
        const r = canvas.getBoundingClientRect(), o = [];
        for (let k = 0; k < SU.NP; k++) {
          const q = k * 16, px = derniere.poses[q], py = derniere.poses[q + 1], pz = derniere.poses[q + 2], th = derniere.poses[q + 3];
          const ecr = (lx, ly) => { const p = xf(VP, px + Math.cos(th) * lx - Math.sin(th) * ly, py + Math.sin(th) * lx + Math.cos(th) * ly, pz); return { x: r.left + (p[0] * 0.5 + 0.5) * r.width, y: r.top + (0.5 - p[1] * 0.5) * r.height }; };
          o.push({ k, angle: th * 57.2958, charge: derniere.poses[q + 10], tension: derniere.poses[q + 6], loquet: derniere.poses[q + 7] > 0.5, centre: ecr(0, 0.04), gauche: ecr(-SU.PLATEAUX[k].W * 0.35, 0.04), droite: ecr(SU.PLATEAUX[k].W * 0.35, 0.04) });
        }
        return o;
      },
      // une case du sable d'un plateau (repère du plateau), dans la dernière image reçue
      lirePlateau(k, lx, lz) {
        if (!derniere || !derniere.hp || !SU) return null;
        const p = SU.PLATEAUX[k], x = Math.max(1, Math.min(SU.NXp - 2, Math.round(lx / p.dx + (SU.NXp - 1) / 2))), z = Math.max(1, Math.min(SU.NZp - 2, Math.round(lz / p.dx + (SU.NZp - 1) / 2)));
        const i = k * SU.NC + z * SU.NXp + x;
        return { h: derniere.hp[i], eau: derniere.ap[i * 4 + 3] / 255, eauLibre: derniere.bp[i * 4] / 5000, frais: derniere.bp[i * 4 + 1] / 255 };
      },
      ecranPlateau(k, lx, ly) {
        if (!derniere || !derniere.poses || !VP) return null;
        const q = k * 16, px = derniere.poses[q], py = derniere.poses[q + 1], pz = derniere.poses[q + 2], th = derniere.poses[q + 3];
        const p = xf(VP, px + Math.cos(th) * lx - Math.sin(th) * ly, py + Math.sin(th) * lx + Math.cos(th) * ly, pz), r = canvas.getBoundingClientRect();
        return { x: r.left + (p[0] * 0.5 + 0.5) * r.width, y: r.top + (0.5 - p[1] * 0.5) * r.height };
      },
      get nuage() { return derniere && derniere.nuage ? derniere.nuage.slice() : null; },
      ecranMonde(x, y, z) { if (!VP) return null; const p = xf(VP, x, y, z), r = canvas.getBoundingClientRect(); return { x: r.left + (p[0] * 0.5 + 0.5) * r.width, y: r.top + (0.5 - p[1] * 0.5) * r.height }; },
      // pour les essais : une case du dernier champ reçu, et la projection d'un point du sable à l'écran
      lireCase(x, z) {
        if (!derniere || !derniere.a) return null;
        const cx = Math.max(0, Math.min(NX - 1, Math.round((x + WX / 2) / DX - 0.5))), cz = Math.max(0, Math.min(NZ - 1, Math.round((z + WZ / 2) / DX - 0.5))), i = cz * NX + cx;
        return { h: derniere.h[i], pal: derniere.a[i * 4] / 255, ride: derniere.a[i * 4 + 1] / 255, frais: derniere.a[i * 4 + 2] / 255, eau: derniere.a[i * 4 + 3] / 255, sable: derniere.b[i * 2] / 3200 * 255 / 255, coule: derniere.b[i * 2 + 1] / 255 };
      },
      ecran(x, z) {
        if (!VP) return null;
        const y = hauteur(x, z), p = xf(VP, x, y, z), r = canvas.getBoundingClientRect();
        return { x: r.left + (p[0] * 0.5 + 0.5) * r.width, y: r.top + (0.5 - p[1] * 0.5) * r.height };
      },
      get filet() { return derniere ? derniere.filet.slice() : null; },
      lire() { return rendu ? rendu.lire() : null; },
      detruire() {
        detruit = true; cancelAnimationFrame(raf); run.detruire();
        document.removeEventListener('visibilitychange', visibilite);
        if (ro) ro.disconnect();
        canvas.remove();
      },
    };
  }

  window.SABLE = { creer, SCENES, LUMIERES, unEuro };
})();
