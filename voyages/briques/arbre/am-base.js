/* Arbre-Monde — am-base.js : espace AM, maths, petits outils WebGL 2.
   Repère partout : x droite, y vers le FOND, z haut, mètres (celui de Blender). */
(function () {
  'use strict';
  const AM = (window.AM = window.AM || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lis = (a, b, x) => { const u = borne((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }, mele = (a, b, t) => a + (b - a) * t;
  const V = {
    plus: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], fois: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    pt: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vec: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    n: (a) => Math.hypot(a[0], a[1], a[2]), unit: (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, mele: (a, b, t) => [mele(a[0], b[0], t), mele(a[1], b[1], t), mele(a[2], b[2], t)],
  };
  // matrices 3×3 rangées par LIGNES [a b c / d e f / g h i]
  const R = {
    id: () => [1, 0, 0, 0, 1, 0, 0, 0, 1],
    x: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, y: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, z: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
    fois: (A, B) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return o; },
    de: (...L) => L.reduce((a, b) => R.fois(a, b)),
    v: (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]],
    t: (A) => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]],
    cols: (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]],
    axe: (k, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; },
    vers: (a, b) => { const c = V.pt(a, b); if (c > .99999) return R.id(); if (c < -.9999) return R.axe(V.unit(V.vec(a, Math.abs(a[0]) < .8 ? [1, 0, 0] : [0, 1, 0])), Math.PI); return R.axe(V.unit(V.vec(a, b)), Math.acos(borne(c, -1, 1))); },
    // mélange de deux rotations (quaternions)
    q: (A) => { const t = A[0] + A[4] + A[8]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [s / 4, (A[7] - A[5]) / s, (A[2] - A[6]) / s, (A[3] - A[1]) / s]; } else if (A[0] > A[4] && A[0] > A[8]) { const s = Math.sqrt(1 + A[0] - A[4] - A[8]) * 2; q = [(A[7] - A[5]) / s, s / 4, (A[1] + A[3]) / s, (A[2] + A[6]) / s]; } else if (A[4] > A[8]) { const s = Math.sqrt(1 + A[4] - A[0] - A[8]) * 2; q = [(A[2] - A[6]) / s, (A[1] + A[3]) / s, s / 4, (A[5] + A[7]) / s]; } else { const s = Math.sqrt(1 + A[8] - A[0] - A[4]) * 2; q = [(A[3] - A[1]) / s, (A[2] + A[6]) / s, (A[5] + A[7]) / s, s / 4]; } return q; },
    deq: (q) => { const n = Math.hypot(...q), [w, x, y, z] = q.map((v) => v / n); return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; },
    mele: (A, B, t) => { if (t <= 0) return A; if (t >= 1) return B; const a = R.q(A), b = R.q(B), s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return R.deq(a.map((v, i) => v * (1 - t) + s * b[i] * t)); },
  };
  // matrices 4×4 rangées par COLONNES (WebGL)
  const M4 = {
    fois: (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    regard: (o, v, haut = [0, 0, 1]) => { const z = V.unit(V.moins(o, v)), x = V.unit(V.vec(haut, z)), y = V.vec(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.pt(x, o), -V.pt(y, o), -V.pt(z, o), 1]); },
    persp: (tx, ty, n, f) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]),
    pt: (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; },
  };
  function programme(gl, vs, fs, attributs, sorties) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t), src = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;\n' + s; gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) { const j = gl.getShaderInfoLog(o); throw new Error(j + '\n' + src.split('\n').map((l, i) => (i + 1) + ' ' + l).slice(0, 400).join('\n')); }
      gl.attachShader(p, o);
    }
    (attributs || []).forEach((a, i) => gl.bindAttribLocation(p, i, a)); if (sorties) gl.transformFeedbackVaryings(p, sorties, gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function texture(gl, src, o = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (src.data && src.width && !(src instanceof ImageData)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const f = o.pres ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : f); if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    const w = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); return t;
  }
  const hasard = (g) => { let f = g >>> 0; return () => { f = (f + 1831565813) >>> 0; let l = Math.imul(f ^ (f >>> 15), f | 1); l ^= l + Math.imul(l ^ (l >>> 7), l | 61); return ((l ^ (l >>> 14)) >>> 0) / 4294967296; }; };
  // une ressource : embarquée (window.AM_FICHIERS, base64) ou lue à côté de la page d'essai
  async function fichier(nom) {
    const b = window.AM_FICHIERS && window.AM_FICHIERS[nom];
    if (b) { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
    return new Promise((oui, non) => {   // (pas fetch : il refuse les fichiers de l'application, en file://)
      const x = new XMLHttpRequest(); x.open('GET', (AM.racine || '') + nom); x.responseType = 'arraybuffer';
      x.onload = () => (x.response && x.response.byteLength && (x.status === 0 || x.status === 200) ? oui(x.response) : non(new Error('introuvable : ' + nom))); x.onerror = () => non(new Error('introuvable : ' + nom)); x.send();
    });
  }
  const image = async (nom) => createImageBitmap(new Blob([await fichier(nom)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  Object.assign(AM, { borne, lis, mele, V, R, M4, programme, texture, hasard, fichier, image });
})();
