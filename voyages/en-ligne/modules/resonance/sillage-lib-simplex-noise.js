/* simplex-noise 4.0.3 (Jonas Wagner, licence MIT — voir LICENCE-simplex-noise-MIT.txt) : extrait de createNoise2D,
   extrait du paquet reçu. Expose window.SimplexNoise = { createNoise2D }. */
(function () {
  "use strict";
  const v1 = Math.sqrt(3);
  const OA = (v1 - 1) * 0.5;
  const fo = (3 - v1) / 6;
  const qm = (i) => Math.floor(i) | 0;
  const Hm = new Float64Array([1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 1, 0, -1, 0, 0, 1, 0, -1, 0, 1, 0, -1]);
  function createNoise2D(i = Math.random) {
    const f = construireTablePermutation(i);
    const l = new Float64Array(f).map((m) => Hm[(m % 12) * 2]);
    const s = new Float64Array(f).map((m) => Hm[(m % 12) * 2 + 1]);
    return function (r, b) {
      let h = 0;
      let v = 0;
      let p = 0;
      const A = (r + b) * OA;
      const u = qm(r + A);
      const c = qm(b + A);
      const o = (u + c) * fo;
      const g = u - o;
      const y = c - o;
      const E = r - g;
      const N = b - y;
      let L;
      let M;
      if (E > N) {
        L = 1;
        M = 0;
      } else {
        L = 0;
        M = 1;
      }
      const D = E - L + fo;
      const O = N - M + fo;
      const R = E - 1 + fo * 2;
      const _ = N - 1 + fo * 2;
      const P = u & 255;
      const B = c & 255;
      let W = 0.5 - E * E - N * N;
      if (W >= 0) {
        const q = P + f[B];
        const w = l[q];
        const C = s[q];
        W *= W;
        h = W * W * (w * E + C * N);
      }
      let j = 0.5 - D * D - O * O;
      if (j >= 0) {
        const q = P + L + f[B + M];
        const w = l[q];
        const C = s[q];
        j *= j;
        v = j * j * (w * D + C * O);
      }
      let F = 0.5 - R * R - _ * _;
      if (F >= 0) {
        const q = P + 1 + f[B + 1];
        const w = l[q];
        const C = s[q];
        F *= F;
        p = F * F * (w * R + C * _);
      }
      return (h + v + p) * 70;
    };
  }
  function construireTablePermutation(i) {
    const l = new Uint8Array(512);
    for (let s = 0; s < 256; s++) {
      l[s] = s;
    }
    for (let s = 0; s < 255; s++) {
      const m = s + ~~(i() * (256 - s));
      const r = l[s];
      l[s] = l[m];
      l[m] = r;
    }
    for (let s = 256; s < 512; s++) {
      l[s] = l[s - 256];
    }
    return l;
  }
  window.SimplexNoise = { createNoise2D };
})();
