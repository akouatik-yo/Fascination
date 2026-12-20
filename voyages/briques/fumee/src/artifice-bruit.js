/* Extrait tel quel de artifice-moteur.js : la texture de bruit périodique (r = fbm, g/b = pente, a = second fbm) des bouffées de fumée. */
window.ARTIFICE_BRUIT = function (gl) {
    function bruit(N) {
      const grad = (ix, iy, per) => { const h = Math.sin(((ix % per + per) % per) * 127.1 + ((iy % per + per) % per) * 311.7) * 43758.5453; const a = (h - Math.floor(h)) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
      const perlin = (x, y, per, sd) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        const d = (gx, gy) => { const g = grad(ix + gx + sd * 17, iy + gy + sd * 31, per); return g[0] * (fx - gx) + g[1] * (fy - gy); };
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        return (d(0, 0) * (1 - u) + d(1, 0) * u) * (1 - v) + (d(0, 1) * (1 - u) + d(1, 1) * u) * v;
      };
      const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0, s2 = 0, a = 0.5;
        for (let o = 0; o < 5; o++) { const per = 4 << o, k = per / N; s += a * perlin(i * k, j * k, per, 0); s2 += a * perlin(i * k, j * k, per, 5 + o); a *= 0.5; }
        f1[j * N + i] = s; f2[j * N + i] = s2;
      }
      const d = new Uint8Array(N * N * 4);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, v = f1[k];
        const dx = f1[j * N + ((i + 1) % N)] - f1[j * N + ((i - 1 + N) % N)], dy = f1[((j + 1) % N) * N + i] - f1[((j - 1 + N) % N) * N + i];
        d[k * 4] = Math.max(0, Math.min(255, (v * 0.9 + 0.5) * 255)); d[k * 4 + 1] = Math.max(0, Math.min(255, (dx * 6 + 0.5) * 255));
        d[k * 4 + 2] = Math.max(0, Math.min(255, (dy * 6 + 0.5) * 255)); d[k * 4 + 3] = Math.max(0, Math.min(255, (f2[k] * 0.9 + 0.5) * 255));
      }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    }
  return bruit;
};
