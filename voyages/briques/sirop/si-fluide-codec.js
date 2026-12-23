/* La Lettre dans le sirop · les encres d'un état, serrées sans perdre un filet.
   Une image par encre, à la finesse même du calcul (réduire l'image, c'est effacer les filets les plus fins).
   Transformée en cosinus par blocs de 8 × 8, pas de quantification croissant avec la fréquence, codage arithmétique
   adaptatif binaire (principe de G. N. N. Martin, 1979 ; tenue des retenues à la manière de LZMA, domaine public).
   Synchrone dans les deux sens, sans bibliothèque. Écrit pour ce module.
     SI.serrer(plans, l, h, pas) → Uint8Array      plans : [{ v: Uint8Array, d: décalage, s: saut, zero }]
     SI.desserrer(octets, l, h, zeros, pas) → [Uint8Array(l*h), …] */
(function (SI) {
  'use strict';
  const K = new Float32Array(64); for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) K[u * 8 + x] = (u ? 0.5 : Math.SQRT1_2 / 2) * Math.cos((2 * x + 1) * u * Math.PI / 16);
  const Z = (() => { const z = []; for (let s = 0; s < 15; s++) for (let i = 0; i <= s; i++) { const a = s & 1 ? i : s - i, b = s - a; if (a < 8 && b < 8) z.push(a * 8 + b); } return new Uint8Array(z); })();
  const poids = (pas) => Float32Array.from(Z, (k) => pas * (1 + 0.055 * ((k >> 3) + (k & 7))));
  const modeles = () => new Uint16Array(3 + 128 + 64 * 3 + 8 * 16 + 8 * 24).fill(1024), VIDE = 0, DER = 3, SIG = 131, MAG = 323, GOL = 451;

  function Ecrire(cap) { let o = new Uint8Array(cap), n = 0, bas = 0, R = 0xffffffff, cache = 0, suite = 1;
    const pousse = (v) => { if (n === o.length) { const p = new Uint8Array(n * 2); p.set(o); o = p; } o[n++] = v; };
    const decale = () => { if (bas < 0xff000000 || bas >= 4294967296) { const r = bas >= 4294967296 ? 1 : 0; let v = cache; do { pousse(v + r); v = 255; } while (--suite); cache = Math.floor(bas / 16777216) & 255; } suite++; bas = (bas % 16777216) * 256; };
    return { bit(m, i, b) { const p = m[i], q = (R >>> 11) * p; if (!b) { R = q; m[i] = p + ((2048 - p) >> 4); } else { bas += q; R -= q; m[i] = p - (p >> 4); } while (R < 16777216) { R = (R << 8) >>> 0; decale(); } },
      brut(b) { R = R >>> 1; if (b) bas += R; while (R < 16777216) { R = (R << 8) >>> 0; decale(); } },
      fin() { for (let i = 0; i < 5; i++) decale(); return o.slice(0, n); } }; }
  function Lire(o) { let n = 1, R = 0xffffffff, c = 0; for (let i = 0; i < 4; i++) c = ((c << 8) | o[n++]) >>> 0;
    const suis = () => { while (R < 16777216) { R = (R << 8) >>> 0; c = ((c << 8) | (o[n++] | 0)) >>> 0; } };
    return { bit(m, i) { const p = m[i], q = (R >>> 11) * p; let b; if (c < q) { R = q; m[i] = p + ((2048 - p) >> 4); b = 0; } else { c = (c - q) >>> 0; R -= q; m[i] = p - (p >> 4); b = 1; } suis(); return b; },
      brut() { R = R >>> 1; let b = 0; if (c >= R) { c = (c - R) >>> 0; b = 1; } suis(); return b; } }; }
  const bande = (i) => (i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : i < 10 ? 3 : i < 15 ? 4 : i < 21 ? 5 : i < 36 ? 6 : 7);

  SI.serrer = function (plans, l, h, pas, saut) {   // saut : une rangée de blocs sur `saut`, pour estimer le poids
    saut = saut || 1;
    const W = poids(pas), E = Ecrire(1 << 18), B = new Float32Array(64), T = new Float32Array(64), q = new Int32Array(64), bl = Math.ceil(l / 8), bh = Math.ceil(h / 8);
    for (const P of plans) {
      const m = modeles(), haut = new Uint8Array(bl);
      for (let j = 0; j < bh; j += saut) { let g = 0;
        for (let i = 0; i < bl; i++) {
          let plein = 0;
          for (let y = 0; y < 8; y++) { const L = Math.min(h - 1, j * 8 + y) * l; for (let x = 0; x < 8; x++) { const v = P.v[(L + Math.min(l - 1, i * 8 + x)) * P.s + P.d] - P.zero; B[y * 8 + x] = v; plein |= v; } }
          let der = -1;
          if (plein) {
            for (let y = 0; y < 8; y++) { const a = y * 8, s0 = B[a] + B[a + 7], s1 = B[a + 1] + B[a + 6], s2 = B[a + 2] + B[a + 5], s3 = B[a + 3] + B[a + 4], d0 = B[a] - B[a + 7], d1 = B[a + 1] - B[a + 6], d2 = B[a + 2] - B[a + 5], d3 = B[a + 3] - B[a + 4];
              for (let u = 0; u < 8; u++) { const k = u * 8; T[a + u] = u & 1 ? K[k] * d0 + K[k + 1] * d1 + K[k + 2] * d2 + K[k + 3] * d3 : K[k] * s0 + K[k + 1] * s1 + K[k + 2] * s2 + K[k + 3] * s3; } }
            for (let x = 0; x < 8; x++) { const s0 = T[x] + T[x + 56], s1 = T[x + 8] + T[x + 48], s2 = T[x + 16] + T[x + 40], s3 = T[x + 24] + T[x + 32], d0 = T[x] - T[x + 56], d1 = T[x + 8] - T[x + 48], d2 = T[x + 16] - T[x + 40], d3 = T[x + 24] - T[x + 32];
              for (let u = 0; u < 8; u++) { const k = u * 8; B[k + x] = u & 1 ? K[k] * d0 + K[k + 1] * d1 + K[k + 2] * d2 + K[k + 3] * d3 : K[k] * s0 + K[k + 1] * s1 + K[k + 2] * s2 + K[k + 3] * s3; } }
            for (let k = 0; k < 64; k++) { const v = B[Z[k]] / W[k], a = Math.abs(v) + (k ? 0.36 : 0.5) | 0; q[k] = v < 0 ? -a : a; if (a) der = k; }
          }
          const c = g + haut[i]; g = haut[i] = der >= 0 ? 1 : 0; E.bit(m, VIDE + c, der >= 0 ? 1 : 0); if (der < 0) continue;
          let n = 1; for (let b = 5; b >= 0; b--) { const v = (der >> b) & 1; E.bit(m, DER + n, v); n = n * 2 + v; }
          let pr = 0;
          for (let k = 0; k <= der; k++) { let v = q[k]; if (!v) { if (k !== der) E.bit(m, SIG + k * 3 + pr, 0); pr = 0; continue; }
            if (k !== der) E.bit(m, SIG + k * 3 + pr, 1); E.brut(v < 0 ? 1 : 0); v = Math.abs(v) - 1; const M = MAG + bande(k) * 16; let u = 0; while (u < 15 && v > u) { E.bit(m, M + u, 1); u++; } if (u < 15) E.bit(m, M + u, 0); else { v -= 14; let t = 0; while (v >> (t + 1)) t++; for (let z = 0; z < t; z++) E.bit(m, GOL + bande(k) * 24 + z, 1); E.bit(m, GOL + bande(k) * 24 + t, 0); for (let z = t - 1; z >= 0; z--) E.brut((v >> z) & 1); }
            pr = Math.abs(q[k]) > 1 ? 2 : 1; }
        } }
    }
    return E.fin();
  };
  SI.desserrer = function (o, l, h, zeros, pas) {
    const W = poids(pas), D = Lire(o), B = new Float32Array(64), T = new Float32Array(64), bl = Math.ceil(l / 8), bh = Math.ceil(h / 8);
    return zeros.map((zero) => {
      const S = new Uint8Array(l * h).fill(zero), m = modeles(), haut = new Uint8Array(bl);
      for (let j = 0; j < bh; j++) { let g = 0;
        for (let i = 0; i < bl; i++) {
          const p = D.bit(m, VIDE + g + haut[i]); g = haut[i] = p; if (!p) continue;
          let n = 1; for (let b = 0; b < 6; b++) n = n * 2 + D.bit(m, DER + n); const der = n - 64; B.fill(0); let pr = 0, cm = 0;
          for (let k = 0; k <= der; k++) { if (k !== der && !D.bit(m, SIG + k * 3 + pr)) { pr = 0; continue; }
            const s = D.brut(), M = MAG + bande(k) * 16; let u = 0; while (u < 15 && D.bit(m, M + u)) u++; if (u === 15) { let t = 0; while (D.bit(m, GOL + bande(k) * 24 + t)) t++; let v = 1; for (let z = 0; z < t; z++) v = v * 2 + D.brut(); u = v + 14; }
            u++; B[Z[k]] = (s ? -u : u) * W[k]; cm |= 1 << (Z[k] & 7); pr = u > 1 ? 2 : 1; }
          for (let x = 0; x < 8; x++) { if (!(cm >> x & 1)) { for (let y = 0; y < 8; y++) T[y * 8 + x] = 0; continue; }
            for (let y = 0; y < 4; y++) { const a = K[y] * B[x] + K[16 + y] * B[16 + x] + K[32 + y] * B[32 + x] + K[48 + y] * B[48 + x], b = K[8 + y] * B[8 + x] + K[24 + y] * B[24 + x] + K[40 + y] * B[40 + x] + K[56 + y] * B[56 + x]; T[y * 8 + x] = a + b; T[(7 - y) * 8 + x] = a - b; } }
          for (let y = 0; y < 8; y++) { const Y = j * 8 + y; if (Y >= h) break; const r = y * 8, L = Y * l + i * 8;
            for (let x = 0; x < 4; x++) { const a = K[x] * T[r] + K[16 + x] * T[r + 2] + K[32 + x] * T[r + 4] + K[48 + x] * T[r + 6], b = K[8 + x] * T[r + 1] + K[24 + x] * T[r + 3] + K[40 + x] * T[r + 5] + K[56 + x] * T[r + 7]; let v = Math.round(a + b) + zero; if (i * 8 + x < l) S[L + x] = v < 0 ? 0 : v > 255 ? 255 : v; v = Math.round(a - b) + zero; if (i * 8 + 7 - x < l) S[L + 7 - x] = v < 0 ? 0 : v > 255 ? 255 : v; } }
        } }
      return S;
    });
  };
})(typeof window !== 'undefined' ? window.SI : globalThis.SI);
