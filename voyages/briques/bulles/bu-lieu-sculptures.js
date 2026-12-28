/* La peau du ciel · le lieu « sculptures » : quatre armatures de laiton sur l'établi. On en touche une, elle vient devant ; glisser tourne
   autour ; tirer vers le bas la trempe (le film se retend et ruisselle) ; toucher un film le crève.
   Cadre : le doigt fait des tourbillons, tirer le laiton de côté l'incline. Anneaux : pincer ou tirer un anneau les écarte (rupture à 1,325 R).
   Cube : tirer un coin ; l'autre armature (hélice) au bouton. Deux bulles : le robinet ; pousser de l'une vers l'autre échange l'air. */
(function (racine) {
  'use strict';
  const BU = racine.BU, G = () => BU.sculptGeo, R = () => BU.sculptRendu, K = () => BU.sculptCadre;
  const borne = BU.borne, lisse = BU.lisse, PI = Math.PI;
  
  /* ---------------- matrices ---------------- */
  /* T · S · Rx(tangage) · Ry(lacet) · Rz(roulis) */
  const matrice = (p, dy) => {
    const cy = Math.cos(p.lacet), sy = Math.sin(p.lacet), cx = Math.cos(p.tangage), sx = Math.sin(p.tangage), cz = Math.cos(p.roulis || 0), sz = Math.sin(p.roulis || 0), s = p.s;
    const a = [cy * cz, sx * sy * cz + cx * sz, -cx * sy * cz + sx * sz], b = [-cy * sz, -sx * sy * sz + cx * cz, cx * sy * sz + sx * cz], c = [sy, -sx * cy, cx * cy];
    return new Float32Array([a[0] * s, a[1] * s, a[2] * s, 0, b[0] * s, b[1] * s, b[2] * s, 0, c[0] * s, c[1] * s, c[2] * s, 0, p.x, p.y + (dy || 0), p.z, 1]);
  };
  const monde = (M, v) => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]];
  const versLocal = (M, o, d) => {
    const s2 = M[0] * M[0] + M[1] * M[1] + M[2] * M[2], q = [o[0] - M[12], o[1] - M[13], o[2] - M[14]];
    const f = (v) => [(M[0] * v[0] + M[1] * v[1] + M[2] * v[2]) / s2, (M[4] * v[0] + M[5] * v[1] + M[6] * v[2]) / s2, (M[8] * v[0] + M[9] * v[1] + M[10] * v[2]) / s2];
    return { o: f(q), d: f(d) };
  };

  /* ---------------- état ---------------- */
  let C = null, t = 0, hasard = null, sel = -1, pieces = [];
  let trempe = null, tirage = 0, reculer = 0;
  const gouttes = [], rides = [], doigts = new Map();

  const dire = (n, d) => BU.dire(n, d);
  const coteX = (p) => (C ? borne(C.ecran(p)[0] * 2 - 1, -1, 1) : 0);

  /* ---- un film : une nappe et son état de rupture ---- */
  const film = (S, o) => Object.assign({ S, vivant: true, trou: null }, o || {});
  const creverFilm = (piece, f, point) => {
    if (!f.vivant || f.trou) return;
    const d = f.S.d; let max = 0; for (let i = 0; i < f.S.n; i++) max = Math.max(max, Math.hypot(d[11 * i + 6] - point[0], d[11 * i + 7] - point[1], d[11 * i + 8] - point[2]));
    f.trou = { c: point, r: 0.12, max: max + 0.9, v: Math.max(9, max / 0.28) };
    dire('percer', { aire: max * max * 2 });
  };
  /* le bourrelet avance ; il sème des gouttelettes sur son passage */
  const avancerTrou = (piece, f, dt) => {
    const T = f.trou; if (!T) return false; const r0 = T.r; T.r += T.v * dt * (0.45 + 0.55 * lisse(0, 1.5, T.r));
    const d = f.S.d, M = piece.M; let semees = 0;
    for (let k = 0; k < 90 && semees < 9; k++) {
      const i = (hasard() * f.S.n) | 0, x = d[11 * i + 6] - T.c[0], y = d[11 * i + 7] - T.c[1], z = d[11 * i + 8] - T.c[2], l = Math.hypot(x, y, z);
      if (l < r0 - 0.15 || l > T.r + 0.15 || l < 1e-3) continue; semees++;
      const p = monde(M, [d[11 * i], d[11 * i + 1], d[11 * i + 2]]), v = monde(M, [x / l, y / l, z / l]);
      const e = 7 + 9 * hasard(); semer(p, [(v[0] - M[12]) * e + (hasard() - 0.5) * 5, (v[1] - M[13]) * e + (hasard() - 0.3) * 6, (v[2] - M[14]) * e + (hasard() - 0.5) * 5], 0.035 + 0.075 * hasard() ** 3, 0.5 + hasard() * 0.8);
    }
    if (T.r >= T.max) { f.trou = null; f.vivant = false; return true; }
    return false;
  };
  const semer = (p, v, r, vie) => { if (gouttes.length < 260) gouttes.push({ p: p.slice(), v, r, vie, age: 0, chute: false }); };

  /* =============== 1. le cadre =============== */
  const cadre = () => {
    const a = 3.7, b = 4.7, nu = 32, nv = 40;
    const P = { id: 'cadre', hc: 6.9, demi: 4.2, haut: 5, pose: null, laiton: null, films: [], bas: [[-a, -b, 0], [a, -b, 0], [-a * 0.4, -b, 0], [a * 0.45, -b, 0], [0.1, -b, 0]] };
    P.construire = () => {
      const S = R().grille(nu, nv); const d = S.d;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, k = 11 * (j * (nu + 1) + i), x = -a + 2 * a * u, y = -b + 2 * b * v, z = 0.34 * Math.sin(PI * u) * Math.sin(PI * v);
        d.set([x, y, z, 0, 0, 1, x, y, 0, Math.pow(Math.max(Math.abs(2 * u - 1), Math.abs(2 * v - 1)), 3), 0], k);
      }
      S.normales(); P.films = [film(S, { champ: true })];
      const m = { s: [], id: [] }, r = 0.095;
      R().tube([[-a, b, 0], [a, b, 0]], r, 14, false, m); R().tube([[-a, -b, 0], [a, -b, 0]], r, 14, false, m);
      R().tube([[-a, -P.hc + 0.1, 0], [-a, b, 0]], r * 1.1, 14, false, m); R().tube([[a, -P.hc + 0.1, 0], [a, b, 0]], r * 1.1, 14, false, m);
      for (const c of [[-a, b, 0], [a, b, 0], [-a, -b, 0], [a, -b, 0]]) R().boule(c, 0.2, m);
      P.laiton.poser(m);
    };
    P.reprendre = () => { P.films[0].vivant = true; P.films[0].trou = null; K().naitre(1 + (hasard() * 95 | 0)); };
    P.viser = (o, d) => { if (!P.films[0].vivant || Math.abs(d[2]) < 0.05) return null; let k = (0.2 - o[2]) / d[2]; const x = o[0] + d[0] * k, y = o[1] + d[1] * k; return Math.abs(x) < a - 0.1 && Math.abs(y) < b - 0.1 && k > 0 ? { f: P.films[0], p: [x, y, 0], k, u: (x + a) / (2 * a), v: (y + b) / (2 * b) } : null; };
    P.filmO = () => ({ champ: K().texture, cadre: [1 / (2 * a), 1 / (2 * b), 0.5, 0.5], ride: 0.05, doux: 0.6, lampe: 2.1, net: 0.22, age: K().age });
    P.fils = () => {};
    P.pieds = () => [[-a, 0], [a, 0]];
    return P;
  };

  /* =============== 2. les deux anneaux =============== */
  const anneaux = () => {
    const Ra = 3.7, bas = -3.3, N = 48, NT = 72;
    const P = { id: 'anneaux', hc: 6.3, demi: 4.4, haut: 4, films: [], H: 1.17 * Ra, Hv: 1.17 * Ra, vitH: 0, mode: 'tendu', m: null, v: null, td: 0, dernierSon: 0, bas: [] };
    for (let i = 0; i < 6; i++) { const f = i / 6 * 2 * PI + 0.5; P.bas.push([Math.cos(f) * Ra, bas, Math.sin(f) * Ra]); }
    const nappe = () => R().grille(NT, N);
    /* de la méridienne (r,y) à la surface de révolution ; dy : décalage */
    const tourner = (S, mer, dy) => {
      const n = mer.length / 2 - 1, d = S.d;
      for (let j = 0; j <= N; j++) {
        const q = j / N * n, i = Math.min(n - 1, q | 0), f = q - i, r = mer[2 * i] * (1 - f) + mer[2 * i + 2] * f, y = mer[2 * i + 1] * (1 - f) + mer[2 * i + 3] * f;
        let tr = mer[2 * i + 2] - mer[2 * i], ty = mer[2 * i + 3] - mer[2 * i + 1]; const l = Math.hypot(tr, ty) || 1; tr /= l; ty /= l;
        for (let k = 0; k <= NT; k++) {
          const a = k / NT * 2 * PI, c = Math.cos(a), s = Math.sin(a), o = 11 * (j * (NT + 1) + k);
          d[o] = r * c; d[o + 1] = y + dy; d[o + 2] = r * s; d[o + 3] = ty * c; d[o + 4] = -tr; d[o + 5] = ty * s;
          d[o + 6] = r * c; d[o + 7] = y + dy; d[o + 8] = r * s; d[o + 9] = Math.pow(Math.abs(2 * j / N - 1), 6) * 0.8; d[o + 10] = 0;
        }
      }
      S.sale = true;
    };
    const centre = () => bas + P.Hv / 2;
    let poseH = -1;
    P.laitonner = () => {
      const m = { s: [], id: [] }, haut = bas + P.Hv, cercle = (y) => Array.from({ length: 96 }, (_, i) => [Math.cos(i / 96 * 2 * PI) * Ra, y, Math.sin(i / 96 * 2 * PI) * Ra]);
      R().tube(cercle(bas), 0.1, 14, true, m); R().tube(cercle(haut), 0.1, 14, true, m);
      for (const a of [PI * 0.02, PI * 0.98, PI * 1.5]) {
        const x = Math.cos(a) * (Ra + 0.55), z = Math.sin(a) * (Ra + 0.55);
        R().tube([[x, -P.hc + 0.1, z], [x, 3.6, z]], 0.07, 10, false, m); R().boule([x, 3.6, z], 0.11, m);
        for (const y of [bas, haut]) { R().tube([[x, y, z], [Math.cos(a) * Ra, y, Math.sin(a) * Ra]], 0.055, 8, false, m); }
      }
      P.laiton.poser(m); poseH = P.Hv;
    };
    const mer = new Float64Array(2 * (N + 1));
    const tendre = () => {
      const c = G().col(Ra, Math.min(P.Hv, G().ECART_LIMITE * Ra)); G().meridienne(Ra, P.Hv, c, N, mer);
      /* le col tremble encore un instant après qu'on a bougé les anneaux */
      const w = borne(P.vitH * 0.05, -0.25, 0.25); if (w) for (let i = 0; i <= N; i++) mer[2 * i] *= 1 - w * Math.sin(PI * i / N);
      tourner(P.films[0].S, mer, centre());
    };
    P.construire = () => { const S = nappe(), D1 = nappe(), D2 = nappe(), B = R().grille(16, 12); P.films = [film(S), film(D1), film(D2), film(B)]; P.laitonner(); P.reprendre(); };
    P.reprendre = () => {
      P.H = Math.min(P.H, 1.25 * Ra); P.Hv = P.H; P.mode = P.H <= G().ECART_LIMITE * Ra ? 'tendu' : 'disques';
      P.films.forEach((f, i) => { f.trou = null; f.vivant = i === 0; }); tendre(); P.laitonner();
    };
    P.ecarter = (H) => { P.H = borne(H, 0.3 * Ra, 1.62 * Ra); };
    const rompre = () => {
      const n = P.m.length / 2 - 1; let ou = 1, min = 1e9; for (let i = 1; i < n; i++) if (P.m[2 * i] < min) { min = P.m[2 * i]; ou = i; }
      const moitie = (de, a) => { const o = new Float64Array(2 * 25); for (let i = 0; i <= 24; i++) { const q = de + (a - de) * i / 24, k = Math.min(n - 1, q | 0), f = q - k; o[2 * i] = P.m[2 * k] * (1 - f) + P.m[2 * k + 2] * f; o[2 * i + 1] = P.m[2 * k + 1] * (1 - f) + P.m[2 * k + 3] * f; } o[48] = 0.02; return o; };
      P.moities = [moitie(0, ou), moitie(n, ou)]; P.mode = 'disques'; P.td = 0; P.films[0].vivant = false; P.films[1].vivant = P.films[2].vivant = true;
      /* la goutte d'air pincée au col : une petite bulle satellite */
      P.sat = { x: 0, y: P.m[2 * ou + 1] + centre(), vy: 1.5, vx: (hasard() - 0.5) * 2, r: 0.42 }; P.films[3].vivant = true;
      for (let i = 0; i < 26; i++) { const a = hasard() * 2 * PI, p = monde(P.M, [Math.cos(a) * 0.2, P.sat.y + (hasard() - 0.5), Math.sin(a) * 0.2]); semer(p, [Math.cos(a) * 9 * hasard(), (hasard() - 0.4) * 14, Math.sin(a) * 9 * hasard()], 0.04 + 0.08 * hasard(), 0.9); }
      dire('percer', { aire: 40 });
    };
    P.simuler = (dt) => {
      const av = P.Hv;
      if (P.mode === 'tendu' || P.mode === 'disques') P.Hv += (P.H - P.Hv) * (1 - Math.exp(-14 * dt)); else P.Hv += (P.H - P.Hv) * (1 - Math.exp(-6 * dt));
      P.vitH += ((P.Hv - av) / dt - P.vitH) * (1 - Math.exp(-7 * dt)); if (Math.abs(P.vitH) < 0.02) P.vitH = 0;
      if (Math.abs(P.Hv - av) > 0.002 && (P.dernierSon -= dt) < 0 && P.films[0].vivant) { P.dernierSon = 0.12; dire('anneaux', { tension: borne(P.Hv / Ra / 1.3255, 0, 1) }); }
      if (P.mode === 'tendu' && P.films[0].vivant && !P.films[0].trou && P.Hv > G().ECART_LIMITE * Ra) {
        P.mode = 'col'; P.m = G().meridienne(Ra, G().ECART_LIMITE * Ra, G().col(Ra, G().ECART_LIMITE * Ra - 1e-4), N); P.v = new Float64Array(P.m.length); P.Hm = G().ECART_LIMITE * Ra;
      }
      if (P.mode === 'col') {
        const k = P.Hv / P.Hm; for (let i = 1; i < P.m.length; i += 2) P.m[i] *= k; P.Hm = P.Hv;
        const r = G().effondrer(P.m, P.v, Ra, dt);
        if (r.min < 0.075 * Ra) rompre(); else if (P.Hv < 1.28 * Ra) P.mode = 'tendu';
        else { tourner(P.films[0].S, P.m, centre()); }
      }
      if (P.mode === 'disques') {
        P.td += dt;
        if (P.moities) {
          const amp = Math.exp(-P.td / 0.22) * Math.cos(P.td * 13), ya = [-P.Hv / 2, P.Hv / 2], q = Math.exp(-P.td / 0.16);
          P.moities.forEach((h, s) => {
            const f = P.films[1 + s]; if (!f.vivant) return;
            const o = new Float64Array(h.length); for (let i = 0; i <= 24; i++) { const u = i / 24, rd = Math.max(0.02, Ra * (1 - u)); o[2 * i] = h[2 * i] * q + rd * (1 - q); o[2 * i + 1] = ya[s] + (h[2 * i + 1] - ya[s]) * amp; }
            tourner(f.S, o, centre());
          });
        }
        const S = P.sat;
        if (S && P.films[3].vivant) {
          S.vy = Math.max(-2.2, S.vy - 6 * dt); S.y += S.vy * dt; S.x += S.vx * dt;
          const d = P.films[3].S.d, ob = 1 + 0.18 * Math.exp(-P.td) * Math.sin(P.td * 24);
          for (let j = 0; j <= 12; j++) for (let k = 0; k <= 16; k++) { const th = j / 12 * PI, a = k / 16 * 2 * PI, nx = Math.sin(th) * Math.cos(a), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(a), o = 11 * (j * 17 + k), x = S.x + nx * S.r / ob, y = S.y + ny * S.r * ob, z = nz * S.r / ob; d.set([x, y, z, nx, ny, nz, x, y, z, 0, 0], o); }
          P.films[3].S.sale = true; if (S.y < -P.hc + 0.5) { P.films[3].vivant = false; dire('eclat', { r: S.r, x: coteX(monde(P.M, [S.x, S.y, 0])) }); }
        }
      } else if (P.mode === 'tendu' && P.films[0].vivant && !P.films[0].trou && (Math.abs(P.Hv - av) > 1e-4 || P.vitH)) tendre();
      if (Math.abs(P.Hv - poseH) > 0.004) P.laitonner();
    };
    P.viser = (o, d) => {
      let meilleur = null;
      for (const f of P.films) {
        if (!f.vivant || f.trou) continue; const h = viserNappe(f.S, o, d); if (h && (!meilleur || h.k < meilleur.k)) meilleur = { f, p: h.p, k: h.k };
      }
      return meilleur;
    };
    P.filmO = () => ({ bas: bas, haut: bas + P.Hv, ride: 0.035, doux: 0.55, lampe: 1.5, net: 0.4, ep: [130, 520, 0.22] });
    P.fils = () => {};
    P.anneauxY = () => [bas, bas + P.Hv];
    P.pieds = () => [0.02, 0.98, 1.5].map((f) => [Math.cos(f * PI) * (Ra + 0.55), Math.sin(f * PI) * (Ra + 0.55)]);
    P.Ra = Ra;
    return P;
  };

  /* lancer de rayon sur une nappe (au toucher seulement) */
  const viserNappe = (S, o, d) => {
    const P = S.d; let meilleur = null, I = S.indices;
    for (let t2 = 0; t2 < I.length; t2 += 3) {
      const a = 11 * I[t2], b = 11 * I[t2 + 1], c = 11 * I[t2 + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-9) continue;
      const tx = o[0] - P[a], ty = o[1] - P[a + 1], tz = o[2] - P[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
      const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
      const k = (vx * qx + vy * qy + vz * qz) / det; if (k <= 0 || (meilleur && k >= meilleur.k)) continue;
      const w = 1 - u - v; meilleur = { k, p: [w * P[a + 6] + u * P[b + 6] + v * P[c + 6], w * P[a + 7] + u * P[b + 7] + v * P[c + 7], w * P[a + 8] + u * P[b + 8] + v * P[c + 8]] };
    }
    return meilleur;
  };

  /* =============== 3. le cube et l'hélice =============== */
  const cube = () => {
    const a = 3.6, n = 10, PIED = 2.0;
    const P = { id: 'cube', hc: a + PIED, demi: 4.2, haut: 4, films: [], forme: 'cube', agite: 0, M3: null, repos: null, tire: -1, ht: 8.6, htv: 8.6, fils3: null, bas: [] };
    const coins = () => P.M3.coins;
    P.bas = [[-a, -a, -a], [a, -a, -a], [-a, -a, a], [a, -a, a], [0, -a, a]];
    P.laitonner = () => {
      const m = { s: [], id: [] };
      if (P.forme === 'cube') {
        const c = coins();
        for (const [i, j] of P.M3.aretes) R().tube([c[i], c[j]], 0.075, 12, false, m);
        c.forEach((q) => R().boule(q, 0.17, m));
        for (const i of [0, 1, 4, 5]) { R().tube([c[i], [c[i][0], -P.hc + 0.1, c[i][2]]], 0.075, 12, false, m); }
      } else {
        const H = P.htv, r = 3.1;
        for (const s of [1, -1]) { const l = []; for (let i = 0; i <= 80; i++) { const u = i / 80, an = u * 2 * PI * 1.25, y = -H / 2 + H * u; l.push([s * r * Math.cos(an), y, s * r * Math.sin(an)]); } R().tube(l, 0.085, 12, false, m); R().boule(l[0], 0.15, m); R().boule(l[80], 0.15, m); }
        for (const [y, an] of [[-H / 2, 0], [H / 2, 2.5 * PI]]) R().tube([[-r * Math.cos(an), y, -r * Math.sin(an)], [r * Math.cos(an), y, r * Math.sin(an)]], 0.07, 10, false, m);
        R().tube([[0, -H / 2, 0], [0, -P.hc + 0.1, 0]], 0.1, 12, false, m); R().tube(Array.from({ length: 40 }, (_, i) => [Math.cos(i / 40 * 2 * PI) * 1.5, -P.hc + 0.16, Math.sin(i / 40 * 2 * PI) * 1.5]), 0.1, 12, true, m);
      }
      P.laiton.poser(m);
    };
    /* les nappes du cube : une par film, sommets recopiés */
    const nappes = () => {
      const M = P.M3; P.films = [];
      for (let f = 0; f < M.nf; f++) {
        const local = new Map(), ids = [], ind = [];
        for (let k = 0; k < M.film.length; k++) { if (M.film[k] !== f) continue; for (let j = 0; j < 3; j++) { const v = M.T[3 * k + j]; let i = local.get(v); if (i === undefined) { i = ids.length; ids.push(v); local.set(v, i); } ind.push(i); } }
        const S = R().nappe(ids.length, Uint16Array.from(ind)); P.films.push(film(S, { ids, num: f }));
      }
      P.fils3 = P.fils3 || R().fils();
    };
    const recopier = () => {
      const M = P.M3;
      for (const f of P.films) {
        if (!f.vivant) continue; const d = f.S.d;
        f.ids.forEach((v, i) => {
          const o = 11 * i; d[o] = M.P[3 * v]; d[o + 1] = M.P[3 * v + 1]; d[o + 2] = M.P[3 * v + 2];
          if (!f.trou) { d[o + 6] = d[o]; d[o + 7] = d[o + 1]; d[o + 8] = d[o + 2]; }
          d[o + 9] = M.films[v].size >= 3 || M.fixe[v] || M.libre[v] ? 0.85 : 0;
        });
        f.S.normales(); f.S.sale = true;
      }
      /* arêtes liquides (trois films) et bords libres en train de se rétracter */
      const compte = new Map(), seg = [];
      for (let k = 0; k < M.film.length; k++) { if (!M.vivant[M.film[k]]) continue; for (let j = 0; j < 3; j++) { const x = M.T[3 * k + j], y = M.T[3 * k + (j + 1) % 3], c = x < y ? x * 65536 + y : y * 65536 + x; compte.set(c, (compte.get(c) || 0) + 1); } }
      for (const [c, q] of compte) { if (q === 2) continue; const x = c / 65536 | 0, y = c % 65536; if (M.fixe[x] && M.fixe[y]) continue; seg.push(M.P[3 * x], M.P[3 * x + 1], M.P[3 * x + 2], M.P[3 * y], M.P[3 * y + 1], M.P[3 * y + 2]); }
      P.fils3.poser(seg);
    };
    const helice = () => {
      const S = P.films[0].S, d = S.d, H = P.htv, r = 3.1;
      for (let j = 0; j <= 96; j++) for (let i = 0; i <= 20; i++) {
        const u = j / 96, an = u * 2 * PI * 1.25, q = (i / 20 * 2 - 1) * r, c = Math.cos(an), s = Math.sin(an), o = 11 * (j * 21 + i), y = -H / 2 + H * u;
        d.set([q * c, y, q * s, 0, 1, 0, q * c, y, q * s, Math.pow(Math.max(Math.abs(q / r), Math.abs(2 * u - 1)), 5), 0], o);
      }
      S.normales(); S.sale = true; P.fils3.poser([]);
    };
    P.precalculer = async () => {
      const M = G().cube(a, n, 0.22); for (let k = 0; k < 16; k++) { for (let i = 0; i < 30; i++) G().tendre(M, 1.6); await new Promise((ok) => setTimeout(ok, 0)); }
      P.repos = Float64Array.from(M.P); P.M3 = M;
    };
    P.reprendre = () => {
      if (P.forme === 'cube') {
        const M = P.M3; M.vivant.fill(1); M.P.set(P.repos); for (let i = 0; i < 8; i++) M.coins[i] = [i & 1 ? a : -a, i & 2 ? a : -a, i & 4 ? a : -a]; G().lier(M);
        P.films.forEach((f) => { f.vivant = true; f.trou = null; }); recopier();
      } else { P.films[0].vivant = true; P.films[0].trou = null; helice(); }
      P.agite = 0; P.tire = -1;
    };
    P.construire = () => {
      if (P.forme === 'cube') nappes(); else { const S = R().grille(20, 96); P.films = [film(S)]; P.fils3 = P.fils3 || R().fils(); }
      P.reprendre(); P.laitonner();
    };
    P.changer = () => { P.films.forEach((f) => f.S.jeter()); P.forme = P.forme === 'cube' ? 'helice' : 'cube'; P.construire(); };
    P.crever = (h) => creverFilm(P, h.f, h.p);
    P.apresTrou = (f) => {
      if (P.forme !== 'cube') return; P.M3.vivant[f.num] = 0; G().lier(P.M3); P.agite = 4;
    };
    P.tirer = (i, p) => { P.tire = i; const c = coins()[i], r0 = [i & 1 ? a : -a, i & 2 ? a : -a, i & 4 ? a : -a]; for (let j = 0; j < 3; j++) c[j] = r0[j] + borne(p[j] - r0[j], -2.6, 2.6); P.agite = 2; };
    P.lacher = () => { P.tire = -1; P.agite = 3; };
    P.etirer = (h) => { P.ht = borne(h, 4.5, 11); };
    P.image = (dt) => {
      if (P.forme !== 'cube') {
        if (Math.abs(P.ht - P.htv) > 0.003) { P.htv += (P.ht - P.htv) * (1 - Math.exp(-8 * dt)); if (P.films[0].vivant) helice(); P.laitonner(); }
        return;
      }
      let bouge = false;
      if (P.tire < 0) for (let i = 0; i < 8; i++) { const c = coins()[i]; for (let j = 0; j < 3; j++) { const r = (i & (1 << j)) ? a : -a; if (Math.abs(c[j] - r) > 0.002) { c[j] += (r - c[j]) * (1 - Math.exp(-6 * dt)); bouge = true; } } }
      if (bouge) P.agite = Math.max(P.agite, 1.5);
      if (P.agite > 0) {
        P.agite -= dt; G().suivre(P.M3); const n2 = borne(Math.round(dt * 110), 1, 4); for (let i = 0; i < n2; i++) G().tendre(P.M3, 1.5);
        if (bouge || P.tire >= 0) P.laitonner();
        /* un film réduit à rien a disparu */
        let perdu = false; for (const f of P.films) if (f.vivant && !f.trou && G().aire(P.M3, f.num) < 0.35) { f.vivant = false; P.M3.vivant[f.num] = 0; perdu = true; }
        if (perdu) G().lier(P.M3);
        recopier();
      }
    };
    P.coins = () => (P.forme === 'cube' ? coins() : []);
    P.pieds = () => (P.forme === 'cube' ? [[-a, -a], [a, -a], [-a, a], [a, a]] : [[-1.5, 0], [1.5, 0], [0, 1.5]]);
    P.viser = (o, d) => { let m = null; for (const f of P.films) { if (!f.vivant || f.trou) continue; const h = viserNappe(f.S, o, d); if (h && (!m || h.k < m.k)) m = { f, p: h.p, k: h.k }; } return m; };
    P.filmO = (f) => ({ bas: -a * 1.3, haut: a * 1.3, ride: P.forme === 'cube' ? 0.02 : 0.025, doux: 0.45, lampe: 1.0, net: 0.25, ep: [190, 430, 0.4], graine: f.num ? f.num * 0.137 : 0 });
    P.fils = (M, o) => { if (P.forme === 'cube') R().dessinerFils(P.fils3, M, o); };
    return P;
  };

  /* =============== 4. les deux bulles =============== */
  const bulles = () => {
    const a = 1.25, X = 3.25, yb = -2.2, GROS = 3.05, PETIT = 1.75;
    const P = { id: 'bulles', hc: 5.6, demi: 6.4, haut: 4.5, films: [], V: [0, 0], ouvert: false, tour: 0, w: [0, 0], vw: [0, 0], bas: [[-X - a, yb, 0], [X + a, yb, 0], [-X + a, yb, 0], [X - a, yb, 0]] };
    const sig = [-1, -1], vinit = () => [G().calotte.volume(G().calotte.deBoule(PETIT, a), a), G().calotte.volume(G().calotte.deBoule(GROS, a), a)];
    const calotte = (i) => {
      const f = P.films[i], d = f.S.d, h = G().calotte.hauteur(Math.max(0.05, P.V[i]), a), ro = G().calotte.rayon(h, a), cy = yb + h - ro, tm = Math.atan2(a, ro - h), x0 = i ? X : -X, w = P.w[i];
      for (let j = 0; j <= 40; j++) for (let k = 0; k <= 64; k++) {
        const th = j / 40 * tm, an = k / 64 * 2 * PI, nx = Math.sin(th) * Math.cos(an), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(an), o = 11 * (j * 65 + k);
        /* la bulle tremble : un mode aplati-allongé, nul au bec */
        const s = 1 + w * (1.5 * ny * ny - 0.5) * (1 - (j / 40) ** 4);
        d.set([x0 + ro * nx * s, cy + ro * ny * s, ro * nz * s, nx, ny, nz, x0 + ro * nx, cy + ro * ny, ro * nz, Math.pow(j / 40, 8) * 0.9, 0], o);
      }
      f.S.sale = true;
    };
    P.laitonner = () => {
      const m = { s: [], id: [] };
      const y = yb - 1.4;
      for (const s of [-1, 1]) {
        R().tube([[s * X, y, 0], [s * X, yb - 0.55, 0]], 0.13, 12, false, m);
        R().tube(Array.from({ length: 64 }, (_, i) => [s * X + Math.cos(i / 64 * 2 * PI) * a, yb, Math.sin(i / 64 * 2 * PI) * a]), 0.085, 12, true, m);
        for (let j = 0; j < 3; j++) { const an = j / 3 * 2 * PI + 0.5; R().tube([[s * X, yb - 0.55, 0], [s * X + Math.cos(an) * a * 0.6, yb - 0.3, Math.sin(an) * a * 0.6], [s * X + Math.cos(an) * a, yb, Math.sin(an) * a]], 0.045, 8, false, m); }
      }
      R().tube([[-X, y, 0], [X, y, 0]], 0.13, 12, false, m);
      R().tube([[0, -P.hc + 0.1, 0], [0, y, 0]], 0.13, 12, false, m); R().tube(Array.from({ length: 48 }, (_, i) => [Math.cos(i / 48 * 2 * PI) * 1.7, -P.hc + 0.16, Math.sin(i / 48 * 2 * PI) * 1.7]), 0.11, 12, true, m);
      R().boule([-X, y, 0], 0.17, m); R().boule([X, y, 0], 0.17, m); R().boule([0, y, 0], 0.3, m);
      /* le robinet : une clef à deux ailes, en travers quand il est fermé */
      const an = P.tour * PI / 2, z = 0.6, c = Math.cos(an), s = Math.sin(an);
      R().tube([[0, y, 0], [0, y, z]], 0.09, 10, false, m);
      for (const q of [-1, 1]) { const bout = [q * 0.9 * s, y + q * 0.9 * c, z]; R().tube([[0, y, z], bout], 0.075, 10, false, m); R().boule(bout, 0.19, m); }
      R().boule([0, y, z], 0.15, m);
      P.laiton.poser(m);
    };
    P.construire = () => { P.films = [0, 1].map(() => { const S = R().grille(64, 40); return film(S); }); P.reprendre(); P.laitonner(); };
    P.reprendre = () => { P.V = vinit(); P.ouvert = false; P.films.forEach((f, i) => { f.vivant = true; f.trou = null; sig[i] = -1; calotte(i); }); P.w = [0.09, -0.07]; P.vw = [0, 0]; };
    P.robinet = () => { P.ouvert = !P.ouvert; dire('verre', {}); };
    P.pousser = (de, q) => { const v = 1 - de; if (!P.films[de].vivant || !P.films[v].vivant) return; P.ouvert = false; q = Math.min(q, Math.max(0, P.V[de] - vinit()[0])); if (q <= 0) return; P.V[de] -= q; P.V[v] += q; P.vw[v] += q * 0.012; P.vw[de] -= q * 0.012; };
    P.simuler = (dt) => {
      const cible = P.ouvert ? 1 : 0; if (Math.abs(P.tour - cible) > 0.002) { P.tour += (cible - P.tour) * (1 - Math.exp(-12 * dt)); P.laitonner(); }
      if (P.ouvert && P.tour > 0.6 && P.films[0].vivant && P.films[1].vivant) G().robinet(P.V, a, 2.6, dt);
      /* un bec dont la bulle est crevée laisse l'autre se vider à l'air libre */
      if (P.ouvert) for (let i = 0; i < 2; i++) if (!P.films[i].vivant && P.films[1 - i].vivant) { P.V[1 - i] = Math.max(0.3, P.V[1 - i] - 26 * dt); }
      for (let i = 0; i < 2; i++) {
        P.vw[i] += (-140 * P.w[i] - 3.2 * P.vw[i]) * dt; P.w[i] += P.vw[i] * dt; if (Math.abs(P.w[i]) < 0.002 && Math.abs(P.vw[i]) < 0.02) { P.w[i] = 0; P.vw[i] = 0; }
        const s = P.V[i] * 100 + P.w[i] * 1000; if (s !== sig[i] && P.films[i].vivant && !P.films[i].trou) { sig[i] = s; calotte(i); }
      }
    };
    P.centre = (i) => { const h = G().calotte.hauteur(Math.max(0.05, P.V[i]), a), ro = G().calotte.rayon(h, a); return { p: [i ? X : -X, yb + h - ro, 0], r: ro }; };
    P.valve = () => [0, yb - 1.4, 0.6];
    P.pieds = () => [[-1.7, 0, 0.9], [1.7, 0, 0.9], [0, 1.7, 0.9], [0, 0, 1.6]];
    P.viser = (o, d) => { let m = null; P.films.forEach((f, i) => { if (!f.vivant || f.trou) return; const h = viserNappe(f.S, o, d); if (h && (!m || h.k < m.k)) m = { f, p: h.p, k: h.k, i }; }); return m; };
    P.filmO = (f) => { const i = P.films.indexOf(f), c = P.centre(i); return { bas: c.p[1] - c.r, haut: c.p[1] + c.r, ride: 0.035, doux: 0.35, lampe: 0.1, net: 0.75, graine: i * 0.53 + 0.2 }; };
    P.fils = () => {};
    return P;
  };

  /* =============== le lieu =============== */
  /* la rangée, centrée : positions et tailles choisies d'après la largeur réelle de chaque pièce */
  const PLACES = [-14.5, -6.65, 2.45, 11.85], TAILLES = [0.8, 0.9, 0.9, 0.88];
  /* profondeur z du bois qui tombe à l'ordonnée y de l'écran */
  const zBois = (y) => { let a = -5, b = 30; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (C.ecran([0, 0, m])[1] < y) a = m; else b = m; } return (a + b) / 2; };
  const devant = (P) => {
    const h = P.id === 'cube' && P.forme !== 'cube' ? 11.0 : [11.8, 10.2, 10.6, 10.0][pieces.indexOf(P)];
    const prof = P.id === 'cadre' ? 0 : P.id === 'anneaux' ? 3.4 : P.id === 'bulles' ? 1.7 : P.forme === 'cube' ? 3.6 : 1.5, avant = zBois(0.935);
    let s = 1.3, z = 0; for (let i = 0; i < 6; i++) { z = avant - prof * s; s = 0.70 * 2 * C.t * ((0 - C.o[1]) * C.f[1] + (z - C.o[2]) * C.f[2] - h * s / 2 * C.f[1]) / h; }
    return { x: 0, z, s, a: 1 };
  };
  const butPose = (i) => {
    const P = pieces[i], large = C ? borne(C.as / 1.6, 0.9, 1.15) : 1;
    if (sel < 0) return { x: PLACES[i] * large, z: 0, s: TAILLES[i], a: 1 };
    if (i === sel) return devant(P);
    const d = i < sel ? -1 : 1; return { x: PLACES[i] * 1.7 + d * 14, z: -6, s: 0.8, a: 0 };
  };
  /* la hauteur du centre : le pied le plus bas touche le bois, même cadre incliné */
  const poserY = (P) => { const p = P.pose, r = p.roulis || 0; p.y = p.s * (P.hc * Math.cos(r) + (P.id === 'cadre' ? 3.7 * Math.abs(Math.sin(r)) : 0)); };
  const choisir = (i) => {
    if (sel === i) return;
    if (sel >= 0) { const p = pieces[sel].pose; p.blacet = 0; p.btangage = 0; p.broulis = 0; if (pieces[sel].lacher) pieces[sel].lacher(); }
    sel = i; reculer = 0; if (i >= 0) { dire('verre', {}); }
  };
  const tremper = () => { if (sel < 0 || trempe) return; trempe = { t: 0, i: sel, fait: false, dy0: -tirage }; tirage = 0; pieces[sel].pose.broulis = 0; };
  const M0 = (P) => matrice(P.pose, P.dy);

  const essayerDoigt = (d) => {
    const P = pieces[sel], M = P.M, o = C.o, dir = C.rayon(d.x / BU.ecran.l, d.y / BU.ecran.h), L = versLocal(M, o, dir);
    const px = (p) => { const e = C.ecran(monde(M, p)); return [e[0] * BU.ecran.l, e[1] * BU.ecran.h]; }, dist = (p) => { const q = px(p); return Math.hypot(q[0] - d.x, q[1] - d.y); };
    if (P.id === 'bulles' && dist(P.valve()) < 46) return { genre: 'robinet' };
    if (P.id === 'cube' && P.forme === 'cube') { let m = 34, k = -1; P.coins().forEach((c, i) => { const q = dist(c); if (q < m) { m = q; k = i; } }); if (k >= 0) return { genre: 'coin', k, p0: P.coins()[k].slice() }; }
    if (P.id === 'anneaux') { const ys = P.anneauxY(); let m = 24, k = -1; ys.forEach((y, i) => { for (let j = 0; j < 40; j++) { const an = j / 40 * 2 * PI, q = dist([Math.cos(an) * P.Ra, y, Math.sin(an) * P.Ra]); if (q < m) { m = q; k = i; } } }); if (k >= 0) return { genre: 'anneau', k, h0: P.H }; }
    if (P.id === 'cadre') {
      let bord = false; for (const s of [[[-3.7, -4.7], [3.7, -4.7]], [[-3.7, 4.7], [3.7, 4.7]], [[-3.7, -4.7], [-3.7, 4.7]], [[3.7, -4.7], [3.7, 4.7]]]) for (let j = 0; j <= 24; j++) if (dist([s[0][0] + (s[1][0] - s[0][0]) * j / 24, s[0][1] + (s[1][1] - s[0][1]) * j / 24, 0]) < 20) bord = true;
      if (bord) return { genre: 'bord' };
    }
    const h = P.viser(L.o, L.d); if (h) return { genre: 'film', h };
    const c = px([0, 0, 0]), r = Math.abs(px([P.demi, 0, 0])[0] - c[0]) + 40, rv = Math.abs(px([0, P.haut + 0.8, 0])[1] - c[1]) + 30;
    return { genre: Math.abs(d.x - c[0]) < r && Math.abs(d.y - c[1]) < rv ? 'pres' : 'vide' };
  };
  const surCadre = (d) => {
    const P = pieces[sel], L = versLocal(P.M, C.o, C.rayon(d.x / BU.ecran.l, d.y / BU.ecran.h)); return P.viser(L.o, L.d);
  };

  const IC = {
    trempe: '<path d="M12 3v9M8 8l4 4 4-4M3 14c0 4 4 7 9 7s9-3 9-7z"/>',
    armature: '<path d="M7 3c0 5 10 4 10 9s-10 4-10 9M17 3c0 5-10 4-10 9s10 4 10 9M8 7h8M8 17h8"/>',
    quatre: '<rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
  };

  const L = BU.lieux.sculptures = {
    images: { sculpturesFond: 'images/sculptures.webp' }, kMax: 1.25, lMax: 1600,
    programmes() { R().programmes(); K().programmes(); },
    async preparer() {
      await BU.ciel(); hasard = BU.hasard(41);
      R().ouvrir(BU.images.sculpturesFond); K().ouvrir();
      pieces = [cadre(), anneaux(), cube(), bulles()];
      await pieces[2].precalculer();
      pieces.forEach((P) => { P.laiton = R().laiton(); P.dy = 0; P.goutteur = hasard(); P.pose = { x: 0, y: 0, z: 0, s: 1, a: 1, lacet: 0, tangage: 0, roulis: 0, blacet: 0, btangage: 0, broulis: 0 }; });
      C = R().camera(BU.canevas.width, BU.canevas.height);
      pieces.forEach((P, i) => { P.M = matrice(P.pose); P.construire(); const b = butPose(i); Object.assign(P.pose, b); poserY(P); P.M = M0(P); });
    },
    entrer() {
      sel = -1; trempe = null; tirage = 0; doigts.clear(); gouttes.length = 0; rides.length = 0;
      C = R().camera(BU.canevas.width, BU.canevas.height);
      pieces.forEach((P, i) => { P.pose.lacet = P.pose.blacet = [-0.34, 0.12, -0.42, 0.1][i]; P.pose.tangage = P.pose.btangage = 0; P.pose.roulis = P.pose.broulis = 0; const b = butPose(i); Object.assign(P.pose, b); poserY(P); P.M = M0(P); });
      dire('trempe', {});
    },
    sortir() { doigts.clear(); trempe = null; tirage = 0; },
    simuler(dt) {
      t += dt;
      pieces.forEach((P) => {
        if (P.simuler) P.simuler(dt);
        for (const f of P.films) if (f.trou && avancerTrou(P, f, dt) && P.apresTrou) P.apresTrou(f);
      });
      /* les gouttes qui perlent au bas des armatures */
      pieces.forEach((P, i) => {
        if (trempe && trempe.i === i) return;
        P.goutteur -= dt * (P.mouille > 0 ? 7 : 1); P.mouille = Math.max(0, (P.mouille || 0) - dt);
        if (P.goutteur < 0 && P.pose.a > 0.9) { P.goutteur = 1.1 + hasard() * 2.4; const b = P.bas[(hasard() * P.bas.length) | 0], p = monde(P.M, [b[0], b[1] - 0.3, b[2]]); gouttes.push({ p, v: [0, 0, 0], r: 0.17, vie: 9, age: 0, chute: true, pend: 0.7, son: i === sel }); }
      });
      for (let i = gouttes.length; i--;) {
        const g = gouttes[i]; g.age += dt;
        if (g.pend > 0) { g.pend -= dt; continue; }
        const am = Math.exp(-(g.chute ? 0.3 : 3.5) * dt); g.v[0] *= am; g.v[2] *= am; g.v[1] = g.v[1] * am - 70 * dt;
        for (let j = 0; j < 3; j++) g.p[j] += g.v[j] * dt;
        if (g.p[1] < 0.06) { if (g.chute || hasard() < 0.07) rides.push({ x: g.p[0], z: g.p[2], t: 0, f: g.chute ? 1 : 0.5 }); if (g.son) dire('goutte', {}); gouttes.splice(i, 1); }
        else if (g.age > g.vie) gouttes.splice(i, 1);
      }
      for (let i = rides.length; i--;) { rides[i].t += dt; if (rides[i].t > 1) rides.splice(i, 1); }
      if (trempe) {
        const P = pieces[trempe.i]; trempe.t += dt;
        if (!trempe.fait && trempe.t > 1.35) { trempe.fait = true; P.reprendre(); P.mouille = 5; dire('trempe', {}); }
        if (trempe.t > 3.1) trempe = null;
      }
    },
    dessiner(dt, tv) {
      const Re = R(), l = BU.canevas.width, h = BU.canevas.height, gl = BU.gl;
      C = Re.camera(l, h); BU.film.gain = 1.15;
      Re.tailler(l, h);
      const d2 = Math.min(dt, 0.1);
      if (pieces[0].films[0].vivant) K().roulis = pieces[0].pose.roulis;
      K().avancer(d2); gl.disable(gl.BLEND);
      const k = 1 - Math.exp(-6 * d2), kv = 1 - Math.exp(-11 * d2);
      /* trempage : la bassine monte, l'armature descend, remonte, la bassine s'en va */
      let bain = null, enfonce = 0;
      if (trempe) {
        const u = trempe.t, P = pieces[trempe.i], Ys = 2.8, fond = -((P.hc + P.haut + 1) * P.pose.s) + Ys;
        const bas = lisse(0.3, 1.25, u) - lisse(1.6, 2.55, u);
        enfonce = fond * bas + trempe.dy0 * (1 - lisse(0, 0.4, u));
        const monte = lisse(0, 0.45, u) - lisse(2.6, 3.1, u);
        bain = { y: -9 + (Ys + 9) * monte, r: P.demi * P.pose.s, t: tv, agite: lisse(0.7, 1.2, u) * (1 - lisse(2.3, 3, u)) };
      }
      pieces.forEach((P, i) => {
        const p = P.pose, b = butPose(i);
        p.x += (b.x - p.x) * k; p.z += (b.z - p.z) * k; p.s += (b.s - p.s) * k; p.a += (b.a - p.a) * (1 - Math.exp(-9 * d2));
        p.lacet += (p.blacet - p.lacet) * kv; p.tangage += (p.btangage - p.tangage) * kv; p.roulis += (p.broulis - p.roulis) * (1 - Math.exp(-7 * d2)); poserY(P);
        P.dy = trempe && trempe.i === i ? enfonce : i === sel ? -tirage : 0;
        P.M = M0(P);
        if (P.image) P.image(d2);
      });
      Re.debut(C, sel < 0 ? 1 : 0.9);
      const niveauDe = (i) => (trempe && trempe.i === i && bain ? bain.y : -1e3);
      const ordre = pieces.map((_, i) => i).filter((i) => pieces[i].pose.a > 0.02).sort((i, j) => pieces[i].pose.z - pieces[j].pose.z);
      /* sur le bois mouillé : ombre de contact sous chaque pied, reflet flou et très faible, rides des gouttes */
      for (const i of ordre) {
        const P = pieces[i], p = P.pose; if (trempe && trempe.i === i) continue;
        Re.ombre(p.x + 0.8 * p.s, p.z, (P.demi + 0.6) * p.s, 0.30 * p.a);
        for (const q of P.pieds()) {
          const w = monde(P.M, [q[0], -P.hc + 0.1, q[1]]), k = p.a * borne(1 - (w[1] - 0.15 * p.s) * 0.8, 0, 1), r = (q[2] || 1) * p.s; if (k <= 0) continue;
          Re.reflet(w[0], w[2], 0.62 * r, 4.2 * p.s, 0.45 * k);
          Re.ombre(w[0] + 0.3 * r, w[2], 1.15 * r, 0.55 * k); Re.ombre(w[0], w[2], 0.42 * r, 0.85 * k);
        }
      }
      for (const r of rides) Re.ride(r.x, r.z, 0.3 + 1.8 * r.t * r.f, 0.85, (1 - r.t) * r.f * 0.5);
      if (bain) Re.bain(pieces[trempe.i].pose.x, pieces[trempe.i].pose.z - 0.35 * bain.r, bain.y, bain.r, 3.2, bain.t, bain.agite, [0, 2, 1]);
      for (const i of ordre) {
        const P = pieces[i], p = P.pose, niveau = niveauDe(i);
        Re.dessinerLaiton(P.laiton, P.M, { niveau, alpha: p.a });
        /* du plus loin au plus près */
        const vivants = P.films.filter((f) => f.vivant);
        for (const f of vivants) { const d = f.S.d; let z = 0, q = 0; for (let v = 0; v < f.S.n; v += 7) { z += P.M[2] * d[11 * v] + P.M[6] * d[11 * v + 1] + P.M[10] * d[11 * v + 2]; q++; } f.z = z / q; }
        vivants.sort((a, b) => a.z - b.z);
        for (const f of vivants) {
          const o = P.filmO(f); o.alpha = p.a; o.niveau = niveau; o.t = tv; if (o.age === undefined) o.age = P.mouille > 0 ? 5 - P.mouille : 20;
          if (f.trou) o.trou = [...f.trou.c, f.trou.r];
          Re.dessinerFilm(f.S, P.M, o);
        }
        P.fils(P.M, { alpha: p.a, niveau, large: 0.11 * p.s });
      }
      for (const g of gouttes) Re.goutte(g.p[0], g.p[1], g.p[2], g.pend > 0 ? g.r * (1 - g.pend / 0.9) : g.r, g.pend > 0 ? 1.18 : 1.1, 1);
      /* perles accrochées aux coins bas */
      pieces.forEach((P, i) => { if (P.pose.a < 0.5 || (P.id === 'cube' && P.forme !== 'cube')) return; for (let j = 0; j < P.bas.length; j++) { const b = P.bas[j], p = monde(P.M, [b[0], b[1] - 0.14, b[2]]); if (p[1] > niveauDe(i)) Re.goutte(p[0], p[1] - 0.04, p[2], (0.15 + 0.07 * ((j * 7 % 5) / 4)) * P.pose.s, 1.12, P.pose.a); } });
      Re.gouttes();
      Re.fin();
    },
    doigt(phase, d) {
      if (!C) return;
      if (phase === 'pose') {
        const s = { genre: 'rien', tn: d.t, lx: d.x, ly: d.y }; doigts.set(d.id, s);
        if (trempe) return;
        if (sel < 0) { s.genre = 'choix'; return; }
        Object.assign(s, essayerDoigt(d)); const p = pieces[sel].pose; s.l0 = p.blacet; s.g0 = p.btangage; s.r0 = p.broulis; s.quoi = null; return;
      }
      const s = doigts.get(d.id); if (!s) return;
      if (phase === 'bouge') {
        if (sel < 0 || trempe || s.genre === 'rien' || s.genre === 'choix') return;
        const P = pieces[sel], p = P.pose, dx = d.x - d.x0, dy = d.y - d.y0, ech = BU.ecran.h / 800, dt = Math.max(8, d.t - s.tn); s.tn = d.t;
        if (!s.quoi) {
          if (Math.hypot(dx, dy) < 9) return;
          if (s.genre === 'coin') s.quoi = 'coin';
          else if (s.genre === 'anneau') s.quoi = Math.abs(dy) >= Math.abs(dx) ? 'anneau' : 'tourne';
          else if (s.genre === 'film' && P.id === 'cadre') s.quoi = 'remue';
          else if (s.genre === 'film' && P.id === 'bulles' && Math.abs(dx) > Math.abs(dy) && (s.h.i === 0 ? dx > 0 : dx < 0)) s.quoi = 'pousse';
          else if (dy > 0 && dy > 1.5 * Math.abs(dx)) s.quoi = 'trempe';
          else if (s.genre === 'bord') s.quoi = 'incline';
          else s.quoi = 'tourne';
        }
        if (s.quoi === 'tourne') { p.blacet = s.l0 + dx * 0.008; }
        else if (s.quoi === 'incline') p.broulis = borne(s.r0 - dx * 0.004, -0.9, 0.9);
        else if (s.quoi === 'trempe') { tirage = borne(dy * 0.022 / ech, 0, 5); if (dy > 150 * ech) { s.quoi = 'fait'; tremper(); } }
        else if (s.quoi === 'remue') {
          const h = surCadre(d), h0 = s.avant || surCadre({ x: s.lx, y: s.ly });
          if (h && h0) { const s2 = dt / 1000, vu = borne((h.u - h0.u) / s2, -2.5, 2.5), vv = borne((h.v - h0.v) / s2, -2.5, 2.5); K().pousser(h.u, h.v, vu, vv); K().pousser((h.u + h0.u) / 2, (h.v + h0.v) / 2, vu, vv); }
          s.avant = h;
        } else if (s.quoi === 'anneau') P.ecarter(s.h0 + (s.k === 1 ? -dy : dy) * 0.016 / ech);
        else if (s.quoi === 'coin') {
          /* le coin suit le doigt dans le plan qui fait face, à sa profondeur */
          const q = monde(P.M, s.p0), r = C.rayon(d.x / BU.ecran.l, d.y / BU.ecran.h), k2 = ((q[0] - C.o[0]) * C.f[0] + (q[1] - C.o[1]) * C.f[1] + (q[2] - C.o[2]) * C.f[2]) / (r[0] * C.f[0] + r[1] * C.f[1] + r[2] * C.f[2]);
          const w = [C.o[0] + r[0] * k2, C.o[1] + r[1] * k2, C.o[2] + r[2] * k2], lc = versLocal(P.M, w, [0, 0, 1]).o; P.tirer(s.k, lc);
        } else if (s.quoi === 'pousse') { const q = Math.abs(d.x - s.lx) * 0.55 / ech; if (s.h.i === 0 ? d.x > s.lx : d.x < s.lx) P.pousser(s.h.i, q); }
        s.lx = d.x; s.ly = d.y; return;
      }
      doigts.delete(d.id);
      if (s.quoi === 'trempe') { if (tirage > 1.6) tremper(); else tirage = 0; return; }
      tirage = 0;
      if (s.quoi === 'coin') { pieces[sel].lacher(); return; }
      if (phase === 'annule' || s.quoi || Math.hypot(d.x - d.x0, d.y - d.y0) > 12 || d.duree > 600) return;
      if (sel < 0) {
        let m = 1e9, k = -1;
        pieces.forEach((P, i) => { const c = C.ecran(monde(P.M, [0, 0, 0])), r = C.ecran(monde(P.M, [P.demi + 0.6, 0, 0])), dx = Math.abs(d.x - c[0] * BU.ecran.l), dy = Math.abs(d.y - c[1] * BU.ecran.h), rx = Math.max(44, Math.abs(r[0] - c[0]) * BU.ecran.l); if (dx < rx * 1.15 && dy < BU.ecran.h * 0.3 && dx < m) { m = dx; k = i; } });
        if (k >= 0) choisir(k); return;
      }
      const P = pieces[sel];
      if (s.genre === 'robinet') P.robinet();
      else if (s.genre === 'film' && s.h.f.vivant) { creverFilm(P, s.h.f, s.h.p); if (P.id === 'bulles') dire('eclat', { r: P.centre(s.h.i).r, x: coteX(monde(P.M, P.centre(s.h.i).p)) }); }
      else if (s.genre === 'vide') choisir(-1);
    },
    pince(k, x, y, dx, dy) {
      if (!C) return;
      if (sel >= 0) {
        const P = pieces[sel];
        if (P.id === 'anneaux') { P.ecarter(P.H * k); return; }
        if (P.id === 'cube' && P.forme !== 'cube') { P.etirer(P.ht * k); return; }
        reculer = k < 1 ? reculer + (1 - k) : 0; if (reculer > 0.22) choisir(-1);
        P.pose.blacet += dx * 0.006; return;
      }
      reculer = k < 1 ? reculer + (1 - k) : 0; if (reculer > 0.22) { reculer = 0; return 'etabli'; }
    },
    outils: [
      { id: 'sc-trempe', nom: 'Retremper', icone: IC.trempe, action: tremper, visible: () => sel >= 0 },
      { id: 'sc-armature', nom: 'Changer d\'armature', icone: IC.armature, action: () => { if (!trempe) pieces[2].changer(); }, visible: () => sel === 2 },
      { id: 'sc-quatre', nom: 'Les quatre sur l\'établi', icone: IC.quatre, action: () => { if (!trempe) choisir(-1); }, visible: () => sel >= 0 }
    ],
    mesures: [
      { nom: 'les quatre', faire() { choisir(-1); } },
      { nom: 'le cadre', faire() { choisir(-1); choisir(0); } },
      { nom: 'les anneaux', faire() { choisir(-1); choisir(1); } },
      { nom: 'le cube, films qui se rééquilibrent', faire() { choisir(-1); choisir(2); if (pieces[2].forme === 'cube') pieces[2].agite = 30; } },
      { nom: 'les deux bulles', faire() { choisir(-1); choisir(3); pieces[3].ouvert = true; } },
      { nom: 'au trempage', faire() { choisir(-1); choisir(1); tremper(); } }
    ],
    /* pour les essais */
    essai: { get sel() { return sel; }, get pieces() { return pieces; }, get C() { return C; }, choisir, tremper, creverFilm, monde }
  };
})(window);
