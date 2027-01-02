/* Les formes des escargots, en millimètres : corps, tentacules, œil, coquille, bourrelet du manteau. Avant +X, haut +Y, flanc droit +Z.
   Rien ici ne connaît le support (moulure, feuille, pierre) ni la scène. */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, F = ES.formes = {};
  const mix = (a, b, t) => a + (b - a) * t, borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  F.mix = mix; F.borne = borne; F.doux = doux;
  /* courbe lisse par points [x, y] (Hermite monotone simple) */
  const courbe = (p) => (x) => {
    const n = p.length; if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (p[i + 1][0] < x) i++;
    const pente = (j) => j <= 0 || j >= n - 1 ? 0 : (p[j + 1][1] - p[j - 1][1]) / (p[j + 1][0] - p[j - 1][0]);
    const d = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / d, a = p[i][1], b = p[i + 1][1], m = i ? pente(i) : (b - a) / d, q = i + 1 < n - 1 ? pente(i + 1) : (b - a) / d;
    return (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * d * m + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * d * q;
  };
  F.courbe = courbe;

  /* ——— les espèces : proportions (mm) ——— */
  const E0 = { long: 98, coq: 46, spire: 1, cou: 1, pied: 1, oeil: 3.7, tent: 21, petit: 6.5, W: 1.92 };
  F.ESPECES = {
    bourgogne: { ...E0 },
    petitgris: { ...E0, long: 86, coq: 36, spire: .96, cou: .9, pied: .95, oeil: 3.5, tent: 20, petit: 5.6, W: 1.95 },
    jaune: { ...E0, long: 61, coq: 25, spire: .95, cou: .72, pied: .68, oeil: 2.9, tent: 16.5, petit: 4, W: 1.72 },
    rose: { ...E0, long: 58, coq: 24, spire: .98, cou: .7, pied: .7, oeil: 2.95, tent: 14, petit: 4, W: 1.72 },
    blanche: { ...E0, long: 50, coq: 21, spire: .78, cou: .62, pied: .6, oeil: 2.65, tent: 15, petit: 3.6, W: 1.66 }
  };

  /* ——— le corps : une section qui change le long de l'axe ——— */
  const HAUT = courbe([[0, .5], [.06, 2.2], [.16, 5], [.28, 8.2], [.4, 11], [.47, 14], [.54, 15.2], [.61, 13.6], [.69, 11.4], [.80, 10.6], [.9, 11.8], [1, 12]]);
  const LARG = courbe([[0, .35], [.08, 2.2], [.2, 4.6], [.34, 6.6], [.5, 7.6], [.60, 6.7], [.72, 5.3], [.82, 5.2], [.92, 6.1], [1, 6.2]]);
  const PIED = courbe([[0, .7], [.05, 2.6], [.14, 5.4], [.28, 8.6], [.45, 11], [.62, 10.8], [.78, 9], [.88, 7.9], [.95, 6.9], [1, 6.4]]);
  const NEZ = .9;                                     // à partir d'ici, la tête se ferme
  F.axe = (e, u) => (u < NEZ ? u / NEZ * .955 : .955 + .045 * Math.sin((u - NEZ) / (1 - NEZ) * Math.PI / 2)) * e.long - .485 * e.long;
  const VN = [0, .05, .068, .1, .17, .28, .39, .5];
  /* point de la section : u le long du corps, v autour ; renvoie [avance, haut, côté] */
  F.section = (e, u, v) => {
    const k = e.long / 98, cote = v <= .5 ? 1 : -1, w = v <= .5 ? v : 1 - v;
    const h = HAUT(u) * e.cou * mix(k, 1, .4), l = LARG(u) * e.cou * mix(k, 1, .4), f = PIED(u) * e.pied * mix(k, 1, .5), ep = Math.min(1.7 * e.pied, h * .5);
    const P = [[0, 0], [f * .9, 0], [f, ep * .42], [f * .97, ep * 1.15], [mix(f, l, .5), mix(ep * 1.2, h, .26)], [l, h * .58], [l * .74, h * .89], [0, h]];
    let i = 0; while (i < 6 && VN[i + 1] < w) i++;
    const p = (j) => j < 0 ? [-P[1][0], 0] : j > 7 ? [-P[6][0], P[6][1]] : P[j], vn = (j) => j < 0 ? -VN[1] : j > 7 ? 1 - VN[6] : VN[j];
    const t = (w - VN[i]) / (VN[i + 1] - VN[i]), d = VN[i + 1] - VN[i], o = [0, 0];
    for (let c = 0; c < 2; c++) {
      const a = p(i)[c], b = p(i + 1)[c], m = (p(i + 1)[c] - p(i - 1)[c]) / (vn(i + 1) - vn(i - 1)) * d, q = (p(i + 2)[c] - a) / (vn(i + 2) - vn(i)) * d;
      o[c] = (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * q;
    }
    let z = o[0], y = o[1], x = 0;
    if (u > NEZ) { const s = (u - NEZ) / (1 - NEZ), c = Math.max(0, 1 - s ** 3) ** (1 / 3); z *= Math.max(0, 1 - s ** 3.4) ** (1 / 3.4); y *= c; }
    /* le mufle : le front recule un peu, les lèvres avancent */
    const av = doux(.86, 1, u), q = y / h; x += av * k * (1.1 * Math.exp(-(((q - .3) / .22) ** 2)) - 1.6 * doux(.55, 1, q) * av - .9 * doux(.16, .0, q));
    /* le bord du pied ondule, jamais symétrique */
    const on = Math.exp(-(((w - .07) / .03) ** 2)) * doux(0, .1, u) * doux(1, .93, u);
    z += on * k * (.55 * Math.sin(u * 31 + cote) + .35 * Math.sin(u * 67 + cote * 2.1) + .2 * Math.sin(u * 131));
    y += on * k * Math.max(0, .28 * Math.sin(u * 43 + cote * 2) + .18 * Math.sin(u * 97));
    return [x, y, z * cote];
  };
  /* rangées plus serrées vers le mufle et sur les flancs */
  F.corps = (e, nu = 250, nv = 128) => {
    const pos = [], uv = [], fin = [], ix = [], X = [];
    for (let i = 0; i <= nu; i++) { const t = i / nu, u = t < .78 ? t / .78 * NEZ : NEZ + (1 - NEZ) * (t - .78) / .22; X.push(u);
      for (let j = 0; j <= nv; j++) { const a = j / nv, v = a < .06 ? a : a > .94 ? a : a; const p = F.section(e, u, v); pos.push(...p); uv.push(u, v);
        const w = Math.min(v, 1 - v); fin.push(mix(1.1, 1 + Math.min(p[1], 9) * .9 + 1.5, doux(.05, .24, w)) * (w < .05 ? .9 : 1) * mix(.35, 1, doux(0, .25, u))); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    /* normales de repos, calculées avec l'avance réelle de chaque rangée */
    const P = pos.map((v, n) => (n % 3 ? v : v + F.axe(e, X[Math.floor(n / 3 / (nv + 1))]))), N = normales(P, ix, nv + 1, nu + 1);
    return { pos, normal: N, uv, fin, ix, nom: 'corps' };
  };
  function normales(P, ix, larg, haut, couture = true) {
    const N = new Float32Array(P.length);
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
    if (couture) for (let i = 0; i < haut; i++) { const a = i * larg * 3, b = (i * larg + larg - 1) * 3; for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = N[a + c] + N[b + c]; }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    return N;
  }
  F.normales = normales;

  /* ——— un tentacule : (s, angle) ; la position se fait dans le nuanceur ——— */
  F.tige = (ns = 44, na = 22) => { const pos = [], uv = [], ix = []; for (let i = 0; i <= ns; i++) for (let j = 0; j <= na; j++) { const a = j / na * 2 * Math.PI; pos.push(i / ns, Math.cos(a), Math.sin(a)); uv.push(i / ns, j / na); } for (let i = 0; i < ns; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } return { pos, uv, ix, normal: pos.slice(), nom: 'tige' }; };
  /* la paupière : une boule de chair fendue, charnière horizontale. λ le long de la charnière, ρ autour (0 devant, + par-dessus, − par-dessous) ; z = côté du volet */
  F.paupiere = (nl = 34, nr = 34) => { const pos = [], uv = [], ix = []; for (const c of [1, -1]) { const d = pos.length / 3; for (let i = 0; i <= nl; i++) for (let j = 0; j <= nr; j++) { pos.push(i / nl * Math.PI, (j / nr) ** 1.5, c); uv.push(i / nl, j / nr); } for (let i = 0; i < nl; i++) for (let j = 0; j < nr; j++) { const a = d + i * (nr + 1) + j, b = a + nr + 1; if (c > 0) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1); } } return { pos, uv, ix, normal: pos.slice(), nom: 'paupiere' }; };
  F.globe = (n = 28) => { const pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n * 2; j++) { const a = i / n * Math.PI, b = j / n / 2 * 2 * Math.PI; pos.push(Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)); uv.push(i / n, j / n / 2); } for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) { const a = i * (n * 2 + 1) + j, b = a + n * 2 + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } return { pos, uv, ix, normal: pos.slice(), nom: 'globe' }; };

  /* ——— la coquille : hélice logarithmique, enroulée à droite. Axe +Z vers l'apex ; l'ouverture à l'angle 0 ——— */
  const TOURS = 5.1; F.TOURS = TOURS;
  F.coquilleDef = (e) => { const a = .292 * e.coq, c = .315 * e.coq * mix(1, e.spire, .4), Rc = .262 * e.coq, Zc = .50 * e.coq * e.spire, b = Math.log(e.W) / (2 * Math.PI); return { a, c, Rc, Zc, b }; };
  /* θ ≤ 0 (radians, 0 à l'ouverture), ph : angle dans la section (0 dehors, 90° vers l'apex) */
  F.surCoquille = (e, D, th, ph, ep = 0) => {
    const k = Math.exp(D.b * th), ev = doux(-.55, 0, th), sp = Math.sin(ph), cp = Math.cos(ph);
    const g = 1 + .035 * ev * ev - ep, x = D.Rc + D.a * g * cp * (cp < 0 ? .9 : 1), z = -D.Zc + D.c * g * sp - ev * .035 * e.coq;
    const an = -(th + .44 * Math.sin(ph - .15) - .07 * cp);              // lignes de croissance obliques : le bord avance du côté de l'apex
    return [Math.cos(an) * x * k, Math.sin(an) * x * k, z * k];
  };
  const PH0 = -115 * Math.PI / 180, PH1 = 128 * Math.PI / 180;
  F.PH = [PH0, PH1];
  F.coquille = (e, nt = 430, np = 56) => {
    const D = F.coquilleDef(e), pos = [], uv = [], ao = [], ix = [], q2 = 2 * Math.PI;
    /* le tour d'avant (ou d'après) à la même place angulaire : distance à son ellipse → la suture */
    const ell = (x, z, k) => { const dx = (x / k - D.Rc) / D.a, dz = (z / k + D.Zc) / D.c; return (Math.hypot(dx, dz) - 1) * D.a * k; };
    const bloc = (t0, t1, n, v0, v1, interieur) => {
      const d = pos.length / 3;
      for (let i = 0; i <= n; i++) { const th = mix(t0, t1, i / n) * q2, k = Math.exp(D.b * th);
        for (let j = 0; j <= np; j++) {
          const w = j / np, vis = w < .86, ph = vis ? mix(PH0, PH1, w / .86) : mix(PH1, PH0 + q2, (w - .86) / .14), ep = interieur ? .045 : 0;
          const p = F.surCoquille(e, D, th, ph, ep); pos.push(...p);
          const R = Math.hypot(p[0], p[1]), av = ell(R, p[2], k * Math.exp(-D.b * q2)), ap = th < -q2 ? ell(R, p[2], k * Math.exp(D.b * q2)) : 9;
          ao.push(borne(doux(-.3, .085 * e.coq * k, Math.min(av, ap)) * .72 + .28));
          uv.push(mix(v0, v1, i / n), vis ? w / .86 : 1);
        } }
      for (let i = 0; i < n; i++) for (let j = 0; j < np; j++) { const a = d + i * (np + 1) + j, b = a + np + 1; if (interieur) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1); }
    };
    /* deux bandes de carte : le dernier tour (v .5–1), la spire (v 0–.5) — la bande est dite par le signe de u */
    bloc(-TOURS, -1.15, Math.round(nt * .58), 0, 1, false); const nA = pos.length / 3; bloc(-1.15, 0, Math.round(nt * .42), 1.1 + .9 * .35 / 1.5, 2, false); const nB = pos.length / 3;
    bloc(-.34, 0, 30, 3, 4, true);                               // l'intérieur, nacré
    /* la lèvre, qui joint dehors et dedans */
    const d = pos.length / 3; for (let i = 0; i <= 6; i++) for (let j = 0; j <= np; j++) { const w = j / np, vis = w < .86, ph = vis ? mix(PH0, PH1, w / .86) : mix(PH1, PH0 + q2, (w - .86) / .14), t = i / 6 * Math.PI, p = F.surCoquille(e, D, .032 * Math.sin(t) * (1 + .3 * Math.sin(ph * 5)), ph, .0225 - .0225 * Math.cos(t)); pos.push(...p); ao.push(1); uv.push(4 + i / 6, vis ? w / .86 : 1); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < np; j++) { const a = d + i * (np + 1) + j, b = a + np + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    return { pos, normal: normales(pos, ix, np + 1, pos.length / 3 / (np + 1)), uv, fin: ao, ix, nom: 'coquille', def: D };
  };
  /* le bourrelet du manteau : un anneau de chair qui épouse l'ouverture, en coordonnées de la coquille */
  F.manteau = (e, na = 96, nb = 20) => {
    const D = F.coquilleDef(e), pos = [], uv = [], fin = [], ix = [], q2 = 2 * Math.PI, k = e.coq / 46;
    for (let i = 0; i <= na; i++) { const ph = i / na * q2, gr = 1 + .22 * Math.sin(ph * 3 + 1) + .12 * Math.sin(ph * 7);
      for (let j = 0; j <= nb; j++) { const t = j / nb * q2, ray = 1.15 * k * gr, o = F.surCoquille(e, D, .03 + Math.cos(t) * ray * 1.1 / (D.Rc + D.a), ph, (1.15 * k + Math.sin(t) * ray) / D.a); pos.push(...o); uv.push(i / na, j / nb); fin.push(2.2); } }
    const MA = pos.length / 3, c0 = F.surCoquille(e, D, -.2, 0, 1);
    /* la toile de chair qui ferme l'ouverture, en creux */
    for (let i = 0; i <= na; i++) for (let j = 0; j <= 6; j++) { const ph = i / na * q2, t = j / 6, o = F.surCoquille(e, D, .0 - .05 * t * t, ph, .05 + .95 * t); pos.push(...o.map((x, n) => mix(x, c0[n], t ** 4))); uv.push(i / na, .5 + t * .2); fin.push(5 - t * 2); }
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * (nb + 1) + j, b = a + nb + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    for (let i = 0; i < na; i++) for (let j = 0; j < 6; j++) { const a = MA + i * 7 + j, b = a + 7; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    return { pos, normal: normales(pos, ix, nb + 1, na + 1, false), uv, fin, ix, nom: 'manteau' };
  };
  /* l'épiphragme : la porte de bave séchée qu'il tire derrière lui pour dormir */
  F.epiphragme = (e, na = 64, nb = 12) => {
    const D = F.coquilleDef(e), pos = [], uv = [], fin = [], ix = [], k = e.coq / 46; let c = [0, 0, 0]; for (let i = 0; i < 32; i++) F.surCoquille(e, D, -.05, i / 32 * 2 * Math.PI, .03).forEach((x, n) => { c[n] += x / 32; });
    for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const ph = i / na * 2 * Math.PI, t = j / nb, o = F.surCoquille(e, D, -.05, ph, .03); pos.push(...o.map((x, n) => mix(x, c[n], t) + (n === 1 ? .9 * k * (t * t - 1) * .9 + .22 * k * Math.sin(t * 15 + 2 * Math.sin(ph * 3)) * (1 - t) : 0))); uv.push(.2 + .1 * t * Math.cos(ph), .5 + .2 * t * Math.sin(ph)); fin.push(.8); }
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * (nb + 1) + j, b = a + nb + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    return { pos, normal: normales(pos, ix, nb + 1, na + 1, false), uv, fin, ix, nom: 'epiphragme' };
  };
  /* le dossard : un petit carré de toile posé sur le dernier tour, et les points de couture qui le tiennent */
  F.dossard = (e, th0 = -.60, ph0 = 1.0) => {
    const D = F.coquilleDef(e), pos = [], uv = [], ix = [], nu = 34, nv = 28, k = Math.exp(D.b * th0), R = (D.Rc + D.a * Math.cos(ph0)) * k, du = .20 * e.coq / R, dv = .165 * e.coq / (D.a * k);
    const pt = (u, v, h) => { const a = F.surCoquille(e, D, th0 + (u - .5) * du - .44 * (Math.sin(ph0 + (v - .5) * dv - .15) - Math.sin(ph0 - .15)), ph0 + (v - .5) * dv), b = F.surCoquille(e, D, th0 + (u - .5) * du - .44 * (Math.sin(ph0 + (v - .5) * dv - .15) - Math.sin(ph0 - .15)), ph0 + (v - .5) * dv, -(h + .2) / D.a); return b.map((x, i) => x + 0 * a[i]); };
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, bord = Math.min(u, v, 1 - u, 1 - v), pli = .28 + .16 * Math.sin(u * 9 + v * 3) * Math.sin(v * 7 + 1) + (bord < .12 ? .22 * Math.max(0, Math.sin((u + v) * 21)) : 0); pos.push(...pt(u, v, (pli + .12) * e.coq / 47)); uv.push(u, v); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const points = []; for (const [n, f] of [[7, (t) => [t, .09]], [7, (t) => [t, .91]], [5, (t) => [.08, t]], [5, (t) => [.92, t]]]) for (let i = 0; i < n; i++) { const [u, v] = f(.1 + .8 * i / (n - 1)), du2 = u < .1 || u > .9 ? .05 : .018 * (i % 2 ? 1 : -1), dv2 = v < .1 || v > .9 ? .06 : .02 * (i % 2 ? 1 : -1), g = e.coq / 47; points.push([pt(u - du2, v - dv2, .1 * g), pt(u - du2 * .5, v - dv2 * .5, .72 * g), pt(u + du2 * .5, v + dv2 * .5, .78 * g), pt(u + du2, v + dv2, .1 * g)]); }
    return { pos, normal: normales(pos, ix, nv + 1, nu + 1, false), uv, ix, points, pt, nom: 'dossard' };
  };
  F.geometrie = (T, g) => { const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(g.normal, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(g.uv, 2)); if (g.fin) o.setAttribute('aFin', new T.Float32BufferAttribute(g.fin, 1)); o.setIndex(g.ix); return o; };
  if (typeof module !== 'undefined') module.exports = ES;
})(typeof window !== 'undefined' ? window : globalThis);
