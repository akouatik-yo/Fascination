/* Les Îles de la casserole · banc « orgues » : une coulée de basalte refroidit, se fend en colonnes, puis la mer la dégage.
   Modèle (IL.orguesModele), approximation générative annoncée comme telle :
   - deux fronts de refroidissement partent du sol et de la surface ; leur avance suit la conduction (profondeur ∝ √temps),
     plus vite en haut si la pluie s'y infiltre ; là où ils se rencontrent, les deux réseaux se touchent ;
   - à chaque front, un réseau de fissures (cellules de Voronoï) d'abord irrégulier, qui se régularise en avançant : chaque
     germe glisse vers le centre de sa cellule (relaxation de Lloyd), comme les vraies fissures mûrissent vers des hexagones
     (Goehring et Morris 2005) ; la largeur des colonnes est inverse de la vitesse du front (Goehring, Mahadevan et Morris 2009) ;
   - les colonnes suivent la direction du refroidissement : elles penchent là où le front est incliné ;
   - la mer casse les colonnes sur leurs joints (règle choisie, pas un calcul de houle). */
(function (IL) {
  'use strict';
  const N = IL.noyau, borne = N.borne, doux = N.doux;

  /* ══ modèle ══ */
  const KAPPA = 6e-7, AN = 3.156e7, SOL = -4.2, HAUT = 21;     // m²/s ; altitudes du sol et du sommet de la coulée (m)
  function modele(o) {
    const M = { o: Object.assign({ pluie: 0.45, largeur: 1.45, penche: 0.5, graine: 5 }, o) }, br = N.bruit(M.o.graine), r = N.alea(M.o.graine * 7 + 1);
    /* fronts : profondeur = c √t ; la pluie multiplie la vitesse du haut */
    const cb = 2 * 0.867 * Math.sqrt(KAPPA * AN), ch = cb * (1 + 1.6 * M.o.pluie), E = HAUT - SOL; M.fin = (E / (cb + ch)) ** 2; M.jonction = SOL + cb * Math.sqrt(M.fin);
    M.fronts = (an) => ({ bas: Math.min(M.jonction, SOL + cb * Math.sqrt(Math.max(0, an))), haut: Math.max(M.jonction, HAUT - ch * Math.sqrt(Math.max(0, an))) });
    /* température au point y après « an » années (deux demi-espaces ; erf approchée) */
    const erf = (x) => { const s = x < 0 ? -1 : 1, t = 1 / (1 + 0.3275911 * Math.abs(x)); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); };
    M.temperature = (y, an) => { const t = Math.max(1e-4, an), a = erf(0.867 * (y - SOL) / (cb * Math.sqrt(t))), b = erf(0.867 * (HAUT - y) / (ch * Math.sqrt(t))); return 20 + 1130 * Math.max(0, a + b - 1); };
    /* côte : distance au bord du cap (positive dans la roche) */
    M.bord = (x) => 1.5 + 2.6 * Math.sin(0.12 * x + 1.1) + 1.3 * Math.sin(0.31 * x) - (x < -13 ? Math.pow(-13 - x, 1.45) * 0.62 : 0) - (x > 21 ? Math.pow(x - 21, 1.45) * 0.62 : 0);
    M.dedans = (x, z) => (M.bord(x) - z) / (x < -13 || x > 21 ? 1.9 : 1.05);
    M.grotte = { x: 7.5, l: 3.5, h: 10.5, p: 13 };

    /* cellules de Voronoï par découpe de demi-plans, voisins par grille */
    function cellules(px, pz, n, pas) {
      const g = new Map(), cle = (i, j) => i * 4096 + j, ox = -60, oz = -60; for (let i = 0; i < n; i++) { const k = cle(Math.floor((px[i] - ox) / pas), Math.floor((pz[i] - oz) / pas)); const l = g.get(k); if (l) l.push(i); else g.set(k, [i]); }
      const out = new Array(n), S = 2.4 * pas;
      for (let i = 0; i < n; i++) {
        let P = [-S, -S, -1, S, -S, -1, S, S, -1, -S, S, -1];   // x, z relatifs, voisin de l'arête qui part de ce sommet
        const a = Math.floor((px[i] - ox) / pas), b = Math.floor((pz[i] - oz) / pas), vo = [];
        for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const l = g.get(cle(a + u, b + v)); if (l) for (const j of l) if (j !== i) { const dx = px[j] - px[i], dz = pz[j] - pz[i]; vo.push([dx * dx + dz * dz, dx, dz, j]); } }
        vo.sort((x, y) => x[0] - y[0]); let rm = 2 * S * S;
        for (const [d2, dx, dz, j] of vo) { if (d2 > 4 * rm) break; const m = d2 / 2, Q = [], c = P.length; let coupe = false;
          for (let k = 0; k < c; k += 3) { const x0 = P[k], z0 = P[k + 1], e = P[k + 2], k2 = (k + 3) % c, x1 = P[k2], z1 = P[k2 + 1], s0 = x0 * dx + z0 * dz - m, s1 = x1 * dx + z1 * dz - m;
            if (s0 <= 0) { if (s1 <= 0) Q.push(x0, z0, e); else { const t = s0 / (s0 - s1); Q.push(x0, z0, e, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, j); coupe = true; } } else { coupe = true; if (s1 <= 0) { const t = s0 / (s0 - s1); Q.push(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, e); } } }
          if (coupe) { P = Q; rm = 0; for (let k = 0; k < P.length; k += 3) rm = Math.max(rm, P[k] * P[k] + P[k + 1] * P[k + 1]); } if (P.length < 9) break; }
        out[i] = P;
      }
      return out;
    }
    const centre = (P) => { let A = 0, X = 0, Z = 0; for (let k = 0; k < P.length; k += 3) { const j = (k + 3) % P.length, c = P[k] * P[j + 1] - P[j] * P[k + 1]; A += c; X += (P[k] + P[j]) * c; Z += (P[k + 1] + P[j + 1]) * c; } return A ? [X / (3 * A), Z / (3 * A), A / 2] : [0, 0, 0]; };
    M.centre = centre;
    /* un réseau : germes de départ, puis un étage par joint, en suivant le front */
    function reseau(pas, garder, y0, sens, nEt, ep, mur, desordre, penche) {
      const px = [], pz = []; for (let z = -34; z < 24; z += pas * 0.93) for (let x = -38; x < 44; x += pas) { const X = x + (r() - .5) * pas * desordre, Z = z + (r() - .5) * pas * desordre; if (garder(X, Z)) { px.push(X); pz.push(Z); } }
      const n = px.length, et = [], al = Array.from({ length: n }, () => r()); let y = y0;
      for (let k = 0; k < nEt; k++) { const c = cellules(px, pz, n, pas), h = ep * (0.8 + 0.4 * N.alea(k * 31 + M.o.graine)()); const niv = { y0: sens > 0 ? y : y - h, y1: sens > 0 ? y + h : y, px: Float32Array.from(px), pz: Float32Array.from(pz), c, regul: 0 };
        let m = 0, s = 0; for (let i = 0; i < n; i++) { const g = centre(c[i]); if (g[2] > 0 && g[2] < pas * pas * 4) { m++; s += c[i].length / 3 === 6 ? 1 : 0; } const w = mur * (0.8 + 0.4 * al[i]); px[i] += g[0] * w; pz[i] += g[1] * w;
          // direction du refroidissement : pente lisse du front
          const e = 0.8, f = (x, z) => br.fbm(x * 0.055 + 3 + y * 0.03, z * 0.055 + 9, 2); px[i] += penche * h * (f(px[i] + e, pz[i]) - f(px[i] - e, pz[i])) / (2 * e) * 6; pz[i] += penche * h * (f(px[i], pz[i] + e) - f(px[i], pz[i] - e)) / (2 * e) * 6; }
        niv.regul = s / Math.max(1, m); et.push(niv); y += sens * h; }
      return { n, et, al, pas, sens };
    }
    const vb = 1, vh = 1 + 1.6 * M.o.pluie, Lb = M.o.largeur, Lh = Math.max(0.62, M.o.largeur / vh);
    M.bas = reseau(Lb, (x, z) => M.dedans(x, z) > -17 && M.dedans(x, z) < 15, SOL, 1, Math.max(3, Math.round((M.jonction - SOL) / 0.66)), 0.66, 0.36, 0.95, M.o.penche * 0.5);
    { const e = M.bas.et, k = (M.jonction - SOL) / (e.at(-1).y1 - SOL); for (const n of e) { n.y0 = SOL + (n.y0 - SOL) * k; n.y1 = SOL + (n.y1 - SOL) * k; } }
    M.haut = reseau(Lh, (x, z) => { const d = M.dedans(x, z); return d > -5 && d < (Math.abs(x - M.grotte.x) < M.grotte.l + 3 ? 17 : 8.5); }, HAUT, -1, Math.max(3, Math.round((HAUT - M.jonction) / 0.62)), 0.62, 0.07, 1.1, M.o.penche * 1.6);
    { const e = M.haut.et, k = (HAUT - M.jonction) / (HAUT - e.at(-1).y0); for (const n of e) { n.y0 = HAUT - (HAUT - n.y0) * k; n.y1 = HAUT - (HAUT - n.y1) * k; } M.haut.et.reverse(); }

    /* ce qui reste de la roche : erosion 0 (bloc tranché net) … 1 (falaise battue par la mer) */
    M.maille = function (erosion) {
      const e = borne(erosion, 0, 1), G = M.grotte, hB = new Float32Array(M.bas.n); let T = M.tampon || (M.tampon = new Float32Array(3e6)), t = 0;
      const place = (n) => { if (t + n > T.length) { const u = new Float32Array(T.length * 2); u.set(T); T = M.tampon = u; } };
      for (let i = 0; i < M.bas.n; i++) { const x = M.bas.et[0].px[i], z = M.bas.et[0].pz[i], d = M.dedans(x, z), a = M.bas.al[i], b = br.fbm(x * 0.16, z * 0.16, 3), g = br.fbm(x * 0.5 + 40, z * 0.5, 2);
        let h; if (d > 2.4) h = 99; else if (d > 0) { h = b + 0.5 * g + a * 0.35 > 0.96 ? 2 + 11 * a * g * 1.6 : 99; } else { h = 4.6 * Math.exp(d / 3.4) - 1.1 + 0.21 * d + (b - .5) * 5.2 * doux(-14, -1, d) + (a - .5) * 0.85; }
        const bloc = d > -1.4 ? 99 : -99; hB[i] = e >= 1 ? h : e <= 0 ? bloc : (bloc > 0 ? (h > 90 ? 99 : N.doux(0, 1, borne(e * 1.6 - 0.6 * a - 0.15, 0, 1)) > 0.5 ? h + (1 - e) * 6 * a : 99) : h - (1 - e) * 5); }
      const cave = (x, z, y) => { if (e < 0.5) return false; const d = M.dedans(x, z), u = (x - G.x) / (G.l * (0.85 + 0.3 * e)), t = (y + 1.5) / (G.h * (1 - 0.35 * doux(4, G.p, d))); return d > -1 && d < G.p && t < 1 && Math.abs(u) < Math.sqrt(Math.max(0, 1 - t * t)); };
      const rocB = (i, k, L) => { if (i < 0 || k < 0 || k >= L.et.length) return false; const n = L.et[k], ym = (n.y0 + n.y1) / 2; return hB[i] > ym && !cave(n.px[i], n.pz[i], ym); };
      const retrait = new Float32Array(M.haut.n); for (let i = 0; i < M.haut.n; i++) retrait[i] = e < 0.3 ? -1.4 : 0.25 + 1.9 * br.fbm(M.haut.et[0].px[i] * 0.22 + 70, 0, 3) + (M.haut.al[i] - .5) * 0.9;
      const rocH = (i, k, L) => { if (i < 0 || k < 0 || k >= L.et.length) return false; const n = L.et[k], ym = (n.y0 + n.y1) / 2, d = M.dedans(n.px[i], n.pz[i]); return d > retrait[i] - 0.9 * (1 - (ym - M.jonction) / (HAUT - M.jonction)) && !cave(n.px[i], n.pz[i], ym); };
      let faces = 0;
      /* ondulation d'ensemble : ni les joints ni la rencontre des fronts ne sont à niveau */
      const onde = (x, z) => 0.62 * Math.sin(0.16 * x + 0.09 * z + 1) + 0.45 * Math.sin(0.29 * x - 0.21 * z + 2.3), plat = (y) => doux(SOL, SOL + 5, y) * (1 - doux(HAUT - 4, HAUT, y));
      const pose = (x, y, z, w, nx, ny, nz, u, q, a, l) => { T[t++] = x; T[t++] = y + onde(x, z) * w * plat(y); T[t++] = z; T[t++] = nx; T[t++] = ny; T[t++] = nz; T[t++] = u; T[t++] = q; T[t++] = a; T[t++] = l; };
      const poser = (L, roc, etage) => { const nk = L.et.length, n = L.n, la = new Uint8Array(n * nk); for (let k = 0; k < nk; k++) for (let i = 0; i < n; i++) la[k * n + i] = roc(i, k, L) ? 1 : 0;
        for (let k = 0; k < nk; k++) { const E = L.et[k]; for (let i = 0; i < n; i++) { if (!la[k * n + i]) continue; const P = E.c[i], c = P.length, X = E.px[i], Z = E.pz[i], a = L.al[i]; let dehors = false, w = null; place(c / 3 * 60 + c / 3 * 60 + 60);
          const sousI = k > 0 && la[(k - 1) * n + i];
          for (let q = 0; q < c; q += 3) { const j = P[q + 2]; if (j < 0 || la[k * n + j]) continue; dehors = true; if (w === null) w = 1; const m = (q + 3) % c, x0 = X + P[q], z0 = Z + P[q + 1], x1 = X + P[m], z1 = Z + P[m + 1], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 0.02) continue; const nx = dz / l, nz = -dx / l, y0 = E.y0 - (sousI ? 0.12 : 0), y1 = E.y1; faces++;
            pose(x0, y0, z0, w, nx, 0, nz, 0, 0, a, l); pose(x1, y1, z1, w, nx, 0, nz, 1, 1, a, l); pose(x1, y0, z1, w, nx, 0, nz, 1, 0, a, l); pose(x0, y0, z0, w, nx, 0, nz, 0, 0, a, l); pose(x0, y1, z0, w, nx, 0, nz, 0, 1, a, l); pose(x1, y1, z1, w, nx, 0, nz, 1, 1, a, l); }
          const sur = k + 1 < nk && la[(k + 1) * n + i], sous = k > 0 && la[(k - 1) * n + i], dessus = !sur && !(etage === 0 && k === nk - 1 && M.dedans(X, Z) > 2.6);
          for (let f = 0; f < 2; f++) { if (f === 0 ? !dessus : !(!sous && k > 0 && E.y0 > SOL + 0.1)) continue; if (w === null) w = 1; faces++; const y = f ? E.y0 : E.y1, ny = f ? -1 : 1, g = 1;
            for (let q = 0; q < c; q += 3) { const m = (q + 3) % c, l = Math.hypot(P[m] - P[q], P[m + 1] - P[q + 1]); pose(X, y, Z, w, 0, ny, 0, .5, 2, a, l); pose(X + P[f ? q : m] * g, y, Z + P[(f ? q : m) + 1] * g, w, 0, ny, 0, f ? 0 : 1, 3, a, l); pose(X + P[f ? m : q] * g, y, Z + P[(f ? m : q) + 1] * g, w, 0, ny, 0, f ? 1 : 0, 3, a, l); } } } } };
      poser(M.bas, rocB, 0); poser(M.haut, rocH, 1); M.faces = faces; return T.subarray(0, t);
    };
    M.regularite = () => ({ depart: M.bas.et[0].regul, fin: M.bas.et.at(-1).regul });
    return M;
  }
  IL.orguesModele = { creer: modele, SOL, HAUT };

  /* ══ image ══ */
  const SOLEIL = N.mat.vec.unit([-0.90, 0.33, 0.20]);
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const v3 = (v) => 'vec3(' + v.map((x) => x.toFixed(5)).join(',') + ')';
  const COMMUN = () => window.VGL.GLSL.bruit + `
const vec3 SOL = ${v3(SOLEIL)}; uniform sampler2D uCiel, uOmbre, uHaut; uniform mat4 uSoleil; uniform float uT, uHoule; uniform vec3 uOeil;
const vec3 LS = vec3(7.6, 4.3, 1.95);
vec3 ciel(vec3 d, float l){ return textureLod(uCiel, vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5), l).rgb; }
float ombre(vec3 p, vec3 n){ vec4 q = uSoleil * vec4(p + n * .10, 1.); vec3 s = q.xyz * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) return 1.; float o = 0.; vec2 e = 1. / vec2(textureSize(uOmbre, 0)); for (int i = 0; i < 4; i++){ vec2 u = s.xy + (vec2(i & 1, i >> 1) - .5) * e * 1.7; o += step(s.z - .0014, texture(uOmbre, u).r); } return o * .25; }
vec2 plan(vec2 x){ return (x - vec2(-40., -36.)) / vec2(84., 60.); }
float alt(vec2 x){ vec2 u = plan(x); if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return -12.; return textureLod(uHaut, u, 0.).r; }
float occ(vec3 p, vec3 n){ float s = 0.; for (int i = 0; i < 6; i++){ float a = float(i) * 1.0472 + .4, r = i % 2 == 0 ? .8 : 2.3; vec2 d = vec2(cos(a), sin(a)); float w = max(.15, dot(d, n.xz) + (n.y > .5 ? 1. : .25)); s += w * clamp((alt(p.xz + n.xz * .15 + d * r) - p.y - .05) / (r * 1.5), 0., 1.); } return exp(-s * (n.y > .5 ? .55 : .50)); }
// houle : quatre trains, la crête qui vient frapper la falaise ; la hauteur sert aussi à mouiller la roche
vec3 vague(vec2 x, out vec2 g){ float h = 0.; g = vec2(0.); vec2 D[4]; D[0] = vec2(.16, -.987); D[1] = vec2(-.42, -.907); D[2] = vec2(.62, -.785); D[3] = vec2(.05, -.999); float L[4]; L[0] = 21.; L[1] = 12.; L[2] = 6.7; L[3] = 3.9; float A[4]; A[0] = .46; A[1] = .22; A[2] = .10; A[3] = .055; float cr = 0.;
  for (int i = 0; i < 4; i++){ float k = 6.2831853 / L[i], w = sqrt(9.81 * k), f = dot(D[i], x) * k - w * uT + float(i) * 1.7, s = sin(f), c = cos(f), a = A[i] * uHoule; h += a * (s + .22 * (s * s * 2. - 1.)); g += D[i] * a * k * c * (1. + .88 * s); if (i < 2) cr += s * A[i]; } return vec3(h, cr / .68, 0.); }
`;
  const ROCHE_V = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aE; uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec4 vE; void main(){ vP = aP; vN = aN; vE = aE; gl_Position = uVP * vec4(aP, 1.); }`;
  const ROCHE_F = () => HEAD + COMMUN() + `in vec3 vP; in vec3 vN; in vec4 vE; out vec4 o; uniform sampler2D uBasalte; uniform float uAn, uMode, uMousse; uniform vec4 uFronts; // bas, haut, chaleur bas, chaleur haut
uniform sampler2D uTemp;
vec3 braise(float T){ float x = clamp((T - 520.) / 640., 0., 1.); return vec3(3.1, .72 * x * x + .05, .05 * x * x * x) * x * x * x; }
void main(){ vec3 n = normalize(vN), V = normalize(uOeil - vP); bool cap = vE.y > 1.5; float a = vE.z, l = vE.w;
  // fissures : aux arêtes des prismes et aux joints
  float du = min(vE.x, 1. - vE.x) * l, bord = cap ? (3. - vE.y) * .6 : du, joint = cap ? 9. : min(vE.y, 1. - vE.y) * .66; float px = length(fwidth(vP)) ;
  float gr = vbruit(vP.xz * 7. + vP.y * 5.) ; float f1 = 1. - smoothstep(.0, .030 + .02 * gr + px, bord), f2 = 0.; if (!cap){ float pas = 1.1 + 1.5 * fract(a * 17.3), y = vP.y / pas + a * 7.7 + .05 * sin(vE.x * 3.14 + a * 40.) + .06 * vbruit(vP.xz * 3. + a * 9.); float dj = abs(fract(y) - .5) * pas; f2 = (1. - smoothstep(.0, .012 + .016 * gr + px * .7, dj)) * (.35 + .45 * fract(a * 5.1)); } float fi = max(f1, f2);
  vec3 w = abs(n); w = pow(w, vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP * .42 + a * 7.; vec3 tx = texture(uBasalte, q.zy).rgb * w.x + texture(uBasalte, q.xz).rgb * w.y + texture(uBasalte, q.xy).rgb * w.z; float t = dot(tx, vec3(.33)) * 2.1; float t2 = dot(texture(uBasalte, (w.y > .5 ? q.xz : vec2(q.x + q.z, q.y)) * 3.1 + .3).rgb, vec3(.33)) * 2.1;
  // chanfrein : la lumière accroche les arêtes ; faces doucement bombées
  if (!cap){ vec3 T = normalize(cross(vec3(0., 1., 0.), n)); float s = (vE.x - .5) * 2.; n = normalize(n + T * (sign(s) * smoothstep(.76, 1., abs(s)) * .55 + s * .12)); }
  else { vec2 g = vec2(vbruit(vP.xz * 2.3 + a * 20.) - .5, vbruit(vP.xz * 2.3 + a * 20. + 9.) - .5); n = normalize(n + vec3(g.x, 0., g.y) * .5); }
  n = normalize(n + (vec3(t2, tx.g * 2., t) - .6) * .34);
  vec3 alb = mix(vec3(.027, .031, .038), vec3(.074, .076, .082), t * .75) * (.72 + .55 * a) * (.55 + .75 * t2); float rou = smoothstep(.52, .80, fbm3(vP.xz * .35 + vP.y * .22 + a * .8)); alb = mix(alb, alb * vec3(1.75, 1.02, .58), rou * .38);
  float lich = smoothstep(.52, .74, fbm3(vP.xy * 1.6 + vP.z * 1.3) * .55 + vbruit(vP.zy * 11. + vP.x * 7. + a * 9.) * .45) * smoothstep(3.6, 7., vP.y) * (cap ? 1. : .55); alb = mix(alb, mix(vec3(.17, .18, .155), vec3(.23, .165, .035), step(.72, a)), lich * .38);
  float mo = cap && n.y > 0. ? smoothstep(9., 15., vP.y) * smoothstep(.30, .62, vbruit(vP.xz * 1.3) + a * .3) : 0.; alb = mix(alb, vec3(.075, .105, .022) * (.7 + .8 * gr), mo * uMousse);
  // mouillé par la houle
  vec2 g2; vec3 va = vague(vP.xz, g2); float ligne = 1.25 + .55 * va.x + .9 * vbruit(vec2(vP.x * .8, vP.z * .8 + floor(uT * .1))) ; float mou = (1. - smoothstep(ligne, ligne + 1.3, vP.y)) * (1. - uMode); float algue = (1. - smoothstep(.3, 1.5, vP.y + gr)) * (1. - uMode); alb = mix(alb, vec3(.040, .048, .016), algue * .6); alb *= 1. - .52 * mou; alb *= 1. - .82 * fi;
  float oc = occ(vP, vN), om = ombre(vP, vN); float nl = max(dot(n, SOL), 0.); vec3 amb = ciel(normalize(n + vec3(0., .5, .1)), 6.) * vec3(.80, 1.05, 1.35) * 1.25 + vec3(.05, .075, .095) * (.6 - .4 * n.y);
  vec3 LR = LS * vec3(.80, 1.0, 1.42); vec3 c = alb * (LR * nl * om + amb * oc * 1.25 + LR * .05 * oc * max(0., n.x * -.3 + .7));
  vec3 R = reflect(-V, n); float F = .03 + .97 * pow(1. - max(dot(n, V), 0.), 5.); c += ciel(R, 3.2) * F * mou * .75 * oc; vec3 Hh = normalize(SOL + V); c += LS * pow(max(dot(n, Hh), 0.), mix(18., 90., mou)) * om * nl * mix(.030, .32, mou) * (1. - fi);
  if (uMode > .001){ float T = texture(uTemp, vec2((vP.y + 4.2) / 25.2, .5)).r; T += (gr - .5) * 40.; float cr = max(0., T - 800.) * .0; vec3 e = braise(T - 260. * (1. - fi) * smoothstep(1000., 560., T)); float vit = smoothstep(uFronts.x - .1, uFronts.x + .5, vP.y) * (1. - smoothstep(uFronts.y - .5, uFronts.y + .1, vP.y)); vec3 lave = braise(T - 230. * smoothstep(.40, .72, fbm3(vP.xy * vec2(.7, 1.9) + vP.z * .7))); c = mix(c, c * .25, vit * uMode) + mix(e * (.25 + 1.3 * fi), lave, vit) * uMode; }
  float br = 1. - exp(-length(uOeil - vP) * .0014); c = mix(c, ciel(normalize(vec3(-V.x, .035, -V.z)), 4.), br); o = vec4(c, 1.); }`;
  const HERBE_V = HEAD + `layout(location=0) in vec4 aP; uniform mat4 uVP; out vec3 vP; out float vD; void main(){ vP = aP.xyz; vD = aP.w; gl_Position = uVP * vec4(vP, 1.); }`;
  const HERBE_F = () => HEAD + COMMUN() + `in vec3 vP; in float vD; out vec4 o; void main(){ float b = fbm(vP.xz * 1.1), h = vbruit(vP.xz * 14.); if (vD + (h - .5) * .9 + (b - .5) * 1.4 < .25) discard; vec3 n = normalize(cross(dFdy(vP), dFdx(vP))); if (n.y < 0.) n = -n; n = normalize(n + vec3(h - .5, 0., vbruit(vP.xz * 14. + 7.) - .5) * .8); float to = vbruit(vP.xz * 3.7) * .6 + vbruit(vP.xz * 31.) * .4; vec3 a = mix(vec3(.022, .042, .011), vec3(.088, .080, .030), smoothstep(.38, .72, b)) * (.40 + .75 * h) * (.55 + .8 * to); vec3 c = a * (LS * (max(dot(n, SOL), 0.) * .8 + .16) * ombre(vP, vec3(0., 1., 0.)) + ciel(n, 6.) * 1.3); float br = 1. - exp(-length(uOeil - vP) * .0014); vec3 V = normalize(vP - uOeil); c = mix(c, ciel(normalize(vec3(V.x, .03, V.z)), 4.), br); o = vec4(c, 1.); }`;
  /* mer : nappe proche ondulée, prolongée jusqu'à l'horizon ; épaisseur d'eau lue dans la carte des hauteurs */
  const MER_V = () => HEAD + COMMUN() + `uniform mat4 uVP; uniform ivec2 uN; uniform vec4 uPl; out vec3 vP; out float vL; void main(){ int q = gl_VertexID / 6, k = gl_VertexID % 6; ivec2 c = ivec2(q % uN.x, q / uN.x) + ivec2(k == 1 || k == 3 || k == 4 ? 1 : 0, k == 2 || k == 4 || k == 5 ? 1 : 0); vec2 u = vec2(c) / vec2(uN); vec2 s = u * 2. - 1.; s = sign(s) * (abs(s) * .012 + pow(abs(s), vec2(6.)) * .988); vec2 x = uPl.xy + s * uPl.zw; float l = length(x - uOeil.xz); vec2 g; float at = exp(-l * .010); float h = vague(x, g).x * at; vP = vec3(x.x, h, x.y); vL = l; gl_Position = uVP * vec4(vP, 1.); }`;
  const MER_F = () => HEAD + COMMUN() + `in vec3 vP; in float vL; out vec4 o; uniform float uMode;
float bord(float x){ return 1.5 + 2.6 * sin(.12 * x + 1.1) + 1.3 * sin(.31 * x) - (x < -13. ? pow(-13. - x, 1.45) * .62 : 0.) - (x > 21. ? pow(x - 21., 1.45) * .62 : 0.); }
void main(){ vec2 x = vP.xz, g; vec3 v = vague(x, g); vec2 r = vec2(0.); float at = exp(-vL * .013); g *= at; for (int i = 0; i < 3; i++){ float s = i == 0 ? .55 : i == 1 ? 1.35 : 3.3; vec2 q = x * s + vec2(uT * .32, -uT * .55) * sqrt(s); float e = .07; float a = vbruit(q); r += vec2(vbruit(q + vec2(e, 0.)) - a, vbruit(q + vec2(0., e)) - a) / e * (i == 0 ? .16 : i == 1 ? .12 : .075); }
  vec3 V = normalize(uOeil - vP), n = normalize(vec3(-g.x - r.x * mix(1., .35, 1. - at), 1., -g.y - r.y * mix(1., .35, 1. - at))); float F = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.); vec3 R = reflect(-V, n); R.y = abs(R.y) + .01;
  float fond = alt(x), ep = vP.y - fond; float pr = max(ep, 0.); float couv = smoothstep(.4, 1.6, fond - vP.y); vec3 abs3 = exp(-pr * vec3(1.05, .62, .56) * 2.6); vec3 c = mix(vec3(.004, .034, .046), vec3(.016, .088, .096), exp(-pr * 1.3)) * 1.6; c += vec3(.03, .15, .13) * max(0., v.y) * .35 * at; float om = ombre(vP, vec3(0., 1., 0.)) * (1. - couv); c *= .55 + .45 * om; c *= 1. - .75 * couv;
  c = c * (1. - F) + mix(ciel(R, 1.2 + 2.5 * (1. - at)), vec3(.05, .05, .06), (1. - om) * .35) * F; vec3 H = normalize(SOL + V); c += LS * pow(max(dot(n, H), 0.), 220.) * 1.6 * om;
  // écume : au contact de la roche, dans les creux entre colonnes, et sur les crêtes qui arrivent
  float pres = 0.; for (int i = 0; i < 8; i++){ float a = float(i) * .7854; pres = max(pres, smoothstep(-.7, .35, alt(x + vec2(cos(a), sin(a)) * (i % 2 == 0 ? .7 : 1.9)) - vP.y) * (i % 2 == 0 ? 1. : .55)); }
  pres *= 1. - .62 * couv;
  vec2 dr = x + vec2(.4 * sin(uT * .5 + x.y * .3), v.x * .9); float gr = fbm(dr * 1.9), fin = vbruit(dr * 9. + uT * .4) * .5 + vbruit(dr * 21.) * .5; float bat = .55 + .45 * v.y; float e = pres * (.38 + .75 * bat) + smoothstep(.55, 1.05, v.y) * .30 * at * exp(-max(0., x.y - bord(x.x)) * .10); e += exp(-max(ep, 0.) * 1.8) * .55 * (1. - couv) * step(-1., fond + 11.) * bat; float ec = smoothstep(.50, 1.0, e + (gr - .5) * 1.05) ; ec *= .45 + .75 * smoothstep(.30, .62, fin + ec * .3);
  float traine = smoothstep(.50, .62, gr) * smoothstep(.40, .75, fin) * exp(-max(0., x.y - bord(x.x)) * .16) * .55 * at; ec = clamp(ec + traine, 0., 1.);
  vec3 ce = vec3(.80, .84, .86) * (LS * .115 * (.35 + .65 * om) + ciel(vec3(0., 1., 0.), 6.) * 1.5 + ciel(vec3(-.9, .3, .1), 6.) * .25) * (1. - .72 * couv); c = mix(c, ce, ec); float br = 1. - exp(-vL * .0032); c = mix(c, ciel(normalize(vec3(-V.x, .014, -V.z)), 2.5), br * .92);
  float al = max(max(1. - dot(abs3, vec3(.33)) * (1. - F) * .85, ec), couv); o = vec4(c, clamp(al, 0., 1.)); }`;
  /* embruns : gerbes sans mémoire, lancées quand la crête atteint la roche */
  const GERBE_V = () => HEAD + COMMUN() + `uniform mat4 uVP; uniform vec4 uG[20]; uniform vec2 uPix; uniform float uK; out float vA; out vec2 vB; out float vO; float h(float x){ return fract(sin(x * 78.233) * 43758.5453); }
void main(){ int b = gl_InstanceID / 90, i = gl_InstanceID % 90, k = gl_VertexID; vec4 g = uG[b]; float s = float(gl_InstanceID); vec2 D0 = vec2(.16, -.987); float kk = 6.2831853 / 21., w = sqrt(9.81 * kk), per = 6.2831853 / w; float ph = (dot(D0, g.xz) * kk - w * uT) / 6.2831853; float age = (fract(-ph + .25 + .04 * g.w) ) * per - h(s) * .28; float force = .55 + .6 * h(floor(-ph + .25 + .04 * g.w) + g.w * 3.1); force *= g.y;
  vec3 v0 = vec3((h(s + 1.) - .5) * 3.4, (3.2 + 6.4 * h(s + 2.) * h(s + 5.)) * force, .5 + 1.9 * h(s + 3.)); vec3 p = vec3(g.x + (h(s + 4.) - .5) * 2.4, .2, g.z) + v0 * age * exp(-age * .22); p.y -= 4.9 * age * age * .80; p.x += .5 * age * age * .3; vec4 q = uVP * vec4(p, 1.); vA = age < 0. || p.y < -.2 ? 0. : smoothstep(0., .08, age) * (1. - smoothstep(.7, 2.1, age)) * (i % 3 == 0 ? .055 : .60); float r = (i % 3 == 0 ? .22 + .60 * age : .022 + .045 * h(s + 6.)) * uK / q.w; r = max(r, .8); vB = vec2(k & 1, k >> 1) * 2. - 1.; vO = i % 3 == 0 ? 1. : 0.; gl_Position = vA <= 0. ? vec4(2.) : q + vec4(vB * r * uPix * q.w, 0., 0.); }`;
  const GERBE_F = () => HEAD + COMMUN() + `in float vA; in vec2 vB; in float vO; out vec4 o; void main(){ float d = dot(vB, vB); if (d > 1.) discard; float a = vA * (vO > .5 ? (1. - d) * (1. - d) : 1. - d * d); vec3 c = LS * .13 + ciel(vec3(0., 1., 0.), 6.) * 1.3; o = vec4(c * a, a); }`;
  const FOND_F = () => HEAD + COMMUN() + `in vec2 vUv; out vec4 o; uniform vec3 uD, uX, uY; uniform vec2 uTan; uniform float uDec; void main(){ vec2 q = vUv * 2. - 1.; vec3 d = normalize(uD + uX * q.x * uTan.x + uY * (q.y - uDec) * uTan.y); o = vec4(ciel(vec3(d.x, max(d.y, .013), d.z), .4), 1.); }`;
  const PROF_F = HEAD + `in vec3 vP; in vec3 vN; in vec4 vE; out vec4 o; void main(){ o = vec4(gl_FragCoord.z, 0., 0., 1.); }`;
  const HAUT_F = HEAD + `in vec3 vP; in vec3 vN; in vec4 vE; out vec4 o; void main(){ o = vec4(vP.y, 0., 0., 1.); }`;

  const DEPARTS = [
    { id: 'falaise', nom: 'La falaise des orgues', phrase: 'Des colonnes par milliers, et la mer qui les dégage.', o: { pluie: 0.45, largeur: 1.45, penche: 0.5 }, age: 2, vue: { cible: [-4.5, 9.0, 0], dist: 72, azimut: -0.50, elev: 0.085 } },
    { id: 'naissance', nom: 'La roche qui se fend', phrase: 'Le froid entre par le haut et par le bas ; les fissures le suivent.', o: { pluie: 0.45, largeur: 1.45, penche: 0.5 }, age: 0.10, joue: true, vue: { cible: [-2, 8, 4], dist: 74, azimut: -0.42, elev: 0.16 } },
    { id: 'chaussee', nom: 'La chaussée', phrase: 'Vu de haut : des dalles à cinq, six ou sept côtés.', o: { pluie: 0.25, largeur: 1.25, penche: 0.2 }, age: 2, vue: { cible: [-3, 1.5, 6.5], dist: 30, azimut: -0.25, elev: 0.72 } },
    { id: 'grotte', nom: 'La grotte marine', phrase: 'La houle a creusé sous les colonnes.', o: { pluie: 0.45, largeur: 1.3, penche: 0.35 }, age: 2, vue: { cible: [7.0, 4.2, -2], dist: 36, azimut: -0.10, elev: 0.05 } },
    { id: 'pluie', nom: 'La lave sous la pluie', phrase: 'L’eau refroidit vite : des colonnes fines, tordues, au-dessus des grandes.', o: { pluie: 1, largeur: 1.6, penche: 1 }, age: 2, vue: { cible: [-2, 9, 0], dist: 64, azimut: -0.5, elev: 0.10 } },
  ];

  const sources = () => {
    const A = ['aP', 'aN', 'aE'], C = { programme: (...a) => a }, V = IL.vueB;
    return { roche: C.programme(ROCHE_V, ROCHE_F(), 'orgues roche', A), prof: C.programme(ROCHE_V, PROF_F, 'orgues ombre', A), haut: C.programme(ROCHE_V, HAUT_F, 'orgues hauteurs', A), herbe: C.programme(HERBE_V, HERBE_F(), 'orgues herbe'), mer: C.programme(MER_V(), MER_F(), 'orgues mer'), gerbe: C.programme(GERBE_V(), GERBE_F(), 'orgues embruns'), fond: C.programme(null, FOND_F(), 'orgues ciel'), fxaa: C.programme(null, V.FXAA, 'fxaa'),
        ciel: C.programme(null, V.CIEL().replace(/const vec3 SOL = vec3\([^)]*\);/, 'const vec3 SOL = ' + v3(SOLEIL) + ';').replace(/float r1 = ile\(a, [^,]+,/, 'float r1 = ile(a, -.98,').replace(/r2 = ile\(a, [^,]+,/, 'r2 = ile(a, -1.30,').replace(/fx = a - \.035/, 'fx = a + .98'), 'orgues panorama') };
  };
  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: 1.8e6 }), canvas = toile.canvas, V = IL.vueB;
    const R = { depart: 'falaise', pluie: 0.45, largeur: 1.45, penche: 0.5, age: 2, houle: 1, joue: false };
    const cam = { cible: [-1.5, 6.2, 0], dist: 38, azimut: -0.42, elev: 0.115, fov: 0.62, decale: 0 };
    let but = null, zoom = 1, C, gl, P, T, tx, M = null, roche = null, herbe = null, etages = null, taille = { w: 2, h: 2, k: 1 }, css = [390, 844], dort = false, enPause = false, temps = 0, faire = 0, erosionFaite = -1, vao = null, ombre = null, haut = null, gerbes = new Float32Array(80);

    function monter() { C = window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'orgues', restaure() { etages = null; roche = herbe = vao = ombre = haut = null; erosionFaite = -1; construire(); } }); if (!C) throw new Error('WebGL 2 absent'); construire(); }
    function construire() {
      gl = C.gl;
      P = {}; const so = sources(); for (const k in so) P[k] = C.programme(...so[k]);
      T = window.TIRAGE.creer(C, { niveaux: 6 }); vao = gl.createVertexArray();
      tx = { ciel: C.cible(2048, 1024, { format: 'rgba16f', repete: true }), basalte: C.texture(1, 1, { donnees: new Uint8Array([110, 110, 112, 255]) }), temp: C.texture(128, 1, { format: 'rgba16f', donnees: new Float32Array(512) }) };
      C.passe(P.ciel, tx.ciel, {}); gl.bindTexture(gl.TEXTURE_2D, tx.ciel.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      IL.chargerB('basalte').then((im) => { if (C && !C.perdu) { C.liberer(tx.basalte); tx.basalte = C.texture(0, 0, { source: im, repete: true, mip: true, aniso: true }); pose = ''; } }).catch(() => {});
      if (M) mailler(true);
    }
    function maille(donnees, attrs) { const v = gl.createVertexArray(), b = gl.createBuffer(), n = attrs.reduce((a, c) => a + c, 0); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW); let o = 0; attrs.forEach((k, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, n * 4, o * 4); o += k; }); gl.bindVertexArray(null); return { v, b, n: donnees.length / n }; }
    const jeter = (m) => { if (m && gl) { gl.deleteVertexArray(m.v); gl.deleteBuffer(m.b); } };
    function neuf() { M = modele({ pluie: R.pluie, largeur: R.largeur, penche: R.penche, graine: 5 }); erosionFaite = -1; mailler(true); }
    const erosion = () => borne(R.age - 1, 0, 1);
    function mailler(force) {
      const e = Math.round(erosion() * 24) / 24; if (!force && e === erosionFaite) return; erosionFaite = e; jeter(roche); roche = maille(M.maille(e), [3, 3, 4]);
      if (!herbe) { const v = [], nx = 110, nz = 50, f = (i, j) => { const x = -36 + i / nx * 78, d = -0.6 + j / nz * 26, z = M.bord(x) - d * (x < -13 || x > 21 ? 1.9 : 1.05); const y = HAUT + 0.12 + 0.75 * doux(0, 5, d) + 1.7 * N.bruit(3).fbm(x * 0.09 + 5, z * 0.09 + 5, 3) * doux(1, 9, d); return [x, y, z, d]; }; const br = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) br.push(f(i, j)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = br[j * (nx + 1) + i], b = br[j * (nx + 1) + i + 1], c = br[(j + 1) * (nx + 1) + i], d = br[(j + 1) * (nx + 1) + i + 1]; v.push(...a, ...b, ...c, ...b, ...d, ...c); } herbe = maille(new Float32Array(v), [4]); }
      // carte des hauteurs vue de dessus, et carte d'ombre du Soleil : cuites une fois par forme
      if (!haut) haut = C.cible(512, 384, { format: 'r16f', profondeur: true }); if (!ombre) ombre = C.cible(1536, 1536, { format: 'r32f', filtre: 'proche', profondeur: true });
      const tirer = (p, m) => { gl.bindVertexArray(roche.v); C.utiliser(p, { uVP: m }); gl.drawArrays(gl.TRIANGLES, 0, roche.n); };
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      C.versCible(haut); gl.clearColor(-12, 0, 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const o = new Float32Array(16); o[0] = 2 / 84; o[12] = -4 / 84; o[9] = 2 / 60; o[13] = 12 / 60; o[6] = -2 / 60; o[14] = 0; o[15] = 1; tirer(P.haut, o);
      const c = N.mat.viser([SOLEIL[0] * 70 + 2, SOLEIL[1] * 70 + 6, SOLEIL[2] * 70 - 4], [2, 6, -4]), ort = new Float32Array(16); ort[0] = 1 / 32; ort[5] = 1 / 27; ort[10] = -2 / 150;  ort[14] = -1.09; ort[15] = 1; ombre.m = N.mat.mul(ort, c); pose = '';
      C.versCible(ombre); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); tirer(P.prof, ombre.m); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
      // où la houle frappe : points du rivage régulièrement espacés
      const r = N.alea(9); for (let i = 0; i < 20; i++) { const x = -20 + i * 2.05 + (r() - .5) * 1.4; gerbes.set([x, 0.55 + 0.75 * r(), M.bord(x) + 0.4 + (x < -13 || x > 21 ? 2 : 0) + 5.5 * r() * r(), i], i * 4); }
    }
    function appliquer(id) { const d = DEPARTS.find((x) => x.id === id); if (!d) return; const m = M && R.pluie === d.o.pluie && R.largeur === d.o.largeur && R.penche === d.o.penche; Object.assign(R, d.o, { depart: id, age: d.age, joue: !!d.joue }); if (!m) neuf(); else mailler(); but = d.vue; zoom = 1; if (!etages) { Object.assign(cam, { cible: d.vue.cible.slice(), azimut: d.vue.azimut, elev: d.vue.elev }); cam.base = d.vue.dist; but = null; } ctx.emettre('neuf'); ctx.emettre('reglages'); }
    function tampons(w, h) { if (etages && etages.w === w && etages.h === h) return; if (etages) { C.liberer(etages.scene); C.liberer(etages.fixe); C.liberer(etages.ldr); } T.taille(w, h); pose = ''; etages = { w, h, scene: T.scene({ profondeur: true }), fixe: T.scene({ profondeur: true }), ldr: C.cible(w, h, { format: 'rgba8' }) }; }
    function cadrer(w, h) { const a = w / h, m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }; cam.dist = cam.base * (a < 1 ? 1.02 + 0.32 * (1 - a) : 0.82) / zoom; cam.decale = (m.bas - m.haut) / css[1] * 0.6 + (a < 1 ? 0.04 : 0); const c = N.camera(cam, a); c.oeil[1] < 1.2 && (cam.elev += 0.0); return c; }
    let pose = '', fixes = 0;
    function dessiner(w, h, sortie, k, entier) {
      const c = cadrer(w, h), an = R.age < 1 ? M.fin * R.age * R.age : M.fin, f = M.fronts(an), chaud = 1 - doux(0.92, 1.12, R.age), com = { uCiel: tx.ciel, uOmbre: ombre, uHaut: haut, uSoleil: ombre.m, uT: temps, uHoule: R.houle, uOeil: c.oeil, uVP: c.vp };
      if (chaud > 0) { const d = new Float32Array(512); for (let i = 0; i < 128; i++) d[i * 4] = M.temperature(SOL + (i + .5) / 128 * (HAUT - SOL), an * (R.age < 1 ? 1 : 1 + (R.age - 1) * 9)); C.envoyer(tx.temp, d); }
      const ici = [w, h, cam.azimut, cam.elev, cam.dist, cam.decale, ...cam.cible, erosionFaite, R.age].map((v) => v.toFixed(4)).join(); fixes = ici === pose && !entier ? fixes + 1 : 0; pose = entier ? '' : ici;
      if (fixes % 4 === 0) { const F = etages.fixe;
        C.passe(P.fond, F, Object.assign({ uD: c.avant, uX: c.droite, uY: c.haut, uTan: c.tan, uDec: c.decale }, com));
        C.versCible(F); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
        C.utiliser(P.roche, Object.assign({ uBasalte: tx.basalte, uTemp: tx.temp, uMode: chaud, uMousse: doux(1.5, 2, R.age), uFronts: [f.bas, f.haut, 0, 0] }, com)); gl.bindVertexArray(roche.v); gl.drawArrays(gl.TRIANGLES, 0, roche.n);
        if (R.age > 1.35) { C.utiliser(P.herbe, com); gl.bindVertexArray(herbe.v); gl.drawArrays(gl.TRIANGLES, 0, herbe.n); } }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, etages.fixe.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, etages.scene.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); C.versCible(etages.scene); gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(vao); C.melange('alpha'); const nm = { eco: 64, normal: 92, beau: 140 }[ctx.qualite.niveau] || 92, n = [nm, nm]; C.utiliser(P.mer, Object.assign({ uN: n, uPl: [c.oeil[0] * 0.6 - 2, c.oeil[2] * 0.6, 7000, 7000], uMode: chaud }, com)); gl.drawArrays(gl.TRIANGLES, 0, n[0] * n[1] * 6);
      if (R.houle > 0.05 && R.age > 1.4) { gl.depthMask(false); C.melange('premult'); C.utiliser(P.gerbe, Object.assign({ uPix: [2 / w, 2 / h], uK: h / (2 * c.tan[1]) }, com)); gl.uniform4fv(P.gerbe.u.uG, gerbes); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 20 * 90); }
      gl.depthMask(true); gl.disable(gl.DEPTH_TEST); C.melange(null); gl.bindVertexArray(null);
      T.composer(etages.scene, etages.ldr, { courbe: 'aces', expo: 0.86, halo: 0.5, seuil: [1.1, 3], vignette: 0.40, t: temps }); C.passe(P.fxaa, sortie, { uT: etages.ldr, uTx: [1 / w, 1 / h] });
    }
    const orb = N.orbite(hote, new Proxy(cam, { set(o, k, v) { if (k === 'dist') { zoom = borne(zoom * o.dist / v, 0.5, 4); return true; } o[k] = v; but = null; return true; } }), { elev: [0.03, 1.25], dist: [6, 160] });

    cam.base = 38; monter(); appliquer('falaise');
    const inst = {
      taille(l, h, dpr) { css = [l, h]; taille = toile.tailler(l, h, dpr, ctx.qualite.echelle); if (!C.perdu) tampons(taille.w, taille.h); },
      image(t, dt) { if (dort || !C || C.perdu) return; tampons(taille.w, taille.h); if (!enPause) temps += dt;
        if (but) { const a = 1 - Math.exp(-dt * 2.2); for (let i = 0; i < 3; i++) cam.cible[i] += (but.cible[i] - cam.cible[i]) * a; cam.azimut += (but.azimut - cam.azimut) * a; cam.elev += (but.elev - cam.elev) * a; cam.base += (but.dist - cam.base) * a; if (Math.abs(but.dist - cam.base) + Math.abs(but.azimut - cam.azimut) * 20 < 0.05) but = null; }
        if (R.joue && !enPause) { R.age = Math.min(2, R.age + dt * (R.age < 1 ? 0.045 : 0.075)); if (R.age >= 2) { R.joue = false; ctx.emettre('reglages'); } mailler(); }
        dessiner(taille.w, taille.h, null, taille.k); if (ctx.son.ambiance) ctx.son.ambiance('mer', enPause ? 0 : 0.5); },
      pause(o) { enPause = !!o; }, enPause: () => enPause,
      regler(cle, v) { if (cle === 'age') { R.age = v; R.joue = false; mailler(); } else if (cle === 'pluie' || cle === 'largeur' || cle === 'penche') { R[cle] = v; clearTimeout(faire); faire = setTimeout(() => { if (C && !C.perdu) neuf(); }, 180); } else if (cle in R) R[cle] = v; },
      reglages() { const c = (cle, nom, min, max, pas, valeur, groupe, unite) => ({ cle, nom, type: 'curseur', min, max, pas, valeur, groupe, unite }); return [c('age', 'De la lave à la falaise', 0.02, 2, 0.01, R.age, 'principal'), c('largeur', 'Largeur des colonnes', 0.9, 2.6, 0.05, R.largeur, 'principal', 'm'), c('pluie', 'Pluie sur la lave', 0, 1, 0.05, R.pluie, 'principal'), c('penche', 'Colonnes penchées', 0, 1.5, 0.05, R.penche, 'avance'), c('houle', 'Force de la mer', 0, 1.8, 0.1, R.houle, 'vue'), { cle: 'joue', nom: 'Laisser le temps passer', type: 'bascule', valeur: R.joue, groupe: 'temps' }]; },
      prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase })), appliquer,
      legende: () => { if (R.age < 1) { const a = M.fin * R.age * R.age; return 'La coulée refroidit depuis ' + (a < 0.95 ? Math.max(1, Math.round(a * 12)) + ' mois' : a.toFixed(1).replace('.', ',') + ' ans') + '. Modèle approché'; } if (R.age < 1.98) return 'La mer dégage les colonnes, en milliers d’années. Modèle approché'; const g = M.regularite(); return 'Colonnes à six côtés : ' + Math.round(g.depart * 100) + ' % au pied, ' + Math.round(g.fin * 100) + ' % plus haut. Modèle approché'; },
      etat: () => ({ v: 1, banc: 'orgues', R: Object.assign({}, R), cam: { cible: cam.cible.slice(), base: cam.base, azimut: cam.azimut, elev: cam.elev, zoom } }),
      restaurer(e) { if (!e || !e.R) return; Object.assign(R, e.R); if (e.cam) { cam.cible = e.cam.cible.slice(); cam.base = e.cam.base; cam.azimut = e.cam.azimut; cam.elev = e.cam.elev; zoom = e.cam.zoom; but = null; } neuf(); ctx.emettre('neuf'); ctx.emettre('reglages'); },
      actif(o) { dort = !o; },
      async photo(l) { const w0 = taille.w, h0 = taille.h, w = Math.min(l || 2048, C.caps.maxTexture), h = Math.round(w * h0 / w0), c0 = document.createElement('canvas'); c0.width = w; c0.height = h; tampons(w, h); const s = C.cible(w, h, { format: 'rgba8' }); dessiner(w, h, s, taille.k * w / w0, true); const d = C.lire(s), im = new ImageData(w, h); for (let y = 0; y < h; y++) im.data.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c0.getContext('2d').putImageData(im, 0, 0); C.liberer(s); tampons(w0, h0); return c0; },
      detruire() { orb.retirer(); clearTimeout(faire); if (C) { jeter(roche); jeter(herbe); C.toutLiberer(); const x = gl.getExtension('WEBGL_lose_context'); C.perdu = true; if (C.garde && C.garde.detruire) C.garde.detruire(); x && x.loseContext(); } canvas.remove(); C = null; },
      get gl() { return C; }, get camera() { return cam; }, get zoom() { return zoom; }, get modele() { return M; }, regard(v) { but = null; if (v.cible) cam.cible = v.cible.slice(); if (v.dist) cam.base = v.dist; if (v.azimut != null) cam.azimut = v.azimut; if (v.elev != null) cam.elev = v.elev; zoom = v.zoom || 1; }, arriver() { if (but) { cam.cible = but.cible.slice(); cam.azimut = but.azimut; cam.elev = but.elev; cam.base = but.dist; but = null; } },
      get sommets() { return roche ? roche.n : 0; },
    };
    return inst;
  }
  IL.bancs.orgues = { id: 'orgues', nom: 'Le palais des orgues', phrase: 'La lave refroidit, se fend en colonnes, et la mer les découvre.', creer, contexte: { depth: false, alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false },
    programmes: () => Object.values(sources()).concat(IL.noyau.tirages()) };
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
