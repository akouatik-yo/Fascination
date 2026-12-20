/* Voyages · bac — mode « surface 2D » (vagues, bulles). Global BAC_SURFACE. Complète bac-a-sable.js : le bac gère les objets posés et leurs gestes,
   la surface fournit la vue de dessus (projeter / versSol / limites), une eau qui se creuse et ondule (solveur d'ondes sur grille, vitesse liée à la
   profondeur du fond), un fond qu'on modifie au doigt, et des bulles qui dérivent, portées par les vagues, et éclatent en faisant une ride.
   const S = BAC_SURFACE.creer({ canvas, largeur: 20, profondeur: 30, grille: 112 });
   const bac = BAC_A_SABLE.creer(Object.assign({ hote, gabarit, declencher }, S.pourBac()));   // la vue de dessus remplace la plage de 3D
   à chaque image : S.maj(dt); S.dessiner(); (le bac dessine son calque par-dessus) ; puis tes objets : S.projeter(x, 0, z) donne { x, y, k }.
   S.agiter(x, z, force, rayon)      une goutte, un caillou : creuse (force > 0) ou bombe (force < 0) l'eau
   S.peindreFond(x, z, rayon, delta) creuse (delta > 0) ou comble (delta < 0) le fond ; profondeur en mètres, bornée à [0,15 ; 6]
   S.bulle(x, z, r)  S.eclater(i)    ajoute / perce une bulle ; S.bulles (tableau { x, z, r, vx, vz })
   S.hauteur(x, z)  S.pente(x, z) → { gx, gz }   lecture de l'eau (pour faire flotter ou glisser un objet)
   S.couleurs = { profond, peuProfond, sable, ecume, ciel }   (cinq couleurs #rrggbb à régler)  */
(function (g) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  function creer(o) {
    const cv = o.canvas, ctx = cv.getContext('2d'), L = o.largeur || 20, D = o.profondeur || 30, N = o.grille || 112, M = Math.round(N * D / L);
    const dx = L / N, G = 9.81, n = N * M;
    const h = new Float32Array(n), v = new Float32Array(n), prof = new Float32Array(n).fill(o.profondeurDefaut || 1.2);
    const bas = document.createElement('canvas'); bas.width = N; bas.height = M; const bctx = bas.getContext('2d'), img = bctx.createImageData(N, M);
    const S = { couleurs: { profond: '#0a2a4a', peuProfond: '#2aa6b0', sable: '#d8c48e', ecume: '#f4fbff', ciel: '#bfe3ff' }, bulles: [], largeur: L, profondeur: D, grille: [N, M], amorti: 0.35, limites: { x: [-L / 2 + 0.5, L / 2 - 0.5], z: [0.5, D - 0.5] } };
    const ix = (x) => clamp(Math.round((x / L + 0.5) * (N - 1)), 0, N - 1), iz = (z) => clamp(Math.round(z / D * (M - 1)), 0, M - 1);
    const W = () => cv.clientWidth || cv.width, H = () => cv.clientHeight || cv.height;
    // vue de dessus : l'eau remplit le canvas ; k = pixels par mètre
    S.projeter = (x, y, z) => { const k = W() / L; return { x: (x / L + 0.5) * W(), y: z / D * H() - y * k * 0.35, k }; };
    S.versSol = (sx, sy) => { const x = (sx / W() - 0.5) * L, z = sy / H() * D; return (z < 0 || z > D || x < -L / 2 || x > L / 2) ? null : { x, z }; };
    S.pourBac = () => ({ projeter: S.projeter, versSol: S.versSol, limites: S.limites });
    S.agiter = (x, z, force, rayon) => { rayon = rayon || 0.8; const cx = ix(x), cz = iz(z), r = Math.ceil(rayon / dx) + 1; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = cx + i, Z = cz + j; if (X < 1 || Z < 1 || X >= N - 1 || Z >= M - 1) continue; const d2 = (i * i + j * j) * dx * dx; h[Z * N + X] -= force * Math.exp(-d2 / (rayon * rayon * 0.5)) * 0.25; } };
    S.peindreFond = (x, z, rayon, delta) => { const cx = ix(x), cz = iz(z), r = Math.ceil(rayon / dx) + 1; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = cx + i, Z = cz + j; if (X < 0 || Z < 0 || X >= N || Z >= M) continue; const d = Math.hypot(i, j) * dx; if (d > rayon) continue; const p = Z * N + X; prof[p] = clamp(prof[p] + delta * (1 - d / rayon), 0.15, 6); } };
    S.hauteur = (x, z) => h[iz(z) * N + ix(x)];
    S.pente = (x, z) => { const X = clamp(ix(x), 1, N - 2), Z = clamp(iz(z), 1, M - 2), p = Z * N + X; return { gx: (h[p + 1] - h[p - 1]) / (2 * dx), gz: (h[p + N] - h[p - N]) / (2 * dx) }; };
    S.profondeur = (x, z) => prof[iz(z) * N + ix(x)];
    S.bulle = (x, z, r) => { S.bulles.push({ x, z, r: r || 0.4, vx: 0, vz: 0, t: 0 }); return S.bulles.length - 1; };
    S.eclater = (i) => { const b = S.bulles[i]; if (!b) return; S.agiter(b.x, b.z, 0.9 * b.r, b.r * 1.4); S.bulles.splice(i, 1); o.surEclat && o.surEclat(b); };
    S.maj = (dt) => {
      dt = Math.min(dt, 0.05); const cmax = Math.sqrt(G * 6), pas = Math.ceil(dt * cmax / (0.45 * dx)), d = dt / pas;
      for (let s = 0; s < pas; s++) {
        for (let j = 1; j < M - 1; j++) for (let i = 1; i < N - 1; i++) { const p = j * N + i; const c2 = G * prof[p]; v[p] += c2 * (h[p - 1] + h[p + 1] + h[p - N] + h[p + N] - 4 * h[p]) / (dx * dx) * d; }
        const k = Math.exp(-S.amorti * d);
        for (let j = 1; j < M - 1; j++) for (let i = 1; i < N - 1; i++) { const p = j * N + i; v[p] *= k; h[p] += v[p] * d; }
        // bords absorbants : la houle s'éteint avant de rebondir
        for (let i = 0; i < N; i++) { h[i] *= 0.9; h[(M - 1) * N + i] *= 0.9; } for (let j = 0; j < M; j++) { h[j * N] *= 0.9; h[j * N + N - 1] *= 0.9; }
      }
      for (let i = S.bulles.length - 1; i >= 0; i--) {
        const b = S.bulles[i], p = S.pente(b.x, b.z); b.t += dt;
        b.vx += (-p.gx * 9 + (Math.random() - 0.5) * 0.6) * dt; b.vz += (-p.gz * 9 + (Math.random() - 0.5) * 0.6 - 0.05) * dt; b.vx *= 0.985; b.vz *= 0.985; b.x += b.vx * dt; b.z += b.vz * dt;
        if (b.x < S.limites.x[0] || b.x > S.limites.x[1]) b.vx *= -0.6; if (b.z < S.limites.z[0] || b.z > S.limites.z[1]) b.vz *= -0.6; b.x = clamp(b.x, S.limites.x[0], S.limites.x[1]); b.z = clamp(b.z, S.limites.z[0], S.limites.z[1]);
        for (let j = 0; j < i; j++) { const c = S.bulles[j], dd = Math.hypot(b.x - c.x, b.z - c.z); if (dd < b.r + c.r && dd > 1e-3) { const f = (b.r + c.r - dd) * 0.5 / dd; b.x += (b.x - c.x) * f; b.z += (b.z - c.z) * f; c.x -= (b.x - c.x) * f; c.z -= (b.z - c.z) * f; } }
        if (b.t > (o.vieBulle || 40)) S.eclater(i);
      }
    };
    S.dessiner = () => {
      const C = S.couleurs, pr = hex(C.profond), pp = hex(C.peuProfond), sa = hex(C.sable), ec = hex(C.ecume), ci = hex(C.ciel), d = img.data;
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
        const p = j * N + i, X = clamp(i, 1, N - 2), Z = clamp(j, 1, M - 2), q = Z * N + X;
        const gx = (h[q + 1] - h[q - 1]) / (2 * dx), gz = (h[q + N] - h[q - N]) / (2 * dx), t = clamp(prof[p] / 2.4, 0, 1), sab = clamp(1 - prof[p] / 0.45, 0, 1);
        let r = pp[0] + (pr[0] - pp[0]) * t, gg = pp[1] + (pr[1] - pp[1]) * t, b = pp[2] + (pr[2] - pp[2]) * t;
        r += (sa[0] - r) * sab * 0.7; gg += (sa[1] - gg) * sab * 0.7; b += (sa[2] - b) * sab * 0.7;
        const sh = clamp(0.5 - (gx * 0.7 + gz * 0.9) * 5.5, 0, 1), spec = Math.pow(clamp(1 - Math.hypot(gx + 0.12, gz - 0.12) * 5.5, 0, 1), 6), ref = clamp(0.12 + Math.hypot(gx, gz) * 3.5, 0, 0.55);
        r = r * (0.65 + 0.7 * sh) + (ci[0] - r) * ref * 0.45 + ec[0] * spec; gg = gg * (0.65 + 0.7 * sh) + (ci[1] - gg) * ref * 0.45 + ec[1] * spec; b = b * (0.65 + 0.7 * sh) + (ci[2] - b) * ref * 0.45 + ec[2] * spec;
        const ecume = clamp((Math.abs(h[p]) - 0.16) * 3.2, 0, 0.8); r += (ec[0] - r) * ecume; gg += (ec[1] - gg) * ecume; b += (ec[2] - b) * ecume;
        const o4 = p * 4; d[o4] = r; d[o4 + 1] = gg; d[o4 + 2] = b; d[o4 + 3] = 255;
      }
      bctx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bas, 0, 0, cv.width, cv.height);
      const k = cv.width / L;
      for (const bu of S.bulles) {
        const x = (bu.x / L + 0.5) * cv.width, y = bu.z / D * cv.height, r = bu.r * k, gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.18, 'rgba(255,255,255,.12)'); gr.addColorStop(0.8, 'rgba(160,220,255,.16)'); gr.addColorStop(0.95, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,.1)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
    };
    return S;
  }
  g.BAC_SURFACE = { creer };
})(typeof window !== 'undefined' ? window : globalThis);
