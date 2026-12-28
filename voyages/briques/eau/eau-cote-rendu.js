/*
 * « L'Eau » — Moteur de rendu WebGL2 photoréaliste (autonome, zéro dépendance)
 *
 * Pipeline :
 * 1) Upload des champs physiques du solveur Saint-Venant (Float64 -> Float32/Float16 GPU)
 * 2) Pass Caustiques (FBO 512×512) — projection réfractée d'Evan Wallace (MIT)
 * 3) Pass Réfraction (FBO écran) — ciel, relief côtier, galets secs/mouillés, herbiers, quai, barque, socle
 * 4) Blit hardware FBO Réfraction -> Écran
 * 5) Surface d'eau (réfraction de Snell, Beer-Lambert, Fresnel, SSS crêtes, écume dentelle psrdnoise)
 *    + parois d'eau translucides du diorama + bouées B1/B2/B3 + corde d'amarrage + plan de coupe
 */
(function (root) {
  'use strict';

  // ── Conversion rapide Float32 -> Float16 (IEEE 754) pour compatibilité linéaire WebGL2 universelle ──
  const _f32 = new Float32Array(1);
  const _u32 = new Uint32Array(_f32.buffer);
  function f32ToF16(val) {
    _f32[0] = val;
    const x = _u32[0];
    const sign = (x >>> 16) & 0x8000;
    let exp = ((x >>> 23) & 0xff) - 127 + 15;
    let mant = x & 0x7fffff;
    if (exp <= 0) {
      if (exp < -10) return sign;
      mant = (mant | 0x800000) >>> (1 - exp);
      return sign | ((mant + 0x1000) >>> 13);
    }
    if (exp >= 31) return sign | 0x7c00;
    return sign | (exp << 10) | ((mant + 0x1000) >>> 13);
  }

  // ── Utilitaires mathématiques Mat4 (column-major) ──
  const Mat4 = {
    identity() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad * 0.5);
      const nf = 1.0 / (near - far);
      const m = new Float32Array(16);
      m[0] = f / aspect;
      m[5] = f;
      m[10] = (far + near) * nf;
      m[11] = -1;
      m[14] = (2 * far * near) * nf;
      return m;
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let zl = Math.hypot(zx, zy, zz) || 1;
      zx /= zl; zy /= zl; zz /= zl;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      let xl = Math.hypot(xx, xy, xz) || 1;
      xx /= xl; xy /= xl; xz /= xl;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;
      const m = new Float32Array(16);
      m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
      m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
      m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
      m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      m[15] = 1;
      return m;
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let i = 0; i < 4; i++) {
        const bi0 = b[i * 4], bi1 = b[i * 4 + 1], bi2 = b[i * 4 + 2], bi3 = b[i * 4 + 3];
        o[i * 4]     = a[0] * bi0 + a[4] * bi1 + a[8]  * bi2 + a[12] * bi3;
        o[i * 4 + 1] = a[1] * bi0 + a[5] * bi1 + a[9]  * bi2 + a[13] * bi3;
        o[i * 4 + 2] = a[2] * bi0 + a[6] * bi1 + a[10] * bi2 + a[14] * bi3;
        o[i * 4 + 3] = a[3] * bi0 + a[7] * bi1 + a[11] * bi2 + a[15] * bi3;
      }
      return o;
    },
    invert(m) {
      const inv = new Float32Array(16);
      inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
      inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
      inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
      inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];
      inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
      inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
      inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
      inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];
      inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
      inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
      inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
      inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];
      inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
      inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
      inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
      inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];
      let det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
      if (Math.abs(det) < 1e-12) return Mat4.identity();
      det = 1.0 / det;
      for (let i = 0; i < 16; i++) inv[i] *= det;
      return inv;
    },
    composeTRS(tx, ty, tz, yaw, pitch, roll, sx, sy, sz) {
      const cy = Math.cos(yaw), syaw = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cr = Math.cos(roll), sr = Math.sin(roll);
      const m = new Float32Array(16);
      m[0] = (cy * cr + syaw * sp * sr) * sx;
      m[1] = (cp * sr) * sx;
      m[2] = (-syaw * cr + cy * sp * sr) * sx;
      m[4] = (-cy * sr + syaw * sp * cr) * sy;
      m[5] = (cp * cr) * sy;
      m[6] = (syaw * sr + cy * sp * cr) * sy;
      m[8] = (syaw * cp) * sz;
      m[9] = (-sp) * sz;
      m[10] = (cy * cp) * sz;
      m[12] = tx; m[13] = ty; m[14] = tz; m[15] = 1;
      return m;
    }
  };

  function compileShader(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      console.error(`Shader error [${label}]:`, log);
      throw new Error(`Erreur shader [${label}]: ${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc, label) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc, label + ' VS'));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, label + ' FS'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Erreur link [${label}]: ${gl.getProgramInfoLog(p)}`);
    }
    return p;
  }

  function createGridMesh(gl, nx, nz) {
    const verts = new Float32Array((nx + 1) * (nz + 1) * 2);
    let ptr = 0;
    for (let j = 0; j <= nz; j++) {
      const v = j / nz;
      for (let i = 0; i <= nx; i++) {
        verts[ptr++] = i / nx;
        verts[ptr++] = v;
      }
    }
    const indices = new Uint32Array(nx * nz * 6);
    ptr = 0;
    const stride = nx + 1;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = b;
        indices[ptr++] = b; indices[ptr++] = c; indices[ptr++] = d;
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  // Boîte unitaire avec normales propres (pour quai, planches, bollards, bouées, barque)
  function createBoxGeometry() {
    const p = [
      // +Y
      -0.5, 0.5, -0.5,  0.5, 0.5, -0.5,  0.5, 0.5,  0.5,  -0.5, 0.5,  0.5,
      // -Y
      -0.5,-0.5,  0.5,  0.5,-0.5,  0.5,  0.5,-0.5, -0.5,  -0.5,-0.5, -0.5,
      // +Z
      -0.5,-0.5,  0.5,  0.5,-0.5,  0.5,  0.5, 0.5,  0.5,  -0.5, 0.5,  0.5,
      // -Z
       0.5,-0.5, -0.5, -0.5,-0.5, -0.5, -0.5, 0.5, -0.5,   0.5, 0.5, -0.5,
      // +X
       0.5,-0.5,  0.5,  0.5,-0.5, -0.5,  0.5, 0.5, -0.5,   0.5, 0.5,  0.5,
      // -X
      -0.5,-0.5, -0.5, -0.5,-0.5,  0.5, -0.5, 0.5,  0.5,  -0.5, 0.5, -0.5
    ];
    const n = [
      0,1,0, 0,1,0, 0,1,0, 0,1,0,
      0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
      0,0,1, 0,0,1, 0,0,1, 0,0,1,
      0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
      1,0,0, 1,0,0, 1,0,0, 1,0,0,
      -1,0,0, -1,0,0, -1,0,0, -1,0,0
    ];
    const idx = [];
    for (let f = 0; f < 6; f++) {
      const o = f * 4;
      idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
    return { pos: new Float32Array(p), norm: new Float32Array(n), idx: new Uint16Array(idx) };
  }

  // Galet organique aplati (sphère basse subdivision)
  function createSphereGeometry(lat = 8, lon = 12) {
    const pos = [], norm = [], idx = [];
    for (let j = 0; j <= lat; j++) {
      const th = (j * Math.PI) / lat;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let i = 0; i <= lon; i++) {
        const ph = (i * 2 * Math.PI) / lon;
        const x = st * Math.cos(ph), y = ct, z = st * Math.sin(ph);
        pos.push(x * 0.5, y * 0.5, z * 0.5);
        norm.push(x, y, z);
      }
    }
    const stride = lon + 1;
    for (let j = 0; j < lat; j++) {
      for (let i = 0; i < lon; i++) {
        const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), idx: new Uint16Array(idx) };
  }

  // Cylindre vertical (bouées, bollards, corde)
  function createCylinderGeometry(seg = 12) {
    const pos = [], norm = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * 0.5, -0.5, sa * 0.5, ca * 0.5, 0.5, sa * 0.5);
      norm.push(ca, 0, sa, ca, 0, sa);
    }
    for (let i = 0; i < seg; i++) {
      const o = i * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    // Capuchon haut
    const topCenter = pos.length / 3;
    pos.push(0, 0.5, 0); norm.push(0, 1, 0);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5);
      norm.push(0, 1, 0);
    }
    for (let i = 0; i < seg; i++) {
      idx.push(topCenter, topCenter + 1 + i + 1, topCenter + 1 + i);
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), idx: new Uint16Array(idx) };
  }

  /* une forme et ses exemplaires : par exemplaire, la matrice (16) puis la couleur et la rugosité (4) */
  const PAR_PIECE = 20;
  function creerSerie(gl, geo) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, geo.pos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, geo.norm, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    const inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (let k = 0; k < 5; k++) {
      gl.enableVertexAttribArray(4 + k);
      gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, PAR_PIECE * 4, k * 16);
      gl.vertexAttribDivisor(4 + k, 1);
    }
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.idx.length, inst, d: new Float32Array(PAR_PIECE * 64), n: 0 };
  }
  function poser(serie, m, couleur, rugosite) {
    const o = PAR_PIECE * serie.n++;
    if (serie.d.length < o + PAR_PIECE) { const d = new Float32Array(serie.d.length * 2); d.set(serie.d); serie.d = d; }
    const d = serie.d;
    for (let i = 0; i < 16; i++) d[o + i] = m[i];
    d[o + 16] = couleur[0]; d[o + 17] = couleur[1]; d[o + 18] = couleur[2]; d[o + 19] = rugosite;
  }
  function envoyer(gl, serie) { gl.bindBuffer(gl.ARRAY_BUFFER, serie.inst); gl.bufferData(gl.ARRAY_BUFFER, serie.d.subarray(0, PAR_PIECE * serie.n), gl.DYNAMIC_DRAW); }
  function dessinerSerie(gl, serie) { gl.bindVertexArray(serie.vao); gl.drawElementsInstanced(gl.TRIANGLES, serie.count, gl.UNSIGNED_SHORT, 0, serie.n); }

  class CoastalRenderer {
    constructor(canvas, solver) {
      this.canvas = canvas;
      this.solver = solver;

      const gl = canvas.getContext('webgl2', {
        antialias: false,                        // bords lissés en une passe (eau-lisse.js)
        depth: false,
        alpha: false,
        powerPreference: 'high-performance'      // la toile n'est lue (photo, vignette) que juste après un dessin : pas de copie à garder à chaque image
      });
      if (!gl) {
        throw new Error('WebGL2 est requis pour le rendu photoréaliste de « L’Eau ».');
      }
      this.gl = gl;

      // Détection extensions float (repli universel RGBA16F toujours filtrable linéairement en WebGL2 !)
      this.hasFloatLinear = !!gl.getExtension('OES_texture_float_linear');
      this.hasColorBufFloat = !!gl.getExtension('EXT_color_buffer_float');
      this.texType = this.hasFloatLinear ? gl.FLOAT : gl.HALF_FLOAT;
      this.texInternal = this.hasFloatLinear ? gl.RGBA32F : gl.RGBA16F;

      // Détection WebGPU (informatif pour le panneau Technique)
      this.hasWebGPU = typeof navigator !== 'undefined' && !!navigator.gpu;

      // Paramètres visuels / caméra (soleil rasant latéral-avant pour caustiques, reflets et crêtes translucides !)
      this.exag = 1.0;          // Exagération verticale (1.0x par défaut = physiquement exact !)
      this.sunAzimuthDeg = -128;// Soleil rasant Méditerranée avant-gauche -> glints & SSS émeraude !
      this.sunElevationDeg = 24;// Lumière dorée pour caustiques dansantes & relief sculptural
      this.showContours = false;
      this.sculptMode = false;
      this.mysteryMode = false;
      this.quality = 'high';    // 'high' | 'eco'
      this.decalageY = 0; this.decalageCible = 0;
      this.echelle = 1;         // définition (écrin / brique qualité) : 1, 0.75, 0.5…
      this.maquette = true;     // fond d'atelier sombre : la côte est un bloc de maquette aux bords nets
      this.clarte = 1.0;        // clarté de l'eau (0 trouble … 1 limpide), curseur de l'interface

      // État orbital caméra
      this.camTarget = [1.8, -0.1, -4.5];
      this.camYaw = 0.28;       // rad (légère vue oblique côté ouest->est)
      this.camPitch = 0.44;     // rad (survol naturel de la côte)
      this.camDist = 40.0;
      this.camPos = [0, 20, 38];
      this.vp = Mat4.identity();
      this.invVP = Mat4.identity();
      this._camAnim = null;

      // Outils interactifs
      this.brushPos = [0, 0, 0]; // x, z, radius (0 = masqué)
      this.showSlice = false;
      this.sliceA = [-14, -14];
      this.sliceB = [-6, 12];

      // Tampons CPU pour upload texture
      const N = solver.N;
      this._fieldBuf = this.hasFloatLinear ? new Float32Array(N * 4) : new Uint16Array(N * 4);
      this._velBuf = this.hasFloatLinear ? new Float32Array(N * 4) : new Uint16Array(N * 4);
      this._matBuf = new Uint8Array(N * 4);
      this._runupBuf = new Uint8Array(solver.nx * 4);

      this._initPrograms();
      this._initGeometry();
      this._initTextures();
      this._initFBOs(512, 512);
      this.rebuildStaticInstances();
      this.resize();
    }

    _initPrograms() {
      const S = root.LEauShaders;
      const gl = this.gl;
      this.progCaustics = createProgram(gl, S.CAUSTICS_VS, S.CAUSTICS_FS, 'Caustics');
      this.progSky      = createProgram(gl, S.SKY_VS, S.SKY_FS, 'Sky');
      this.progTerrain  = createProgram(gl, S.TERRAIN_VS, S.TERRAIN_FS, 'Terrain');
      this.progWater    = createProgram(gl, S.WATER_VS, S.WATER_FS, 'Water');
      this.progWall     = createProgram(gl, S.WALL_VS, S.WALL_FS, 'Wall');
      this.progProp     = createProgram(gl, S.PROP_VS, S.PROP_FS, 'Prop');
      this.progKelp     = createProgram(gl, S.KELP_VS, S.KELP_FS, 'Kelp');
      this.progSlice    = createProgram(gl, S.SLICE_VS, S.SLICE_FS, 'Slice');

      const cacheUniforms = (prog, names) => {
        const u = {};
        for (const n of names) u[n] = gl.getUniformLocation(prog, n);
        return u;
      };
      this.uCaustics = cacheUniforms(this.progCaustics, ['uFieldTex','uWorldSize','uGridTexel','uSunDir','uExag']);
      this.uSky      = cacheUniforms(this.progSky, ['uInvVP','uCameraPos','uSunDir','uHorizonMode','uMaquette']);
      this.uTerrain  = cacheUniforms(this.progTerrain, [
        'uVP','uFieldTex','uMatTex','uCausticTex','uRunupTex','uWorldSize','uGridTexel','uExag',
        'uCameraPos','uSunDir','uTime','uShowContours','uSculptMode','uMysteryMode',
        'uHasRunupA','uHasRunupB','uBrushPos','uSliceA','uSliceB','uShowSlice'
      ]);
      this.uWater = cacheUniforms(this.progWater, [
        'uVP','uFieldTex','uVelTex','uRefractTex','uWorldSize','uGridTexel','uExag',
        'uResolution','uCameraPos','uSunDir','uTime','uSculptMode','uMysteryMode',
        'uBrushPos','uSliceA','uSliceB','uShowSlice','uClarte'
      ]);
      this.uWall = cacheUniforms(this.progWall, ['uVP','uFieldTex','uWorldSize','uKind','uBaseY','uExag']);
      this.uProp = cacheUniforms(this.progProp, [
        'uVP','uUseInstance','uFieldTex','uMatTex','uWorldSize','uCameraPos','uSunDir','uIsPebble'
      ]);
      this.uKelp = cacheUniforms(this.progKelp, ['uVP','uVelTex','uWorldSize','uTime','uExag']);
      this.uSlice = cacheUniforms(this.progSlice, ['uVP','uSliceA','uSliceB']);
    }

    _initGeometry() {
      const gl = this.gl;
      this.meshTerrain = createGridMesh(gl, 160, 120);
      this.meshWater   = createGridMesh(gl, 160, 120);
      this.meshCaust   = createGridMesh(gl, 96, 72);

      // Quad plein écran pour le ciel
      this.vaoSky = gl.createVertexArray();
      gl.bindVertexArray(this.vaoSky);
      const sq = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sq);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // Bande de bord (parois du diorama cutaway)
      const edgeVerts = [];
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        edgeVerts.push(t, 0, t, 1);
      }
      this.vaoWall = gl.createVertexArray();
      gl.bindVertexArray(this.vaoWall);
      const wb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, wb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edgeVerts), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const hw = this.solver.halfW, hd = this.solver.halfD;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-hw, hd, hw, hd, hw, hd, hw, -hd, hw, -hd, -hw, -hd, -hw, -hd, -hw, hd]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.bindVertexArray(null);
      this.wallVertCount = (segs + 1) * 2;

      // Quad plan de coupe
      this.vaoSlice = gl.createVertexArray();
      gl.bindVertexArray(this.vaoSlice);
      const sb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0, 1,0, 0,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // Primitives 3D (quai, bollards, barque, bouées, corde)
      // une série par forme : toutes les pièces d'une même forme se dessinent en un seul appel (148 appels par image avant, 21 maintenant)
      const boite = createBoxGeometry(), cyl = createCylinderGeometry(14), sph = createSphereGeometry(8, 12);
      this.quai = { boite: creerSerie(gl, boite), cyl: creerSerie(gl, cyl), sph: creerSerie(gl, sph) };
      this.lotBouees = { cyl: creerSerie(gl, cyl), sph: creerSerie(gl, sph) };
      this._quaiExag = null;

      // Préparation VAO galets instanciés
      const pebGeo = createSphereGeometry(6, 9);
      this.pebbleVAO = gl.createVertexArray();
      gl.bindVertexArray(this.pebbleVAO);
      const pvb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pvb);
      gl.bufferData(gl.ARRAY_BUFFER, pebGeo.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const pnb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pnb);
      gl.bufferData(gl.ARRAY_BUFFER, pebGeo.norm, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      this.pebbleInstPosBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pebbleInstPosBuf);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(2, 1);
      this.pebbleInstRotBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pebbleInstRotBuf);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(3, 1);
      const pib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, pebGeo.idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.pebbleIdxCount = pebGeo.idx.length;
      this.pebbleCount = 0;

      // Préparation VAO herbier marin (posidonie / laminaires instanciées)
      const bladeVerts = new Float32Array([
        -0.5, 0.0,  0.5, 0.0,  -0.36, 0.5,
         0.5, 0.0,  0.36, 0.5, -0.36, 0.5,
        -0.36, 0.5, 0.36, 0.5,  0.0, 1.0
      ]);
      this.kelpVAO = gl.createVertexArray();
      gl.bindVertexArray(this.kelpVAO);
      const kvb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, kvb);
      gl.bufferData(gl.ARRAY_BUFFER, bladeVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.kelpSiteBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.kelpSiteBuf);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(1, 1);
      this.kelpPhaseBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.kelpPhaseBuf);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      this.kelpCount = 0;
    }

    _makeDataTex(w, h, internalFormat, format, type, linear = true) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);
      return t;
    }

    _initTextures() {
      const { nx, nz } = this.solver;
      this.texField = this._makeDataTex(nx, nz, this.texInternal, this.gl.RGBA, this.texType, true);
      this.texVel   = this._makeDataTex(nx, nz, this.texInternal, this.gl.RGBA, this.texType, true);
      this.texMat   = this._makeDataTex(nx, nz, this.gl.RGBA8, this.gl.RGBA, this.gl.UNSIGNED_BYTE, true);
      this.texRunup = this._makeDataTex(nx, 1, this.gl.RGBA8, this.gl.RGBA, this.gl.UNSIGNED_BYTE, true);
    }

    _initFBOs(w, h) {
      const gl = this.gl;
      // Caustiques 512x512 (très rapide sur tablette Adreno / Mali)
      this.caustSize = 512;
      this.texCaustic = this._makeDataTex(this.caustSize, this.caustSize, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
      this.fboCaustic = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboCaustic);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texCaustic, 0);

      // Réfraction (résolution adaptative)
      this.refractW = Math.max(2, w);
      this.refractH = Math.max(2, h);
      this.texRefract = this._makeDataTex(this.refractW, this.refractH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
      this.rbDepth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.rbDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.refractW, this.refractH);
      this.fboRefract = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboRefract);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texRefract, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rbDepth);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    resize() {
      const rect = this._rect = this.canvas.getBoundingClientRect();   // une seule lecture par image : elle force la mise en page
      let dprCap = (this.quality === 'eco' ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.75));
      if (!window.VoyagesAndroid && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) dprCap = Math.min(dprCap, Math.sqrt(2073600 / Math.max(1, rect.width * rect.height))); // ordinateur : 1920×1080 de rendu au plus
      dprCap *= (this.echelle || 1);
      const w = Math.max(2, Math.floor(rect.width * dprCap));
      const h = Math.max(2, Math.floor(rect.height * dprCap));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      if (this.refractW !== w || this.refractH !== h) {
        const gl = this.gl;
        this.refractW = w;
        this.refractH = h;
        gl.bindTexture(gl.TEXTURE_2D, this.texRefract);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, this.rbDepth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      }
    }

    liberer() {
      try { const x = this.gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } catch (e) { /* rien */ }
    }

    rebuildStaticInstances() {
      const gl = this.gl;
      const pebs = this.solver.pebbleSites || [];
      this.pebbleCount = pebs.length;
      const pPos = new Float32Array(this.pebbleCount * 4);
      const pRot = new Float32Array(this.pebbleCount * 4);
      for (let i = 0; i < this.pebbleCount; i++) {
        const p = pebs[i];
        pPos[i * 4] = p.x;
        pPos[i * 4 + 1] = p.y * this.exag + p.sy * 0.14;
        pPos[i * 4 + 2] = p.z;
        pPos[i * 4 + 3] = 1.0;
        pRot[i * 4] = p.rot;
        pRot[i * 4 + 1] = p.sx;
        pRot[i * 4 + 2] = p.sy;
        pRot[i * 4 + 3] = p.tint;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pebbleInstPosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pPos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pebbleInstRotBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pRot, gl.STATIC_DRAW);

      // 3 brins par touffe de posidonie/laminaire
      const ks = this.solver.kelpClusters || [];
      this.kelpCount = ks.length * 3;
      const kSite = new Float32Array(this.kelpCount * 4);
      const kPhase = new Float32Array(this.kelpCount);
      let idx = 0;
      for (let i = 0; i < ks.length; i++) {
        const c = ks[i];
        for (let b = 0; b < 3; b++) {
          const ang = c.phase + b * 2.1;
          kSite[idx * 4] = c.x + Math.cos(ang) * 0.18;
          kSite[idx * 4 + 1] = c.b - 0.04;
          kSite[idx * 4 + 2] = c.z + Math.sin(ang) * 0.18;
          kSite[idx * 4 + 3] = c.h * (0.8 + b * 0.14);
          kPhase[idx] = c.phase + b * 1.4;
          idx++;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.kelpSiteBuf);
      gl.bufferData(gl.ARRAY_BUFFER, kSite, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.kelpPhaseBuf);
      gl.bufferData(gl.ARRAY_BUFFER, kPhase, gl.STATIC_DRAW);
    }

    uploadSolverFields() {
      const gl = this.gl;
      const s = this.solver;
      const N = s.N;
      const f = this._fieldBuf;
      const v = this._velBuf;
      const m = this._matBuf;
      const { b, h, eta, foam, u, v: vz, breaking, wetness, mat } = s;

      if (this.hasFloatLinear) {
        for (let i = 0; i < N; i++) {
          const o = i * 4;
          f[o] = b[i];
          f[o + 1] = h[i];
          f[o + 2] = eta[i];
          f[o + 3] = foam[i];
          v[o] = u[i];
          v[o + 1] = vz[i];
          v[o + 2] = breaking[i];
          v[o + 3] = wetness[i];
          m[o] = Math.max(0, Math.min(255, Math.round(mat[i] * 127.5)));
          m[o + 1] = Math.max(0, Math.min(255, Math.round(wetness[i] * 255)));
          m[o + 2] = 0;
          m[o + 3] = 255;
        }
      } else {
        for (let i = 0; i < N; i++) {
          const o = i * 4;
          f[o] = f32ToF16(b[i]);
          f[o + 1] = f32ToF16(h[i]);
          f[o + 2] = f32ToF16(eta[i]);
          f[o + 3] = f32ToF16(foam[i]);
          v[o] = f32ToF16(u[i]);
          v[o + 1] = f32ToF16(vz[i]);
          v[o + 2] = f32ToF16(breaking[i]);
          v[o + 3] = f32ToF16(wetness[i]);
          m[o] = Math.max(0, Math.min(255, Math.round(mat[i] * 127.5)));
          m[o + 1] = Math.max(0, Math.min(255, Math.round(wetness[i] * 255)));
          m[o + 2] = 0;
          m[o + 3] = 255;
        }
      }

      gl.bindTexture(gl.TEXTURE_2D, this.texField);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, s.nz, gl.RGBA, this.texType, f);
      gl.bindTexture(gl.TEXTURE_2D, this.texVel);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, s.nz, gl.RGBA, this.texType, v);
      gl.bindTexture(gl.TEXTURE_2D, this.texMat);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, s.nz, gl.RGBA, gl.UNSIGNED_BYTE, m);

      // Marques run-up A & B sur le sable
      const ru = this._runupBuf;
      for (let i = 0; i < s.nx; i++) {
        const za = Math.max(0, Math.min(1, s.maxRunupA[i] / s.depth + 0.5));
        const zb = Math.max(0, Math.min(1, s.maxRunupB[i] / s.depth + 0.5));
        ru[i * 4] = Math.round(za * 255);
        ru[i * 4 + 1] = Math.round(zb * 255);
        ru[i * 4 + 2] = 0;
        ru[i * 4 + 3] = 255;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.texRunup);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, 1, gl.RGBA, gl.UNSIGNED_BYTE, ru);
    }

    getSunDir() {
      const az = (this.sunAzimuthDeg * Math.PI) / 180;
      const el = (this.sunElevationDeg * Math.PI) / 180;
      return [
        Math.cos(el) * Math.sin(az),
        Math.sin(el),
        Math.cos(el) * Math.cos(az)
      ];
    }

    setCameraPreset(name) {
      const presets = {
        libre: { target: [1.8, -0.1, -4.5], yaw: 0.28, pitch: 0.44, dist: 40.0 },
        dessus: { target: [0.0, 0.0, -1.5], yaw: 0.0, pitch: 1.48, dist: 58.0 },
        ras: { target: [-11.5, 0.25, -7.5], yaw: 0.72, pitch: 0.20, dist: 17.5 },
        cap: { target: [7.5, 0.3, -2.5], yaw: -0.58, pitch: 0.38, dist: 23.0 },
        quai: { target: [19.2, 0.25, -6.2], yaw: -0.68, pitch: 0.34, dist: 14.5 }
      };
      const p = presets[name];
      if (!p) return;
      this._camAnim = {
        from: { target: [...this.camTarget], yaw: this.camYaw, pitch: this.camPitch, dist: this.camDist },
        to: p,
        t: 0
      };
    }

    updateCamera(dt) {
      if (this._camAnim) {
        this._camAnim.t = Math.min(1, this._camAnim.t + dt * 2.2);
        const k = 1 - Math.pow(1 - this._camAnim.t, 3);
        const f = this._camAnim.from, to = this._camAnim.to;
        for (let i = 0; i < 3; i++) this.camTarget[i] = f.target[i] + (to.target[i] - f.target[i]) * k;
        this.camYaw = f.yaw + (to.yaw - f.yaw) * k;
        this.camPitch = f.pitch + (to.pitch - f.pitch) * k;
        this.camDist = f.dist + (to.dist - f.dist) * k;
        if (this._camAnim.t >= 1) this._camAnim = null;
      }

      const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
      const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
      this.camPos = [
        this.camTarget[0] + this.camDist * cp * sy,
        Math.max(0.65, this.camTarget[1] + this.camDist * sp),
        this.camTarget[2] + this.camDist * cp * cy
      ];

      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const proj = Mat4.perspective((44 * Math.PI) / 180, aspect, 0.25, 280.0);
      // Décalage vertical de l'image (un tiroir ouvert en bas : la maquette remonte pour rester visible)
      this.decalageY += ((this.decalageCible || 0) - this.decalageY) * Math.min(1, dt * 6);
      proj[9] = -this.decalageY;
      const view = Mat4.lookAt(this.camPos, this.camTarget, [0, 1, 0]);
      this.vp = Mat4.mul(proj, view);
      this.invVP = Mat4.invert(this.vp);
    }

    // Lancer de rayon écran -> intersection avec le plan d'eau y = 0 (pour sculpture / toucher / bouées / coupe)
    screenToWorldWater(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
      const pNear = this._unproject(nx, ny, -1);
      const pFar  = this._unproject(nx, ny, 1);
      const dir = [pFar[0] - pNear[0], pFar[1] - pNear[1], pFar[2] - pNear[2]];
      if (Math.abs(dir[1]) < 1e-4) return null;
      const t = -pNear[1] / dir[1];
      if (t <= 0) return null;
      const wx = pNear[0] + dir[0] * t;
      const wz = pNear[2] + dir[2] * t;
      if (Math.abs(wx) > this.solver.halfW || Math.abs(wz) > this.solver.halfD) return null;
      return { x: wx, z: wz };
    }

    worldToScreen(wx, wy, wz) {
      const m = this.vp;
      const cx = m[0]*wx + m[4]*wy + m[8]*wz + m[12];
      const cy = m[1]*wx + m[5]*wy + m[9]*wz + m[13];
      const cw = m[3]*wx + m[7]*wy + m[11]*wz + m[15];
      if (cw <= 0.01) return null;
      const rect = this._rect || (this._rect = this.canvas.getBoundingClientRect());
      return {
        x: rect.left + (cx / cw * 0.5 + 0.5) * rect.width,
        y: rect.top + (-cy / cw * 0.5 + 0.5) * rect.height
      };
    }

    _unproject(nx, ny, nz) {
      const m = this.invVP;
      const x = m[0]*nx + m[4]*ny + m[8]*nz + m[12];
      const y = m[1]*nx + m[5]*ny + m[9]*nz + m[13];
      const z = m[2]*nx + m[6]*ny + m[10]*nz + m[14];
      const w = m[3]*nx + m[7]*ny + m[11]*nz + m[15];
      return [x / w, y / w, z / w];
    }

    /* quai, barque et amarre : posés une fois par image, dessinés deux fois (réfraction, puis scène) ; le quai, immobile, n'est refait que si le relief change */
    _poserQuai() {
      const s = this.solver, ex = this.exag, Q = this.quai;
      const quayY = 1.06 * ex;
      if (this._quaiExag !== ex) {
        this._quaiExag = ex;
        Q.boite.n = Q.cyl.n = Q.sph.n = 0;
        // ── Petit quai en pierre & platelage bois dans la baie abritée ──
        // Enveloppe maçonnerie légèrement élargie pour masquer proprement la transition terrain/eau
        poser(Q.boite, Mat4.composeTRS(21.2, -0.45, -11.9, 0, 0, 0, 4.9, 1.55, 10.2), [0.10, 0.12, 0.11], 0.35);
        poser(Q.boite, Mat4.composeTRS(19.7, -0.45, -8.6, 0, 0, 0, 7.9, 1.55, 3.65), [0.11, 0.13, 0.12], 0.35);
        poser(Q.boite, Mat4.composeTRS(21.2, quayY * 0.62, -11.9, 0, 0, 0, 4.86, quayY * 0.88, 10.16), [0.25, 0.24, 0.21], 0.86);
        poser(Q.boite, Mat4.composeTRS(19.7, quayY * 0.62, -8.6, 0, 0, 0, 7.86, quayY * 0.88, 3.61), [0.26, 0.25, 0.22], 0.86);
        // Fond de joint, à fleur sous les planches : leurs chants (moins d’un point de haut) cassaient en tirets sans échantillons multiples
        poser(Q.boite, Mat4.composeTRS(21.2, quayY + 0.112, -13.66, 0, 0, 0, 5.08, 0.05, 6.72), [0.37, 0.22, 0.12], 0.85);
        poser(Q.boite, Mat4.composeTRS(19.7, quayY + 0.112, -8.67, 0, 0, 0, 8.08, 0.05, 3.26), [0.37, 0.22, 0.12], 0.85);
        // Platelage en planches de chêne vieilli individuelles
        for (let pz = -16.8; pz <= -6.9; pz += 0.56) {
          const shade = 0.90 + 0.16 * Math.sin(pz * 3.7);
          const w = pz < -10.3 ? 5.12 : 8.12;
          const cx = pz < -10.3 ? 21.2 : 19.7;
          poser(Q.boite, Mat4.composeTRS(cx, quayY + 0.08, pz, 0, 0, 0, w, 0.12, 0.46), [0.24 * shade, 0.16 * shade, 0.10 * shade], 0.80);
        }
        // Échelle d'embarquement métallique plongeant dans l'eau
        for (const lx of [17.7, 18.25]) {
          poser(Q.cyl, Mat4.composeTRS(lx, quayY * 0.45, -6.72, 0, 0, 0, 0.05, quayY + 0.95, 0.05), [0.16, 0.18, 0.20], 0.35);
        }
        for (const ly of [-0.1, 0.24, 0.58, 0.92]) {
          poser(Q.boite, Mat4.composeTRS(17.975, ly * ex, -6.72, 0, 0, 0, 0.56, 0.04, 0.05), [0.18, 0.20, 0.22], 0.38);
        }
        // Bollards d'amarrage en fonte
        const bollards = [[16.5, -7.2], [19.6, -7.2], [22.9, -7.2], [19.9, -13.5]];
        for (const [bx, bz] of bollards) {
          poser(Q.cyl, Mat4.composeTRS(bx, quayY + 0.32, bz, 0, 0, 0, 0.24, 0.42, 0.24), [0.06, 0.07, 0.08], 0.40);
          poser(Q.cyl, Mat4.composeTRS(bx, quayY + 0.52, bz, 0, 0, 0, 0.34, 0.09, 0.34), [0.05, 0.06, 0.07], 0.38);
        }
        // Petit lampadaire de port discret à l'extrémité du quai
        poser(Q.cyl, Mat4.composeTRS(16.9, quayY + 1.35, -9.2, 0, 0, 0, 0.09, 2.5, 0.09), [0.07, 0.09, 0.11], 0.42);
        poser(Q.sph, Mat4.composeTRS(16.9, quayY + 2.65, -9.2, 0, 0, 0, 0.28, 0.30, 0.28), [0.95, 0.85, 0.55], 0.18);
        this._fixes = [Q.boite.n, Q.cyl.n];
      }
      Q.boite.n = this._fixes[0]; Q.cyl.n = this._fixes[1];

      // ── Petite barque en bois méditerranéenne (pointu amarré au quai !) ──
      const bs = s.boatState;
      const boatY = bs.y * ex + 0.12;
      const mBoat = Mat4.composeTRS(bs.x, boatY, bs.z, bs.yaw, bs.pitch, bs.roll, 1, 1, 1);
      // Carène rouge brique + coque crème + liston bleu marine + cockpit sombre creusé
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, -0.02, 0, 0, 0, 0, 1.18, 0.22, 2.45)), [0.36, 0.08, 0.06], 0.32);
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.15, 0, 0, 0, 0, 1.36, 0.30, 2.75)), [0.58, 0.54, 0.47], 0.46);
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.31, 0, 0, 0, 0, 1.44, 0.09, 2.86)), [0.05, 0.14, 0.26], 0.42);
      // Intérieur sombre + proue & poupe effilées
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.33, 0, 0, 0, 0, 1.12, 0.06, 2.25)), [0.10, 0.08, 0.06], 0.88);
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.16, -1.42, Math.PI * 0.25, 0, 0, 0.94, 0.36, 0.94)), [0.58, 0.54, 0.47], 0.46);
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.16,  1.42, Math.PI * 0.25, 0, 0, 0.94, 0.34, 0.94)), [0.58, 0.54, 0.47], 0.46);
      // Bancs intérieurs bois + aviron posé en biais
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.37, -0.35, 0, 0, 0, 1.24, 0.06, 0.34)), [0.28, 0.17, 0.09], 0.72);
      poser(Q.boite, Mat4.mul(mBoat, Mat4.composeTRS(0, 0.37,  0.55, 0, 0, 0, 1.24, 0.06, 0.34)), [0.28, 0.17, 0.09], 0.72);
      poser(Q.cyl, Mat4.mul(mBoat, Mat4.composeTRS(0.28, 0.41, 0.15, 0.14, Math.PI * 0.5, 0, 0.045, 2.1, 0.045)), [0.42, 0.28, 0.14], 0.65);

      // ── Corde d'amarrage reliant le bollard à la proue (se tend visiblement AVANT la crête !) ──
      const bowX = bs.x - Math.sin(bs.yaw) * 1.48;
      const bowZ = bs.z - Math.cos(bs.yaw) * 1.48;
      const ax = bs.anchorX, ay = quayY + 0.38, az = bs.anchorZ;
      const bx = bowX, by = boatY + 0.30, bz = bowZ;
      const sag = (1.0 - bs.ropeTension) * 0.72;
      const segs = 10;
      const ropeCol = bs.ropeTension > 0.6 ? [0.68, 0.20, 0.08] : [0.36, 0.29, 0.19];
      for (let k = 0; k < segs; k++) {
        const t0 = k / segs, t1 = (k + 1) / segs;
        const p0x = ax + (bx - ax) * t0, p0z = az + (bz - az) * t0;
        const p0y = ay + (by - ay) * t0 - Math.sin(t0 * Math.PI) * sag;
        const p1x = ax + (bx - ax) * t1, p1z = az + (bz - az) * t1;
        const p1y = ay + (by - ay) * t1 - Math.sin(t1 * Math.PI) * sag;
        const mx = (p0x + p1x) * 0.5, my = (p0y + p1y) * 0.5, mz = (p0z + p1z) * 0.5;
        const len = Math.hypot(p1x - p0x, p1y - p0y, p1z - p0z);
        const yaw = Math.atan2(p1x - p0x, p1z - p0z);
        const pitch = Math.atan2(Math.hypot(p1x - p0x, p1z - p0z), p1y - p0y);
        poser(Q.cyl, Mat4.composeTRS(mx, my, mz, yaw, pitch, 0, 0.045, Math.max(0.05, len * 1.08), 0.045), ropeCol, 0.85);
      }
      envoyer(this.gl, Q.boite); envoyer(this.gl, Q.cyl); envoyer(this.gl, Q.sph);
    }

    _prepProp(sunDir) {
      const gl = this.gl, s = this.solver;
      gl.useProgram(this.progProp);
      gl.uniformMatrix4fv(this.uProp.uVP, false, this.vp);
      gl.uniform3fv(this.uProp.uCameraPos, this.camPos);
      gl.uniform3fv(this.uProp.uSunDir, sunDir);
      gl.uniform2f(this.uProp.uWorldSize, s.width, s.depth);
    }

    _renderQuayAndProps(sunDir) {
      const gl = this.gl, Q = this.quai;
      this._prepProp(sunDir);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texField); gl.uniform1i(this.uProp.uFieldTex, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texMat); gl.uniform1i(this.uProp.uMatTex, 1);

      // Galets instanciés (secs -> mats clairs / mouillés -> sombres brillants !)
      if (this.pebbleCount > 0 && !this.mysteryMode) {
        gl.uniform1f(this.uProp.uIsPebble, 1); gl.uniform1f(this.uProp.uUseInstance, 1);
        gl.bindVertexArray(this.pebbleVAO);
        gl.drawElementsInstanced(gl.TRIANGLES, this.pebbleIdxCount, gl.UNSIGNED_SHORT, 0, this.pebbleCount);
      }
      gl.uniform1f(this.uProp.uIsPebble, 0); gl.uniform1f(this.uProp.uUseInstance, 0);
      dessinerSerie(gl, Q.boite); dessinerSerie(gl, Q.cyl); dessinerSerie(gl, Q.sph);
    }

    _renderBuoys(sunDir) {
      if (this.mysteryMode) return;
      const gl = this.gl;
      const s = this.solver;
      const ex = this.exag;
      const Q = this.lotBouees;
      Q.cyl.n = Q.sph.n = 0;

      const hexToRgb = (hex) => {
        const v = parseInt(hex.slice(1), 16);
        return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
      };

      for (const b of s.buoys) {
        const st = s.sampleState(b.x, b.z);
        const stE = s.sampleState(b.x + 0.5, b.z);
        const stW = s.sampleState(b.x - 0.5, b.z);
        const stS = s.sampleState(b.x, b.z + 0.5);
        const stN = s.sampleState(b.x, b.z - 0.5);
        const y = Math.max(st.b, st.eta) * ex;
        const pitch = Math.atan2((stS.eta - stN.eta) * ex, 1.0) * 0.65;
        const roll = Math.atan2((stW.eta - stE.eta) * ex, 1.0) * 0.65;
        const mB = Mat4.composeTRS(b.x, y, b.z, 0, pitch, roll, 1, 1, 1);
        const col = hexToRgb(b.color);
        // Flotteur conique/sphérique blanc + bande colorée + fin mât capteur
        poser(Q.sph, Mat4.mul(mB, Mat4.composeTRS(0, 0.08, 0, 0, 0, 0, 0.72, 0.44, 0.72)), [0.95, 0.96, 0.97], 0.3);
        poser(Q.cyl, Mat4.mul(mB, Mat4.composeTRS(0, 0.24, 0, 0, 0, 0, 0.64, 0.22, 0.64)), col, 0.28);
        poser(Q.cyl, Mat4.mul(mB, Mat4.composeTRS(0, 0.92, 0, 0, 0, 0, 0.07, 1.35, 0.07)), [0.92, 0.94, 0.95], 0.35);
        poser(Q.sph, Mat4.mul(mB, Mat4.composeTRS(0, 1.62, 0, 0, 0, 0, 0.24, 0.24, 0.24)), col, 0.22);
      }
      envoyer(gl, Q.cyl); envoyer(gl, Q.sph);
      this._prepProp(sunDir);
      gl.uniform1f(this.uProp.uIsPebble, 0); gl.uniform1f(this.uProp.uUseInstance, 0);
      dessinerSerie(gl, Q.sph); dessinerSerie(gl, Q.cyl);
    }

    _renderWalls(kind) {
      const gl = this.gl;
      gl.useProgram(this.progWall);
      gl.uniformMatrix4fv(this.uWall.uVP, false, this.vp);
      gl.uniform2f(this.uWall.uWorldSize, this.solver.width, this.solver.depth);
      gl.uniform1f(this.uWall.uKind, kind);
      gl.uniform1f(this.uWall.uBaseY, -4.4);
      gl.uniform1f(this.uWall.uExag, this.exag);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texField); gl.uniform1i(this.uWall.uFieldTex, 0);

      gl.bindVertexArray(this.vaoWall);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.wallVertCount, 4);
    }

    render(dt) {
      const gl = this.gl;
      const s = this.solver;
      this.resize();
      this.updateCamera(dt);
      this.uploadSolverFields();
      this._poserQuai();

      const sunDir = this.getSunDir();
      const horizonMode = 1.0 - Math.min(1.0, Math.max(0.0, (this.camPitch - 0.14) / 0.55));

      // ── 1) Pass Caustiques réfractées (Evan Wallace, MIT) ──
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboCaustic);
      gl.viewport(0, 0, this.caustSize, this.caustSize);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.progCaustics);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texField); gl.uniform1i(this.uCaustics.uFieldTex, 0);
      gl.uniform2f(this.uCaustics.uWorldSize, s.width, s.depth);
      gl.uniform2f(this.uCaustics.uGridTexel, 1 / s.nx, 1 / s.nz);
      gl.uniform3fv(this.uCaustics.uSunDir, sunDir);
      gl.uniform1f(this.uCaustics.uExag, this.exag);
      gl.bindVertexArray(this.meshCaust.vao);
      gl.drawElements(gl.TRIANGLES, this.meshCaust.count, gl.UNSIGNED_INT, 0);
      gl.disable(gl.BLEND);

      const drawOpaqueScene = () => {
        gl.clearColor(0.6, 0.72, 0.82, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        // Ciel de fond
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(this.progSky);
        gl.uniformMatrix4fv(this.uSky.uInvVP, false, this.invVP);
        gl.uniform3fv(this.uSky.uCameraPos, this.camPos);
        gl.uniform3fv(this.uSky.uSunDir, sunDir);
        gl.uniform1f(this.uSky.uHorizonMode, horizonMode);
        gl.uniform1f(this.uSky.uMaquette, this.maquette ? 1.0 : 0.0);
        gl.bindVertexArray(this.vaoSky);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);

        // Terrain & fond marin
        gl.useProgram(this.progTerrain);
        gl.uniformMatrix4fv(this.uTerrain.uVP, false, this.vp);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texField); gl.uniform1i(this.uTerrain.uFieldTex, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texMat); gl.uniform1i(this.uTerrain.uMatTex, 1);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texCaustic); gl.uniform1i(this.uTerrain.uCausticTex, 2);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.texRunup); gl.uniform1i(this.uTerrain.uRunupTex, 3);
        gl.uniform2f(this.uTerrain.uWorldSize, s.width, s.depth);
        gl.uniform2f(this.uTerrain.uGridTexel, 1 / s.nx, 1 / s.nz);
        gl.uniform1f(this.uTerrain.uExag, this.exag);
        gl.uniform3fv(this.uTerrain.uCameraPos, this.camPos);
        gl.uniform3fv(this.uTerrain.uSunDir, sunDir);
        gl.uniform1f(this.uTerrain.uTime, s.time);
        gl.uniform1f(this.uTerrain.uShowContours, this.showContours ? 1.0 : 0.0);
        gl.uniform1f(this.uTerrain.uSculptMode, this.sculptMode ? 1.0 : 0.0);
        gl.uniform1f(this.uTerrain.uMysteryMode, this.mysteryMode ? 1.0 : 0.0);
        gl.uniform1f(this.uTerrain.uHasRunupA, s.hasRunupA && !this.mysteryMode ? 1.0 : 0.0);
        gl.uniform1f(this.uTerrain.uHasRunupB, s.hasRunupB && !this.mysteryMode ? 1.0 : 0.0);
        gl.uniform3fv(this.uTerrain.uBrushPos, this.brushPos);
        gl.uniform2fv(this.uTerrain.uSliceA, this.sliceA);
        gl.uniform2fv(this.uTerrain.uSliceB, this.sliceB);
        gl.uniform1f(this.uTerrain.uShowSlice, this.showSlice ? 1.0 : 0.0);
        gl.bindVertexArray(this.meshTerrain.vao);
        gl.drawElements(gl.TRIANGLES, this.meshTerrain.count, gl.UNSIGNED_INT, 0);

        // Socle géologique des bords de la maquette
        this._renderWalls(0.0);

        // Herbier marin immergé (posidonie / laminaires inclinées par le vrai courant u,v !)
        if (this.kelpCount > 0 && !this.mysteryMode) {
          gl.useProgram(this.progKelp);
          gl.uniformMatrix4fv(this.uKelp.uVP, false, this.vp);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texVel); gl.uniform1i(this.uKelp.uVelTex, 0);
          gl.uniform2f(this.uKelp.uWorldSize, s.width, s.depth);
          gl.uniform1f(this.uKelp.uTime, s.time);
          gl.uniform1f(this.uKelp.uExag, this.exag);
          gl.bindVertexArray(this.kelpVAO);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, this.kelpCount);
        }

        // Quai, bollards, lampadaire, galets secs/mouillés, barque & amarre
        this._renderQuayAndProps(sunDir);
      };

      // ── 2) Pass Réfraction hors-écran (échantillonné par Snell sous la surface) ──
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboRefract);
      gl.viewport(0, 0, this.refractW, this.refractH);
      drawOpaqueScene();

      // ── 3) Scène principale (ciel + terrain + quai + galets), dans la cible à lisser ──
      if (!this.lisse) this.lisse = root.EAU_LISSE.creer(gl);
      this.lisse.debut(this.canvas.width, this.canvas.height);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      drawOpaqueScene();

      // ── 4) Surface d'eau photoréaliste ──
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.progWater);
      gl.uniformMatrix4fv(this.uWater.uVP, false, this.vp);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texField); gl.uniform1i(this.uWater.uFieldTex, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texVel); gl.uniform1i(this.uWater.uVelTex, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texRefract); gl.uniform1i(this.uWater.uRefractTex, 2);
      gl.uniform2f(this.uWater.uWorldSize, s.width, s.depth);
      gl.uniform2f(this.uWater.uGridTexel, 1 / s.nx, 1 / s.nz);
      gl.uniform1f(this.uWater.uExag, this.exag);
      gl.uniform2f(this.uWater.uResolution, this.canvas.width, this.canvas.height);
      gl.uniform3fv(this.uWater.uCameraPos, this.camPos);
      gl.uniform3fv(this.uWater.uSunDir, sunDir);
      gl.uniform1f(this.uWater.uTime, s.time);
      gl.uniform1f(this.uWater.uClarte, this.clarte);
      gl.uniform1f(this.uWater.uSculptMode, this.sculptMode ? 1.0 : 0.0);
      gl.uniform1f(this.uWater.uMysteryMode, this.mysteryMode ? 1.0 : 0.0);
      gl.uniform3fv(this.uWater.uBrushPos, this.brushPos);
      gl.uniform2fv(this.uWater.uSliceA, this.sliceA);
      gl.uniform2fv(this.uWater.uSliceB, this.sliceB);
      gl.uniform1f(this.uWater.uShowSlice, this.showSlice ? 1.0 : 0.0);
      gl.bindVertexArray(this.meshWater.vao);
      gl.drawElements(gl.TRIANGLES, this.meshWater.count, gl.UNSIGNED_INT, 0);

      // Parois d'eau translucides du diorama cutaway
      this._renderWalls(1.0);

      // Plan de coupe verticale flottant
      if (this.showSlice) {
        gl.useProgram(this.progSlice);
        gl.uniformMatrix4fv(this.uSlice.uVP, false, this.vp);
        gl.uniform2fv(this.uSlice.uSliceA, this.sliceA);
        gl.uniform2fv(this.uSlice.uSliceB, this.sliceB);
        gl.bindVertexArray(this.vaoSlice);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);

      // ── 5) Bouées de mesure B1 / B2 / B3 au-dessus de la surface ──
      this._renderBuoys(sunDir);

      this.lisse.fin();   // à l'écran, bords adoucis
    }
  }

  root.CoastalRenderer = CoastalRenderer;
})(typeof globalThis !== 'undefined' ? globalThis : window);
