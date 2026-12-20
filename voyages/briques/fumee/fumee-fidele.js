/* Voyages · fumée — version FIDÈLE : la fumée d'Artifice elle-même. Nuanceurs VS_FUM / FS_FUM (src/artifice-glsl.js, copie exacte), texture de bruit périodique
   (src/artifice-bruit.js, extraite sans changement d'artifice-moteur.js), dynamique des bouffées (rayon qui croît, ralentissement exponentiel, poussée des bouffées chaudes, vent)
   et éclairage sur le processeur par les lumières (atténuation, diffusion de Henyey-Greenstein, compression douce, fumigènes teintés) repris d'artifice-sim.js.
   Charger : src/artifice-glsl.js, src/artifice-bruit.js, puis fumee-fidele.js.
   Monde en mètres, caméra à (0, camH, 0) regardant +z ; écran : sx = cx + f·x/z, sy = y0 − f·(y − camH)/z.
   const F = FUMEE_F.creer(canvas, { f: 900, cx: W / 2, y0: H * .8, camH: 1.6, max: 1500 });     // null sans WebGL 2 ; canvas transparent (alpha prémultiplié)
   F.bouffee(x, y, z, r, vie, alpha, vx, vy, vz, chaud, teinte [r, g, b] | null, lueur)    (même signature que sim.fumee d'Artifice : r en m, vie en s)
   F.lumieres([{ x, y, z, r, g, b, I, ray }])   F.ambiance([r, g, b])   F.vent(wx, wz)   F.maj(dt)   F.dessiner(t)   F.n   F.vider()   F.vue({ f, cx, y0, camH })  */
(function (g) {
  'use strict';
  function creer(canvas, o) {
    o = o || {}; const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null; const G = g.ARTIFICE_GLSL, rnd = Math.random, ra = (a, b) => a + (b - a) * rnd();
    const prog = (vs, fs) => { const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, inf.name); } return { p, u }; };
    const MF = o.max || 1500, buf = new Float32Array(MF * 10), P = prog(G.VS_FUM, G.FS_FUM), texBruit = g.ARTIFICE_BRUIT(gl)(256);
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 16); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 40, 32); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null);
    const vis = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, vis); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);   // décor sans masque : tout est visible
    const P_ = []; let lums = [], amb = [0.04, 0.045, 0.06], wx = 0, wz = 0, vue = { f: o.f || 900, cx: o.cx || 195, y0: o.y0 || 600, camH: o.camH == null ? 1.6 : o.camH }, temps = 0; const zDevant = o.zDevant == null ? 0 : o.zDevant;
    const F = {
      canvas, get n() { return P_.length; }, vider() { P_.length = 0; }, lumieres(l) { lums = l; }, ambiance(a) { amb = a; }, vent(x, z) { wx = x; wz = z; }, vue(v) { Object.assign(vue, v); },
      bouffee(x, y, z, r, vie, alpha, vx, vy, vz, chaud, teinte, lueur) {
        if (P_.length >= MF) { let k = 0, best = -1; for (let j = 0; j < 24; j++) { const q = (rnd() * P_.length) | 0, a = P_[q].a / P_[q].v; if (a > best) { best = a; k = q; } } P_.splice(k, 1); }
        P_.push({ x, y, z, vx: vx || 0, vy: vy != null ? vy : 0.6, vz: vz || 0, r, g: r * ra(0.18, 0.32) + 0.4, a: 0, v: vie, al: alpha, s: rnd() * 64, w: y < 30 ? (chaud || 0) : 0, c: teinte || [1, 1, 1], e: lueur || 0 });
      },
      maj(dt) { temps += dt; for (let i = P_.length - 1; i >= 0; i--) { const p = P_[i], a = p.a + dt; if (a >= p.v) { P_.splice(i, 1); continue; } p.a = a; const d = Math.exp(-0.9 * dt); p.vx *= d; p.vy = p.vy * d + (0.05 + p.w * 1.7 * Math.exp(-a / 2.6)) * dt; p.vz *= d; const wk = 0.55 + p.y * 0.0035; p.x += (p.vx + wx * wk) * dt; p.y += p.vy * dt; p.z += (p.vz + wz * wk) * dt; p.r += p.g * dt * (1 / (1 + a * 0.08)); } },
      dessiner(t) {
        const d = Math.min(g.devicePixelRatio || 1, 2), W = Math.max(1, Math.round((canvas.clientWidth || canvas.width) * d)), H = Math.max(1, Math.round((canvas.clientHeight || canvas.height) * d)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        const f = vue.f * d, cx = vue.cx * d, y0 = vue.y0 * d, cH = vue.camH; let m = 0; const ob = buf;
        for (let i = 0; i < P_.length; i++) {
          const p = P_[i], z = p.z; if (z < 8) continue; const iz = 1 / z, sx = cx + f * p.x * iz, sy = y0 - f * (p.y - cH) * iz, rp = p.r * f * iz; if (sx < -rp || sx > W + rp || sy < -rp || sy > H + rp) continue;
          const u = p.a / p.v, a = p.al * Math.min(1, u / 0.06) * Math.pow(1 - u, 1.6) * Math.min(1, 6 / (1 + p.r * 0.06)); if (a < 0.003) continue;
          let lr = amb[0], lg = amb[1], lb = amb[2], dx = 0, dy = 0;
          for (let k = 0; k < lums.length; k++) { const L = lums[k], ddx = L.x - p.x, ddy = L.y - p.y, ddz = L.z - z, d2 = ddx * ddx + ddy * ddy + ddz * ddz, att = L.I * Math.min(1, (L.y < 14 ? 30 : 900) / (d2 + 0.3 * L.ray * L.ray + 2)), dd = Math.sqrt(d2) + 1e-3, cosT = -ddz / dd, gg = 0.55, ph = (1 - gg * gg) / Math.pow(1 + gg * gg - 2 * gg * cosT, 1.5), e = att * (0.35 + 0.65 * ph); lr += L.r * e; lg += L.g * e; lb += L.b * e; dx += ddx / dd * att; dy += ddy / dd * att; }
          const dl = Math.hypot(dx, dy) || 1, Ls = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb, kk = 0.55 / (1 + Ls * 2.2); lr *= kk; lg *= kk; lb *= kk;
          if (p.c[0] !== 1 || p.c[1] !== 1 || p.c[2] !== 1 || p.e > 0) { const e = p.e * 0.05; lr = lr * p.c[0] * 1.6 + p.c[0] * e; lg = lg * p.c[1] * 1.6 + p.c[1] * e; lb = lb * p.c[2] * 1.6 + p.c[2] * e; }
          const q = m * 10; m++; ob[q] = sx; ob[q + 1] = sy; ob[q + 2] = z < zDevant ? -rp : rp; ob[q + 3] = a; ob[q + 4] = lr; ob[q + 5] = lg; ob[q + 6] = lb; ob[q + 7] = p.s + p.a * 0.02; ob[q + 8] = dx / dl; ob[q + 9] = -dy / dl;
        }
        gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!m) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ob, 0, m * 10); gl.useProgram(P.p); gl.uniform2f(P.u.uRes, W, H); gl.uniform2f(P.u.uEch, 1, 1); gl.uniform1f(P.u.uT, t == null ? temps : t);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texBruit); gl.uniform1i(P.u.uBruit, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vis); gl.uniform1i(P.u.uVis, 1);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, m); gl.bindVertexArray(null);
      }
    };
    return F;
  }
  g.FUMEE_F = { creer };
})(typeof window !== 'undefined' ? window : globalThis);
