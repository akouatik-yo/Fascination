/* La peau du ciel · le lieu « géantes » : deux baguettes, une ficelle, une nappe de film qu'on étire en tunnel.
   Deux doigts : chacun tient une baguette ; les écarter ouvre la nappe, bouger la main étire le tunnel, les rapprocher le referme.
   Un seul doigt : la nappe s'ouvre sous lui, tirer étire, lâcher referme. Fermé, le tunnel se pince, s'arrondit et part en tremblant (il devient une bulle de BU.bulles).
   Toucher bref : crève la géante touchée. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {}, T = BU.temps; BU.lieux = BU.lieux || {};
  const NI = 40, NJ = 40, WMAX = 14, FIL = 23, LMAX = 62, PI2 = 6.2831853;
  const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let cam = null, C = null, tex = null, forme = 0.43, tVrai = 0, t = 0, dit = 0; const doigts = new Map();
  /* la main : milieu des bouts de baguettes, écart, direction du tunnel */
  const M = { p: [0, 9, 0], but: [0, 9, 0], v: [0, 0, 0], w: 0, bw: 0, n: [-0.75, 0.05, -0.66], cote: null, tenue: false, trempe: 1 };
  let sec = [], corps = []; const G = new Float32Array((NI + 1) * NJ * 9);
  const cos = [], sin = []; for (let j = 0; j < NJ; j++) { cos.push(Math.cos(j / NJ * PI2)); sin.push(Math.sin(j / NJ * PI2)); }
  const fleche = (w) => Math.sqrt(Math.max(0.01, (FIL * FIL - w * w) * 3 / 16));
  /* boucle de ficelle dans son plan : x le long des baguettes, y vers le haut ; origine au milieu de la nappe */
  const boucle = (j, w, H) => { const s = sin[j], y = s >= 0 ? -0.05 * w * s - 0.02 * w * s * s : H * s * (0.86 + 0.14 * -s); return [w / 2 * cos[j], y + H * 0.42]; };
  const aire = (w) => 0.60 * w * fleche(w), rayonBoucle = (w) => Math.sqrt(Math.max(0.0004, aire(w)) / Math.PI);
  const repereMain = () => {
    const n = M.n; let c = M.cote ? norme([M.cote[0] - n[0] * pt(M.cote, n) * 0.0, M.cote[1], M.cote[2]]) : norme(croix([0, 1, 0], n)); if (!M.cote && c[0] < 0) c = c.map((v) => -v);
    let h = [0, 1, 0]; const k = pt(h, c); h = norme([-c[0] * k, 1 - c[1] * k, -c[2] * k]); return { c, h };
  };
  const centreMain = () => { const { h } = repereMain(), H = fleche(M.w) * 0.42; return M.p.map((v, i) => v - h[i] * H); };
  const auPlan = (x, y, z) => { const d = BU.rendu.rayon(C, x / BU.ecran.l, y / BU.ecran.h), k = (z - C.o[2]) / d[2]; return C.o.map((v, i) => v + d[i] * k); };

  const longueur = () => { let l = 0; for (let i = 1; i < sec.length; i++) l += Math.hypot(sec[i].p[0] - sec[i - 1].p[0], sec[i].p[1] - sec[i - 1].p[1], sec[i].p[2] - sec[i - 1].p[2]); return l; };
  const souvrir = () => { const { c, h } = repereMain(), p = centreMain(); sec = [0, 1].map(() => ({ p: p.slice(), R: rayonBoucle(M.w), s: 0, c, h, w: M.w })); };
  /* grille d'un tunnel (ou de la simple nappe) : NI+1 anneaux répartis sur la longueur, bout arrondi */
  const mailler = (X) => {
    const n = sec.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(sec[i].p[0] - sec[i - 1].p[0], sec[i].p[1] - sec[i - 1].p[1], sec[i].p[2] - sec[i - 1].p[2])); const Lg = S[n - 1], bout = sec[n - 1];
    const Rf = Math.min(bout.R, 0.35 + Lg * 0.9), souffle = 0.6 + 0.35 * Math.sin(t * 1.3), axe = Lg > 0.5 ? norme([bout.p[0] - sec[Math.max(0, n - 4)].p[0], bout.p[1] - sec[Math.max(0, n - 4)].p[1], bout.p[2] - sec[Math.max(0, n - 4)].p[2]]) : M.n; let k = 0;
    for (let i = 0; i <= NI; i++) {
      /* les anneaux se serrent vers le bout, là où la calotte se referme */
      const u = i / NI, tot = Lg + Rf * 0.95 * souffle, corpsPart = Math.max(0.0, Lg - 0.0), f = u < 0.68 ? u / 0.68 * corpsPart / tot : (corpsPart + (tot - corpsPart) * Math.sin((u - 0.68) / 0.32 * 1.5707963)) / tot, a = f * tot, fin = a > Lg ? (a - Lg) / (tot - Lg) : 0; const aa = Math.min(a, Lg);
      while (k < n - 2 && S[k + 1] < aa) k++; const A = sec[k], B = sec[Math.min(n - 1, k + 1)], q = S[k + 1] > S[k] ? BU.borne((aa - S[k]) / (S[k + 1] - S[k]), 0, 1) : 0, m = (x, y) => x + (y - x) * q;
      const on = Math.min(1, aa / 9), ph = aa * 0.24 - t * 2.6, on1 = on * (0.5 * Math.sin(ph) + 0.3 * Math.sin(ph * 1.7 + 1)), on2 = on * 0.45 * Math.sin(ph * 0.8 + 2), gon = 1 + on * 0.075 * Math.sin(aa * 0.42 - t * 3.3), re = Math.sqrt(Math.max(0, 1 - fin * fin));
      const cx = m(A.p[0], B.p[0]) + (a - aa) * axe[0], cy = m(A.p[1], B.p[1]) + (a - aa) * axe[1] + on1, cz = m(A.p[2], B.p[2]) + (a - aa) * axe[2] + on2, R = m(A.R, B.R) * gon * re, s = m(A.s, B.s), w = m(A.w, B.w), H = fleche(w);
      const c0 = m(A.c[0], B.c[0]), c1 = m(A.c[1], B.c[1]), c2 = m(A.c[2], B.c[2]), h0 = m(A.h[0], B.h[0]), h1 = m(A.h[1], B.h[1]), h2 = m(A.h[2], B.h[2]), y = 1 - 2 * f, rr = Math.sqrt(Math.max(0, 1 - y * y));
      for (let j = 0; j < NJ; j++) { const b = boucle(j, w, H), x = (b[0] * (1 - s)) * re + cos[j] * R * s, yy = (b[1] * (1 - s)) * re + sin[j] * R * s, o = (i * NJ + j) * 9; X[o] = cx + c0 * x + h0 * yy; X[o + 1] = cy + c1 * x + h1 * yy; X[o + 2] = cz + c2 * x + h2 * yy; X[o + 6] = c0 * cos[j] * rr + h0 * sin[j] * rr - M.n[0] * y; X[o + 7] = c1 * cos[j] * rr + h1 * sin[j] * rr - M.n[1] * y; X[o + 8] = c2 * cos[j] * rr + h2 * sin[j] * rr - M.n[2] * y; }
    }
    return Lg;
  };
  /* fermé : le film quitte la ficelle ; chaque point rejoint en tremblant la sphère de même volume */
  const detacher = () => {
    const Lg = longueur(); if (sec.length < 3 || Lg < 2.5) { sec = []; M.trempe = 0; return false; }
    /* les anneaux du début se pincent */
    let S = 0; for (let i = 0; i < sec.length; i++) { if (i) S += Math.hypot(sec[i].p[0] - sec[i - 1].p[0], sec[i].p[1] - sec[i - 1].p[1], sec[i].p[2] - sec[i - 1].p[2]); const R = Math.max(2.2, sec[Math.min(sec.length - 1, 6)].R), k = BU.borne(S / (R * 1.3), 0, 1); sec[i].R = Math.max(sec[i].R, 0) * Math.sqrt(k * (2 - k)); sec[i].s = Math.max(sec[i].s, 1 - k * 0.6); }
    const X = new Float32Array(G.length); mailler(X); let V = 0; const c = [0, 0, 0]; let aireT = 0;
    const ce = []; for (let i = 0; i <= NI; i++) { const q = [0, 0, 0]; for (let j = 0; j < NJ; j++) for (let k = 0; k < 3; k++) q[k] += X[(i * NJ + j) * 9 + k] / NJ; let r = 0; for (let j = 0; j < NJ; j++) { const o = (i * NJ + j) * 9; r += Math.hypot(X[o] - q[0], X[o + 1] - q[1], X[o + 2] - q[2]) / NJ; } ce.push([q, r]); }
    for (let i = 1; i <= NI; i++) { const [a, ra] = ce[i - 1], [b, rb] = ce[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = Math.PI * l * (ra * ra + ra * rb + rb * rb) / 3; V += v; for (let k = 0; k < 3; k++) c[k] += v * (a[k] + b[k]) / 2; }
    const R = BU.borne(Math.cbrt(3 * V / 12.566), 2.2, 9.5); for (let k = 0; k < 3; k++) c[k] /= Math.max(V, 1e-3);
    const a0 = ce[2][0], a1 = ce[NI - 2][0], ax = norme([a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]]), e1 = norme(croix(ax, Math.abs(ax[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), D = new Float32Array((NI + 1) * NJ * 3), e2 = croix(e1, ax);
    /* cible : la même grille posée sur la sphère, alignée sur le premier rang de points pour ne pas se tordre */
    const mid = (NI >> 1) * NJ * 9, d0 = [X[mid] - ce[NI >> 1][0][0], X[mid + 1] - ce[NI >> 1][0][1], X[mid + 2] - ce[NI >> 1][0][2]], dq = [X[mid + 90] - ce[NI >> 1][0][0], X[mid + 91] - ce[NI >> 1][0][1], X[mid + 92] - ce[NI >> 1][0][2]], f0 = Math.atan2(pt(d0, e2), pt(d0, e1)), sens = pt(croix(d0, dq), croix(e1, e2)) >= 0 ? 1 : -1;
    for (let i = 0; i <= NI; i++) { const th = Math.PI * i / NI, ct = -Math.cos(th), st = Math.sin(th); for (let j = 0; j < NJ; j++) { const f = f0 + sens * j / NJ * PI2, o = (i * NJ + j) * 9, p = (i * NJ + j) * 3; for (let k = 0; k < 3; k++) { const u = ax[k] * ct + (e1[k] * Math.cos(f) + e2[k] * Math.sin(f)) * st; X[o + 6 + k] = u; D[p + k] = X[o + k] - c[k] - u * R; } } }
    const w = PI2 * BU.borne(1.05 * Math.pow(6 / R, 1.1), 0.6, 1.9); corps.push({ c, R, X, D, V: new Float32Array(D.length), w, v: [M.v[0] * 0.10 - M.n[0] * 1.5 + M.n[0] * 5, 3.2, -1], t: 0, y: 0 });
    M.trempe = 0; sec = []; BU.dire('detache', { r: R }); return true;
  };
  const crever = (b) => { const h = Math.random; const e = { x: b.c[0], y: b.c[1], z: b.c[2], r: b.R, vx: 0, vy: 0, vz: 0, Q: new Float64Array(6), Qa: new Float64Array(6), Qc: new Float64Array(6), Qca: new Float64Array(6), a: 0, b: 1, rot: 0, fixe: false }; const ev = BU.eclat.ajouter({ bulle: e, dir: [0, 0, 1], paire: null }, T.t + T.reste); ev.T = 0.03; void h; corps.splice(corps.indexOf(b), 1); BU.dire('eclat', { r: b.R, x: BU.borne(b.c[0] / 25, -1, 1), grande: true }); };

  const L = BU.lieux.geantes = {
    images: { bulleFond: 'images/fenetre.webp' }, kMax: 1.25, lMax: 1600,
    programmes() { BU.peau.programmes(); BU.rendu.programmes(); if (BU.habitees) BU.habitees.programmes(); },
    async preparer() { await BU.ciel(); BU.peau.ouvrir(); BU.rendu.ouvrir(); const im = BU.images.bulleFond; tex = BU.images.texture(im); forme = im.naturalHeight / im.naturalWidth; cam = BU.camera({ lacet: 0, tangage: 0.05, dist: 58, cible: [0, 6, 0], champ: 0.55, min: 40, max: 70, haut: 0.3, bas: -0.1 }); if (!BU.bulles.numero) BU.bulles.graine(9); },
    entrer() { const B = BU.bulles; B.vider(); B.evenements.length = 0; BU.eclat.vider(); sec = []; corps = []; Object.assign(M, { p: [3, 11, 0], but: [3, 11, 0], v: [0, 0, 0], w: 3, bw: 9, tenue: false, trempe: 1, n: norme([-0.75, 0.05, -0.66]), cote: null, seul: 0 }); BU.rendu.sansAnneau = true; BU.rendu.ajout = ajout; BU.rendu.poserFond(tex, forme); this.tailler(); },
    sortir() { doigts.clear(); BU.rendu.sansAnneau = false; BU.rendu.ajout = null; BU.bulles.vider(); BU.eclat.vider(); },
    tailler() { if (!cam) return; BU.rendu.tailler(BU.canevas.width, BU.canevas.height); C = BU.rendu.vue(cam, BU.canevas.width, BU.canevas.height); },
    simuler(dt) {
      t += dt; const deja = M.tenue; const B = BU.bulles, avant = M.p.slice(), D = [...doigts.values()].filter((q) => !q.fini);
      if (D.length >= 2) { const [a, b] = D[0].x < D[1].x ? [D[0], D[1]] : [D[1], D[0]], pa = auPlan(a.x, a.y, 0), pb = auPlan(b.x, b.y, 0); M.but = pa.map((v, i) => (v + pb[i]) / 2); const e = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); if (e > 6) M.ouvert = true; M.bw = Math.min(WMAX, Math.max(M.ouvert ? 0 : 3.2, e - 2)); const z = M.n[0] * -0.35; M.cote = norme([pb[0] - pa[0], pb[1] - pa[1], (z || 0.2) * e]); M.tenue = true; }
      else if (D.length === 1 && D[0].tenu) { M.but = auPlan(D[0].x, D[0].y, 0); M.but[1] += 3.5; M.bw = Math.min(WMAX, M.bw + dt * 26); if (M.bw < 3) M.bw = 3; M.cote = null; M.tenue = true; }
      else if (M.tenue) { M.tenue = false; M.bw = 0; M.cote = null; }
      /* prise : la ficelle vient d'abord au doigt sans film ; la nappe ne s'ouvre qu'arrivée, sinon le tunnel naît à l'envers et se ravale */
      if (M.tenue && !deja && longueur() < 5) { sec = []; M.approche = true; }
      if (!M.tenue) M.approche = false;
      M.trempe = Math.min(1, M.trempe + dt * 1.6);
      const k = 1 - Math.exp(-dt * (M.approche ? 30 : M.tenue ? 16 : 3)); for (let i = 0; i < 3; i++) M.p[i] += (M.but[i] - M.p[i]) * k; M.w += (M.bw - M.w) * (1 - Math.exp(-dt * 11));
      for (let i = 0; i < 3; i++) M.v[i] += ((M.p[i] - avant[i]) / dt - M.v[i]) * Math.min(1, dt * 12); const vi = Math.hypot(...M.v);
      /* le plan de la ficelle se met en travers du geste, un peu tourné vers nous */
      if (vi > 4) { const u = M.v.map((v) => -v / vi), n = norme([u[0] * 0.86, u[1] * 0.80, -0.52]), q = 1 - Math.exp(-dt * 5); M.n = norme(M.n.map((v, i) => v + (n[i] - v) * q)); }
      /* repos : la ficelle attend, ouverte, une nappe qui respire */
      if (!M.tenue && !sec.length && M.trempe >= 1) M.bw = 8.5; if (!M.tenue && !sec.length) { M.but[0] += (3 - M.but[0]) * dt; M.but[1] += (12 - M.but[1]) * dt; }
      if (M.approche && Math.hypot(M.but[0] - M.p[0], M.but[1] - M.p[1], M.but[2] - M.p[2]) < 1.5) { M.approche = false; M.v = [0, 0, 0]; }
      if (!sec.length && !M.approche && M.trempe >= 1 && M.w > 3) { souvrir(); BU.dire('trempe', {}); }
      if (sec.length) {
        const { c, h } = repereMain(), p = centreMain(), s0 = sec[0]; Object.assign(s0, { p, c, h, w: M.w, R: rayonBoucle(M.w), s: 0 });
        for (let i = 1; i < sec.length; i++) { const q = sec[i], air = [0.9 * Math.sin(t * 0.5 + i * 0.13) + 1.2, 0.8 * Math.sin(t * 0.7 + i * 0.2) + 0.5, 0.7 * Math.cos(t * 0.4 + i * 0.1)]; for (let a = 0; a < 3; a++) q.p[a] += air[a] * dt; q.s = Math.min(1, q.s + dt * 2.6 * (1.02 - q.s) + dt * 0.1); q.w += (Math.max(q.w, 6) - q.w) * dt; }
        /* la peau tire : rayons et axe se lissent */
        const N = sec.length; for (let i = 1; i < N - 1; i++) { const a = sec[i - 1], b = sec[i + 1], q = sec[i], z = Math.min(1, dt * 7); q.R += ((a.R + b.R) / 2 - q.R) * z * (i < 3 ? 0.35 : 1); for (let e = 0; e < 3; e++) { q.p[e] += ((a.p[e] + b.p[e]) / 2 - q.p[e]) * z; q.c[e] += ((a.c[e] + b.c[e]) / 2 - q.c[e]) * z; q.h[e] += ((a.h[e] + b.h[e]) / 2 - q.h[e]) * z; } }
        const d01 = Math.hypot(...sec[1].p.map((v, i) => v - p[i])); if (d01 > 1.25 && sec.length < 90) sec.splice(1, 0, { p: p.map((v, i) => v + (sec[1].p[i] - v) * 0.12), R: s0.R, s: 0.02, c: c.slice(), h: h.slice(), w: M.w }); else if (d01 < 0.35 && sec.length > 2) sec.splice(1, 1);
        /* le bout revient vers la ficelle quand on ne tire plus */
        const n = sec.length - 1, a = sec[n - 1], b = sec[n], l = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]), re = (M.bw < M.w - 1 ? 0 : M.tenue ? (vi > 2 ? 0.25 : 0.9) : 3.2) * dt; if (l > re) for (let e = 0; e < 3; e++) b.p[e] += (a.p[e] - b.p[e]) / l * re; else if (sec.length > 2) { sec.pop(); }
        const Lg = longueur(); if ((dit -= dt) <= 0 && vi > 6) { dit = 0.18; BU.dire('ficelle', { tension: BU.borne(vi / 60, 0.1, 1) }); }
        if (M.w < 1.6 || Lg > LMAX) { if (!detacher()) M.trempe = 0.3; }
      }
      for (const b of corps.slice()) {
        b.t += dt; const am = 0.55 + 0.05 * b.w, w2 = b.w * b.w; let m = 0; for (let i = 0; i < b.D.length; i++) { b.V[i] += (-w2 * b.D[i] - 2 * am * b.V[i]) * dt; b.D[i] += b.V[i] * dt; if (i % 37 === 0) m = Math.max(m, Math.hypot(b.D[i], b.V[i] / b.w)); }
        const kk = 1 - Math.exp(-dt / 1.1); const vent = [1.6 * Math.sin(t * 0.4 + b.R), 2.0 + 0.8 * Math.sin(t * 0.6), -1.5]; for (let i = 0; i < 3; i++) { b.v[i] += (vent[i] - b.v[i]) * kk; b.c[i] += b.v[i] * dt; } b.m = m;
        /* assez ronde : elle devient une bulle comme les autres */
        if (!b.b && (m < 0.045 * b.R || b.t > 9)) { b.b = B.creer(...b.c, b.R, { vie: 40 + Math.random() * 30, a: 60, b: 1, rot: 0, vrot: 0, age: 0 }); b.b.vx = b.v[0]; b.b.vy = b.v[1]; b.b.vz = b.v[2]; b.t2 = 0; B.secouer(b.b, 0.04); }
        if (b.b) { b.t2 += dt; b.c = [b.b.x, b.b.y, b.b.z]; if (b.t2 > 0.45) corps.splice(corps.indexOf(b), 1); }
      }
      B.pas(dt); for (const ev of B.evenements) if (ev.genre === 'eclat') { BU.eclat.ajouter(ev, T.t + dt); BU.dire('eclat', { r: ev.bulle.r, x: BU.borne(ev.bulle.x / 25, -1, 1), grande: ev.bulle.r > 5 }); } else if (ev.genre === 'accolade') BU.dire('accole', { r: ev.paire.b.r }); B.evenements.length = 0;
    },
    dessiner(dt, tv) { tVrai += dt; for (const d of doigts.values()) if (!d.fini && !d.tenu && (d.at = (d.at || 0) + dt) > 0.16) d.tenu = true; cam.avancer(Math.min(dt, 0.1)); this.tailler(); BU.peau.avancer(dt); BU.eclat.menage(T.t); BU.rendu.dessiner(C, T.reste / T.pas, T.t + T.reste, tVrai); },
    doigt(phase, d) {
      if (phase === 'pose') { d.tenu = false; d.at = 0; doigts.set(d.id, d); M.ouvert = false; if (doigts.size > 1) for (const q of doigts.values()) q.tenu = true; return; }
      if (phase === 'bouge') { if (Math.hypot(d.x - d.x0, d.y - d.y0) > 9) d.tenu = true; return; }
      doigts.delete(d.id); if (doigts.size) { M.bw = 0; M.tenue = false; M.cote = null; for (const q of doigts.values()) { q.fini = true; q.tenu = false; } }   /* une baguette lâchée : la ficelle se referme, l'autre doigt ne la rouvre pas */
      if (phase === 'leve' && d.duree < 320 && Math.hypot(d.x - d.x0, d.y - d.y0) < 10) { const B = BU.bulles, r = BU.rendu.rayon(C, d.x / BU.ecran.l, d.y / BU.ecran.h), v = B.viser(C.o, r); if (v) return B.eclater(v.b, v.n);
        for (const b of corps) { const o = C.o.map((q, i) => q - b.c[i]), h = pt(o, r); if (pt(o, o) - h * h < b.R * b.R * 1.1) return crever(b); } }
    },
    mesures: [{ nom: 'tunnel', faire() { M.tenue = true; doigts.set(-1, { x: BU.ecran.l * 0.3, y: BU.ecran.h * 0.4, tenu: true }); let i = 0; const f = () => { const d = doigts.get(-1); if (!d) return; d.x = BU.ecran.l * (0.3 + 0.5 * Math.min(1, i / 60)); if (++i < 170) requestAnimationFrame(f); else doigts.delete(-1); }; f(); } }, { nom: 'détachée', faire() { doigts.clear(); } }],
    essai: { M, get sec() { return sec; }, get corps() { return corps; }, get cam() { return cam; }, longueur }
  };
  const ajout = (C, tt, tv) => {
    const R = BU.rendu, gl = BU.gl; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const b of corps) { for (let i = 0, n = (NI + 1) * NJ; i < n; i++) { const o = i * 9, p = i * 3; for (let k = 0; k < 3; k++) { b.X[o + k] = b.c[k] + b.X[o + 6 + k] * b.R + b.D[p + k]; } } R.normales(b.X, NI, NJ); R.maille(C, b.X, NI, NJ, { t: tv, riche: 1 - BU.lisse(1.5, 5, b.t), alpha: b.b ? 1 - BU.lisse(0.05, 0.4, b.t2) : 1, a: 60, b: 1 }); }
    const { c, h } = repereMain(), H = fleche(M.w), p = centreMain(), fil = []; for (let j = 0; j < NJ; j++) { const b = boucle(j, Math.max(0.35, M.w), H); fil.push([0, 1, 2].map((k) => p[k] + c[k] * b[0] + h[k] * b[1])); }
    if (sec.length) { mailler(G); R.normales(G, NI, NJ); R.maille(C, G, NI, NJ, { t: tv, riche: 1, a: 60, b: 1 }); }
    const m = R.tube(fil, 0.085, 6, true), joindre = (q) => { const d = m.s.length / 9; for (const v of q.s) m.s.push(v); for (const v of q.id) m.id.push(v + d); };
    for (const s of [0, NJ >> 1]) { const q = fil[s], cote = s ? -1 : 1, main = [M.p[0] + c[0] * cote * (4 + M.w * 0.25) + 3, -24, 16], pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8 * 1.03 - 0.03; pts.push([0, 1, 2].map((k) => q[k] + (main[k] - q[k]) * u)); } joindre(R.tube(pts, (u) => 0.20 + 0.16 * u, 10, false)); }
    R.laiton(C, m);
  };
})(window);
