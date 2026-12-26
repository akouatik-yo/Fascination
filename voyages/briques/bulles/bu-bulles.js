/* La peau du ciel · les bulles : physique pure, sans dessin (se charge dans Node).
   Forme : ellipsoïde M = I + Q + Qc (Q : mode propre à cinq degrés de liberté, amorti ; Qc : aplatissement de contact).
   Contact : chaque bulle s'écrase de sa part jusqu'au plan commun, donc deux membranes ne se traversent pas ; elles rebondissent, ou s'accolent.
   Accolées : trois calottes sphériques à 120°, volumes conservés, paroi commune bombée vers la grande (surpression 4γ/R).
   Unités : cm, s. Anneau horizontal, centré à l'origine. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const PI = Math.PI, rayonDe = (V) => Math.cbrt(3 * V / (4 * PI)), volume = (r) => 4 / 3 * PI * r * r * r;
  const B = BU.bulles = { liste: [], paires: [], file: [], t: 0, vent: 1, max: 70, anneau: { a: 5.6 }, grande: null, poche: { h: 0, v: 0, V: 0, souffle: false }, brises: [], evenements: [], colle: 0.12, volutes: [], prochain: null, col: null };
  let hasard = null, numero = 0;
  B.graine = (g) => { hasard = racine.BU.hasard ? racine.BU.hasard(g) : Math.random; if (!hasard.entre) hasard.entre = (a, b) => a + (b - a) * hasard(); };

  /* ---- géométrie de deux bulles accolées ; r1 ≤ r2, u va de 1 vers 2 ---- */
  const G = B.geo = {};
  G.accolees = (r1, r2, d) => {
    /* d absent : équilibre à 120° */
    if (d === undefined) d = Math.sqrt(Math.max(1e-9, r1 * r1 + r2 * r2 - r1 * r2));
    const x1 = (d * d + r1 * r1 - r2 * r2) / (2 * d), rho2 = Math.max(0, r1 * r1 - x1 * x1), rho = Math.sqrt(rho2);
    const rw = Math.max(rho * 1.0001, Math.min(200 * r2, r2 - r1 > 1e-6 ? r1 * r2 / (r2 - r1) : 1e9)), hw = rw - Math.sqrt(Math.max(0, rw * rw - rho2));
    const lentille = PI * hw * hw * (3 * rw - hw) / 3;
    const cote = (r, x) => PI * (2 * r * r * r / 3 + r * r * x - x * x * x / 3);
    return { d, x1, rho, rw, hw, cw: x1 + hw - rw, V1: cote(r1, x1) + lentille, V2: cote(r2, d - x1) - lentille };
  };
  /* rayons d'équilibre pour deux volumes donnés */
  G.equilibre = (V1, V2) => {
    let r1 = rayonDe(V1) * 1.03, r2 = rayonDe(V2) * 1.02;
    for (let k = 0; k < 60; k++) { const g = G.accolees(Math.min(r1, r2), r2); const a = Math.cbrt(V1 / g.V1), b = Math.cbrt(V2 / g.V2); r1 *= a; r2 *= b; if (r1 > r2) r1 = r2; if (Math.abs(a - 1) + Math.abs(b - 1) < 1e-7) break; }
    return Object.assign({ r1, r2 }, G.accolees(r1, r2));
  };
  G.calotte = (h, a) => { const s = Math.abs(h) < 0.15 ? 0.15 : Math.abs(h), r = (a * a + s * s) / (2 * s); return { r, cy: s - r, V: PI * s * (3 * a * a + s * s) / 6 }; };
  G.hauteur = (V, a) => { let h = 0; let bas = 0, haut = 60; for (let i = 0; i < 40; i++) { h = (bas + haut) / 2; (PI * h * (3 * a * a + h * h) / 6 < V) ? (bas = h) : (haut = h); } return h; };

  /* ---- création ---- */
  B.creer = (x, y, z, r, o) => {
    const b = Object.assign({ id: ++numero, x, y, z, ax: x, ay: y, az: z, vx: 0, vy: 0, vz: 0, r, V: volume(r), Q: new Float64Array(6), Qa: new Float64Array(6), Qv: new Float64Array(6), Qc: new Float64Array(6), Qca: new Float64Array(6),
      age: 0, vie: hasard.entre(28, 75), a: hasard.entre(-20, 130), b: hasard.entre(0.45, 0.95), rot: hasard() * 6.283, vrot: hasard.entre(-0.35, 0.35), but: null, tBut: 0, paire: null, fixe: false, grande: false, touche: 0 }, o);
    b.w = 2 * PI * Math.min(7, Math.max(1.5, 4.6 * Math.pow(3 / r, 1.2))); b.am = 1.1 + 2.2 / Math.max(1, r);
    B.liste.push(b); return b;
  };
  B.poserGrande = (r) => {
    if (B.grande && B.liste.includes(B.grande)) B.liste.splice(B.liste.indexOf(B.grande), 1);
    r = r || 9.2; const a = B.anneau.a, b = B.creer(0, Math.sqrt(r * r - a * a), 0, r, { fixe: true, grande: true, a: 0, b: 1, rot: 0, vrot: 0, vie: 1e9 });
    B.poche.h = 0; B.poche.V = 0; B.poche.v = 0; return (B.grande = b);
  };
  B.arrivee = (n) => { for (let i = 0; i < n; i++) B.file.push(B.t + 0.05 + i * 0.045 + hasard() * 0.1); };
  const naitreFenetre = () => {
    const h = hasard, r = 0.75 + 2.9 * Math.pow(h(), 2.1), but = [h.entre(-17, 17), h.entre(-3, 14), h.entre(-16, 8)];
    const b = B.creer(h.entre(-30, 2), h.entre(4, 17), h.entre(-75, -48), r); const T = h.entre(1.3, 2.3);
    b.vx = (but[0] - b.x) / T; b.vy = (but[1] - b.y) / T; b.vz = (but[2] - b.z) / T; secouer(b, 0.14); return b;
  };
  const secouer = B.secouer = (b, e) => { for (let i = 0; i < 6; i++) b.Q[i] += e * (hasard() - 0.5); const t = (b.Q[0] + b.Q[1] + b.Q[2]) / 3; b.Q[0] -= t; b.Q[1] -= t; b.Q[2] -= t; };
  /* rafale de petites, lancées depuis un point dans une direction */
  B.rafale = (p, d, n) => { const s = Math.hypot(d[0], d[1], d[2]) || 1; for (let i = 0; i < n && B.liste.length < B.max; i++) { const r = hasard.entre(0.35, 1.25), v = hasard.entre(22, 58), k = i / n; const b = B.creer(p[0] + d[0] / s * k * 9 + hasard.entre(-1.4, 1.4), p[1] + d[1] / s * k * 9 + hasard.entre(-1.4, 1.4), p[2] + d[2] / s * k * 9 + hasard.entre(-2.4, 2.4), r); b.vx = d[0] / s * v + hasard.entre(-7, 7); b.vy = d[1] / s * v + hasard.entre(-5, 9); b.vz = d[2] / s * v + hasard.entre(-9, 9); b.vie = hasard.entre(12, 40); secouer(b, 0.3); } };
  B.brise = (p, v) => { B.brises.push({ p, v, t: 0.5 }); if (B.brises.length > 8) B.brises.shift(); };

  /* ---- ce qu'une bulle contient : 'fumee' (b.fumee) ou 'poupees' (b.dedans : bulles gigognes, chacune repérée par rapport à celle qui la porte) ---- */
  B.remplir = (b, genre) => {
    if (genre === 'fumee') b.fumee = { d: 1, g: hasard() * 100, sens: hasard() < 0.5 ? -1 : 1 };
    else if (genre === 'poupees') { b.dedans = []; let r = b.r; for (let i = 0; i < 3 && r > 0.8; i++) { r *= hasard.entre(0.56, 0.64); b.dedans.push(gigogne(r)); } }
    return b;
  };
  const gigogne = (r) => ({ r, V: volume(r), o: [hasard.entre(-0.1, 0.1) * r, hasard.entre(-0.2, 0.05) * r, hasard.entre(-0.1, 0.1) * r], oa: [0, 0, 0], v: [0, 0, 0], Q: new Float64Array(6), Qa: new Float64Array(6), Qv: new Float64Array(6), Qc: new Float64Array(6), Qca: new Float64Array(6), a: hasard.entre(-20, 160), b: hasard.entre(0.6, 1), rot: hasard() * 6.28, vrot: hasard.entre(-0.6, 0.6), g: hasard() * 50, fixe: false, w: 2 * PI * Math.min(7, Math.max(1.5, 4.6 * Math.pow(3 / r, 1.2))) });
  const bercer = (b, dt) => {
    /* l'air enfermé suit avec retard ; un coussin d'air les empêche de se toucher */
    let R = b.r, vx = b.vx || 0, vy = b.vy || 0, vz = b.vz || 0; const p = b.pv || (b.pv = [vx, vy, vz]), ac = [(vx - p[0]), (vy - p[1]), (vz - p[2])]; b.pv = [vx, vy, vz];
    for (const c of b.dedans) {
      c.oa = c.o.slice(); c.Qa.set(c.Q); const t = B.t + c.g, jeu = R - c.r - 0.05 * R, but = [0.30 * jeu * Math.sin(t * 0.9), jeu * (-0.22 + 0.30 * Math.sin(t * 0.63)), 0.30 * jeu * Math.cos(t * 0.77)];
      const l = Math.hypot(...c.o) || 1e-6, mur = Math.max(0, l / jeu - 0.72); for (let i = 0; i < 3; i++) { c.v[i] += -ac[i] * 0.55 + ((but[i] - c.o[i]) * 5 - c.v[i] * 1.5 - c.o[i] / l * mur * 260 * jeu) * dt; c.o[i] += c.v[i] * dt; }
      const l2 = Math.hypot(...c.o); if (l2 > jeu * 0.985) for (let i = 0; i < 3; i++) c.o[i] *= jeu * 0.985 / l2;
      if (mur > 0) { const n = c.o.map((v) => v / l); ajouterAxe(c.Qv, n, -mur * 26 * dt); } for (let i = 0; i < 6; i++) { c.Qv[i] += (-c.w * c.w * c.Q[i] - 3 * c.Qv[i]) * dt; c.Q[i] = Math.max(-0.2, Math.min(0.2, c.Q[i] + c.Qv[i] * dt)); }
      c.rot += c.vrot * dt; R = c.r;
    }
  };
  const liberer = (b) => {
    if (b.fumee) { B.volutes.push({ x: b.x, y: b.y, z: b.z, vx: b.vx * 0.4, vy: b.vy * 0.4 + 0.6, vz: b.vz * 0.4, r: b.r, t: 0, g: b.fumee.g, sens: b.fumee.sens, rot: b.rot, age: b.age }); if (B.volutes.length > 6) B.volutes.shift(); }
    if (b.dedans && b.dedans.length) { const c = b.dedans[0], n = B.creer(b.x + c.o[0], b.y + c.o[1], b.z + c.o[2], c.r, { age: 1, a: c.a, b: c.b, rot: c.rot, vrot: c.vrot, dedans: b.dedans.slice(1) }); n.Q.set(c.Q); n.Qv.set(c.Qv); n.vx = b.vx + c.v[0]; n.vy = b.vy + c.v[1]; n.vz = b.vz + c.v[2]; secouer(n, 0.12); }
  };

  /* ---- souffler à l'anneau ---- */
  B.souffler = (oui) => {
    const P = B.poche;
    if (oui && !P.souffle) { P.souffle = true; P.temps = 0; }
    else if (!oui && P.souffle) { P.souffle = false; relacher(); }
  };
  const detacher = (g) => { /* la grande quitte l'anneau : elle s'étire, puis tremble */
    g.fixe = false; g.vy = 9; g.vz = -1.5; g.y += 0.8; g.ay = g.y; g.vie = g.age + 90; const e = 0.13; g.Q[1] += e; g.Q[0] -= e / 2; g.Q[2] -= e / 2; B.poche.h = 0.8; B.poche.v = -9; B.poche.V = 0; B.evenements.push({ genre: 'depart', bulle: g }); nouer(g, g.r);
  };
  /* col : ce qui relie encore la bulle à l'anneau, le temps de s'étirer puis de se pincer. k → { th : angle de la jonction sous la bulle, p : pincement 0..1 } */
  G.col = (k, t) => { const s = Math.min(1, Math.max(0, t / k.T)); return { s, th: k.th0 * (1 - 0.72 * s * s), p: Math.pow(s, 1.7) }; };
  const nouer = (b, r) => { B.col = { b, t: 0, T: 0.40, th0: Math.min(1.1, Math.asin(Math.min(0.95, B.anneau.a * 0.92 / r))) }; };
  B.detacher = () => { if (B.grande && B.grande.fixe) detacher(B.grande); };
  const relacher = () => {
    const P = B.poche, a = B.anneau.a; if (P.V < 1) return;
    const c = G.calotte(P.h, a);
    if (P.h > a * 0.95) {
      const r = rayonDe(P.V), grosse = c.r > 8.5;
      if (grosse) { const b = B.poserGrande(c.r); b.a = 150; if (B.prochain) B.remplir(b, B.prochain); return; }
      const b = B.creer(0, Math.max(c.cy + 0.6, r * 0.9), 0, r, { a: 120, b: 0.8, rot: 0, age: 1, tBut: B.t + 6, but: [hasard.entre(-9, 9), hasard.entre(8, 13), hasard.entre(-8, 2)] });
      b.ay = b.y; const e = 0.2; b.Q[1] += e; b.Q[0] -= e / 2; b.Q[2] -= e / 2; b.vy = 12; b.vz = hasard.entre(-3, 1); b.vx = hasard.entre(-3, 3); P.h = 1.2; P.v = -14; P.V = 0; if (B.prochain) B.remplir(b, B.prochain); B.evenements.push({ genre: 'depart', bulle: b }); nouer(b, r);
    } else { P.V = 0; P.v = -12; }
  };

  /* ---- éclater ---- */
  B.eclater = (b, dir) => {
    const i = B.liste.indexOf(b); if (i < 0) return; B.liste.splice(i, 1);
    const ev = { genre: 'eclat', bulle: b, dir: dir || [0, 1, 0], paire: null, t: B.t };
    if (b.paire) { const p = b.paire, g = p.g; ev.paire = { u: b === p.a ? p.u.slice() : p.u.map((v) => -v), x: b === p.a ? g.x1 : g.d - g.x1 }; separer(p, b); }
    if (B.grande === b) B.grande = null;
    for (const o of B.liste) { const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d = Math.hypot(dx, dy, dz) + 0.1, s = 26 * b.r * b.r / (d * d + b.r * b.r) / Math.max(0.6, Math.sqrt(o.r)); if (!o.fixe && !o.paire) { o.vx += dx / d * s; o.vy += dy / d * s; o.vz += dz / d * s; } if (d < b.r * 3 + o.r) secouer(o, Math.min(0.12, s * 0.02)); }
    B.evenements.push(ev); if (b.fumee || b.dedans) liberer(b);
  };
  const separer = (p, morte) => {
    B.paires.splice(B.paires.indexOf(p), 1);
    for (const b of [p.a, p.b]) { b.paire = null; if (b === morte) continue;
      /* l'ancienne paroi reste, libre d'un côté : elle gonfle jusqu'à la sphère, la dépasse, tremble (cic : direction, distance du plan, hauteur de la calotte) */
      const g = p.g, a = b === p.a, u = p.u, r0 = b.r, c = a ? g.x1 : g.d - g.x1; b.r = rayonDe(b.V); b.Q.fill(0); b.Qv.fill(0); b.Qa.fill(0);
      b.cic = { u: a ? u.slice() : u.map((v) => -v), c, r0, h: (a ? 1 : -1) * g.hw, h0: (a ? 1 : -1) * g.hw, v: 0, t: 0 }; b.vx = p.vx; b.vy = p.vy; b.vz = p.vz; }
  };
  /* Q += e (n nᵀ − ½(I − n nᵀ)) : allonge de e suivant n à volume constant (premier ordre) */
  const ajouterAxe = (Q, n, e) => { const k = 1.5 * e, m = -0.5 * e; Q[0] += k * n[0] * n[0] + m; Q[1] += k * n[1] * n[1] + m; Q[2] += k * n[2] * n[2] + m; Q[3] += k * n[0] * n[1]; Q[4] += k * n[0] * n[2]; Q[5] += k * n[1] * n[2]; };
  /* demi-largeur de l'ellipsoïde dans la direction n (support), avec ou sans l'écrasement de contact */
  const support = B.support = (b, n, c) => {
    const Q = b.Q, C = b.Qc, s = c ? 1 : 0, k = b.fixe ? 0.25 : 1; const q = (i) => Q[i] * k + s * C[i];
    return b.r * Math.hypot((1 + q(0)) * n[0] + q(3) * n[1] + q(4) * n[2], q(3) * n[0] + (1 + q(1)) * n[1] + q(5) * n[2], q(4) * n[0] + q(5) * n[1] + (1 + q(2)) * n[2]);
  };

  /* ---- accoler ---- */
  B.accoler = (a, b) => {
    if (a.paire || b.paire || a.fixe || b.fixe) return null; if (a.V > b.V) { const x = a; a = b; b = x; }
    const e = G.equilibre(a.V, b.V), u = [b.x - a.x, b.y - a.y, b.z - a.z], d = Math.hypot(...u) || 1; u.forEach((v, i) => { u[i] = v / d; });
    const ma = a.V, mb = b.V, m = ma + mb;
    const p = { a, b, u, ua: u.slice(), e, t: 0, d0: Math.min(d, (a.r + b.r) * 0.999), ra: a.r, rb: b.r, ma, mb, m, x: (a.x * ma + b.x * mb) / m, y: (a.y * ma + b.y * mb) / m, z: (a.z * ma + b.z * mb) / m, vx: (a.vx * ma + b.vx * mb) / m, vy: (a.vy * ma + b.vy * mb) / m, vz: (a.vz * ma + b.vz * mb) / m, w: [hasard.entre(-0.35, 0.35), hasard.entre(-0.5, 0.5), hasard.entre(-0.35, 0.35)], g: null };
    a.paire = b.paire = p; a.Q.fill(0); b.Q.fill(0); a.Qv.fill(0); b.Qv.fill(0); a.Qc.fill(0); b.Qc.fill(0); B.paires.push(p); placer(p); B.evenements.push({ genre: 'accolade', paire: p }); return p;
  };
  const placer = (p) => {
    const f = 1 - Math.exp(-7 * p.t), vib = Math.exp(-4.2 * p.t) * Math.cos(17 * p.t);
    p.a.r = p.ra + (p.e.r1 - p.ra) * f; p.b.r = p.rb + (p.e.r2 - p.rb) * f; const eq = Math.sqrt(p.a.r * p.a.r + p.b.r * p.b.r - p.a.r * p.b.r);
    let d = p.e.d + (p.d0 - p.e.d) * vib; d = Math.max(eq * 0.86, Math.min((p.a.r + p.b.r) * 0.9995, d)); const g = p.g = G.accolees(p.a.r, p.b.r, d);
    const A = p.a, C = p.b, ka = p.mb / p.m * g.d, kb = p.ma / p.m * g.d, u = p.u; A.x = p.x - u[0] * ka; A.y = p.y - u[1] * ka; A.z = p.z - u[2] * ka; C.x = p.x + u[0] * kb; C.y = p.y + u[1] * kb; C.z = p.z + u[2] * kb;
    A.vx = C.vx = p.vx; A.vy = C.vy = p.vy; A.vz = C.vz = p.vz;
  };

  /* ---- vent : brise de la fenêtre, air chaud, remous, retour doux vers la scène ---- */
  const air = [0, 0, 0];
  const souffleEn = (x, y, z, r, t) => {
    const k = B.vent, s = Math.sin, c = Math.cos;
    air[0] = k * (3.2 * s(y * 0.13 + t * 0.31) + 2.4 * s(z * 0.17 - t * 0.23 + 1.3) + 1.1 * s(y * 0.41 + z * 0.3 + t * 0.7));
    air[1] = k * (2.6 * s(x * 0.12 + t * 0.27 + 2) + 1.6 * c(z * 0.21 + t * 0.35)) - 0.3 - 0.5 * r / 3 + 1.6 * Math.exp(-(x * x + z * z) / 160);
    air[2] = k * (2.2 * c(x * 0.15 - t * 0.21) + 1.3 * s(y * 0.24 + t * 0.29));
    const h = (v, a, b) => (v < a ? a - v : v > b ? b - v : 0);
    const large = 16 - z * 0.30, haut = 13.5 - z * 0.18; air[0] += h(x, -large + r, large - r) * 1.1; air[1] += h(y, -3.5 + r, haut - r) * 1.2; air[2] += h(z, -20, 9 - r) * 0.8;
    for (const b of B.brises) { const dx = x - b.p[0], dy = y - b.p[1], dz = (z - b.p[2]) * 0.45, q = Math.exp(-(dx * dx + dy * dy + dz * dz) / 60) * Math.min(1, b.t * 3); air[0] += b.v[0] * q; air[1] += b.v[1] * q; air[2] += b.v[2] * q; }
  };

  const n = [0, 0, 0];
  const deplacer = (b, s) => { if (b.fixe) return; const p = b.paire; if (!p) { b.x += n[0] * s; b.y += n[1] * s; b.z += n[2] * s; return; } for (const q of [p, p.a, p.b]) { q.x += n[0] * s; q.y += n[1] * s; q.z += n[2] * s; } };
  /* dernier mot de chaque pas : chacune s'aplatit de sa part jusqu'au plan commun ; ce que la forme ne peut absorber, la position le rend */
  const ecraser = () => {
    const L = B.liste, V = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], C = L[j], S = (A.r + C.r) * 1.5, x = C.x - A.x, y = C.y - A.y, z = C.z - A.z; if (!(A.paire && A.paire === C.paire) && !(A.fixe && C.fixe) && x * x + y * y + z * z < S * S) V.push(A, C); }
    for (const b of L) b.Qc.fill(0);
    for (let tour = 0; tour < 14; tour++) {
      const dernier = tour === 13; let encore = false;
      for (let q = 0; q < V.length; q += 2) {
        const A = V[q], C = V[q + 1], dx = C.x - A.x, dy = C.y - A.y, dz = C.z - A.z, d2 = dx * dx + dy * dy + dz * dz;
        const d = Math.sqrt(d2) || 1e-3; n[0] = dx / d; n[1] = dy / d; n[2] = dz / d;
        const e = support(A, n, 1) + support(C, n, 1) - d; if (e <= 0) continue;
        /* ce qui peut encore plier : 28 % du rayon au plus, une grande posée et des accolées restent rondes */
        const pa = -(A.Qc[0] * n[0] * n[0] + A.Qc[1] * n[1] * n[1] + A.Qc[2] * n[2] * n[2] + 2 * (A.Qc[3] * n[0] * n[1] + A.Qc[4] * n[0] * n[2] + A.Qc[5] * n[1] * n[2])), pc = -(C.Qc[0] * n[0] * n[0] + C.Qc[1] * n[1] * n[1] + C.Qc[2] * n[2] * n[2] + 2 * (C.Qc[3] * n[0] * n[1] + C.Qc[4] * n[0] * n[2] + C.Qc[5] * n[1] * n[2]));
        const la = A.fixe || A.paire ? 0 : Math.max(0, 0.28 - Math.max(0, pa)) * A.r, lc = C.fixe || C.paire ? 0 : Math.max(0, 0.28 - Math.max(0, pc)) * C.r, tot = la + lc, pris = Math.min(e, tot);
        if (pris > 0) { if (pris > 0.01 * A.r) encore = true; ajouterAxe(A.Qc, n, -pris * la / tot / A.r); ajouterAxe(C.Qc, n, -pris * lc / tot / C.r); }
        const reste = (e - pris) * 1.1; if (reste > 1e-3 * A.r && !dernier) { encore = true; const ma = A.fixe ? 1e9 : A.paire ? A.paire.m : A.V, mc = C.fixe ? 1e9 : C.paire ? C.paire.m : C.V; deplacer(A, -reste * mc / (ma + mc)); deplacer(C, reste * ma / (ma + mc)); }
      }
      if (!encore) break;
    }
  };
  B.pas = (dt) => {
    B.t += dt; const L = B.liste;
    while (B.file.length && B.file[0] <= B.t) { B.file.shift(); if (L.length < B.max) naitreFenetre(); }
    for (let i = B.brises.length; i--;) if ((B.brises[i].t -= dt) <= 0) B.brises.splice(i, 1);
    /* poche */
    const P = B.poche, a = B.anneau.a;
    if (P.souffle) {
      P.temps += dt;
      if (B.grande && B.grande.fixe) { const g = B.grande; if (P.temps > 0.35) detacher(g); else { g.Qv[1] += dt * 1.2; g.Qv[0] -= dt * 0.6; g.Qv[2] -= dt * 0.6; } }
      else if (!B.grande || !B.grande.fixe) { P.V = Math.min(3300, P.V + dt * 720 * Math.min(1, 0.25 + P.temps * 0.5)); const h = G.hauteur(P.V, a); P.h += (h - P.h) * Math.min(1, dt * 14); P.v = 0; if (P.V >= 3300) { P.souffle = false; relacher(); } }
    } else { P.v += (-160 * P.h - 3.4 * P.v) * dt; P.h += P.v * dt; }
    /* vol */
    for (const b of L) {
      b.ax = b.x; b.ay = b.y; b.az = b.z; b.Qa.set(b.Q); b.Qca.set(b.Qc); b.Qc.fill(0); b.age += dt; b.rot += b.vrot * dt; b.touche = Math.max(0, b.touche - dt);
      if (b.fixe) { const but = Math.sqrt(Math.max(0, b.r * b.r - a * a)); b.y = but; if (b.a > 0) b.a = Math.max(0, b.a - dt * 25); }
      else if (!b.paire) {
        souffleEn(b.x, b.y, b.z, b.r, B.t);
        /* chacune a son coin de pièce, qui change de temps en temps : la troupe s'étale au lieu de couler en file */
        if (!b.grande) { if (B.t > b.tBut) { b.tBut = B.t + hasard.entre(6, 14); const z = hasard.entre(-17, 6), l = 15 - z * 0.3; b.but = [hasard.entre(-l, l), hasard.entre(-2.5, 13 - z * 0.18), z]; } const q = B.vent * 0.42; air[0] = air[0] * 0.55 + (b.but[0] - b.x) * q; air[1] = air[1] * 0.55 + (b.but[1] - b.y) * q; air[2] = air[2] * 0.55 + (b.but[2] - b.z) * q; }
        const tau = 0.45 + 0.12 * b.r, k = 1 - Math.exp(-dt / tau);
        b.vx += (air[0] - b.vx) * k; b.vy += (air[1] - b.vy) * k; b.vz += (air[2] - b.vz) * k;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      }
    }
    for (const p of B.paires) {
      p.t += dt; p.ua = p.u.slice(); souffleEn(p.x, p.y, p.z, p.b.r, B.t); const k = 1 - Math.exp(-dt / 0.9);
      p.vx += (air[0] - p.vx) * k; p.vy += (air[1] - p.vy) * k; p.vz += (air[2] - p.vz) * k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const w = p.w, u = p.u, c = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]]; for (let i = 0; i < 3; i++) u[i] += c[i] * dt; const l = Math.hypot(...u); for (let i = 0; i < 3; i++) u[i] /= l; placer(p);
    }
    /* contacts */
    let aAccoler = null;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], C = L[j]; if (A.paire && A.paire === C.paire) continue; if (A.fixe && C.fixe) continue;
      const dx = C.x - A.x, dy = C.y - A.y, dz = C.z - A.z, S = (A.r + C.r) * 1.4, d2 = dx * dx + dy * dy + dz * dz; if (d2 > S * S) continue;
      const d = Math.sqrt(d2) || 1e-3; n[0] = dx / d; n[1] = dy / d; n[2] = dz / d;
      const sa = support(A, n), sc = support(C, n), e = sa + sc - d; if (e <= 0) continue;
      const pa = A.paire, pc = C.paire, ma = A.fixe ? 1e9 : pa ? pa.m : A.V, mc = C.fixe ? 1e9 : pc ? pc.m : C.V, mu = ma * mc / (ma + mc), min = Math.min(A.r, C.r);
      const ia = ma > 1e8 ? 0 : mc / (ma + mc), ic = mc > 1e8 ? 0 : ma / (ma + mc);
      const vr = (C.vx - A.vx) * n[0] + (C.vy - A.vy) * n[1] + (C.vz - A.vz) * n[2], w = 13 - Math.min(5, min), acc = Math.max(0, w * w * e - 5.5 * vr) * dt + (e > 0.5 * min ? Math.max(0, -vr) * 0.8 : 0);
      const pousser = (b, s) => { const p = b.paire; if (p) { p.vx += n[0] * s; p.vy += n[1] * s; p.vz += n[2] * s; } else if (!b.fixe) { b.vx += n[0] * s; b.vy += n[1] * s; b.vz += n[2] * s; } };
      pousser(A, -acc * ia); pousser(C, acc * ic);
      if (!pa) ajouterAxe(A.Qv, n, -e / A.r * dt * 22); if (!pc) ajouterAxe(C.Qv, n, -e / C.r * dt * 22);
      /* un contact lent et assez long : une paroi commune se forme (une fois sur trois environ) */
      A.touche += 2 * dt; C.touche += 2 * dt;
      if (!aAccoler && !pa && !pc && !A.fixe && !C.fixe && Math.abs(vr) < 5 && A.touche > 0.16 && B.paires.length < 6 && Math.min(A.r, C.r) > 0.6 && hasard() < B.colle * dt * 30) aAccoler = [A, C];
    }
    if (aAccoler) B.accoler(aAccoler[0], aAccoler[1]);
    for (const b of L) if (b.cic) { const k = b.cic, hf = b.r - Math.min(k.c, b.r * 0.98); k.t += dt; k.v += (b.w * b.w * 0.55 * (hf - k.h) - 1.5 * k.v) * dt; k.h += k.v * dt; if (k.h >= hf || k.t > 1.5) { ajouterAxe(b.Qv, k.u, Math.min(2.2, Math.max(0, k.v) / b.r * 0.55)); b.cic = null; } }
    if (B.col) { const k = B.col; k.t += dt; if (k.t >= k.T || !L.includes(k.b)) { if (L.includes(k.b)) { k.b.Qv[1] -= 2.6; k.b.Qv[0] += 1.3; k.b.Qv[2] += 1.3; } P.h = 1.1; P.v = -11; P.V = 0; B.col = null; } }
    /* oscillations propres */
    for (const b of L) { const w2 = b.w * b.w, am = 2 * b.am; for (let i = 0; i < 6; i++) { b.Qv[i] += (-w2 * b.Q[i] - am * b.Qv[i]) * dt; b.Q[i] += b.Qv[i] * dt; if (b.Q[i] > 0.28) b.Q[i] = 0.28; else if (b.Q[i] < -0.28) b.Q[i] = -0.28; } }
    /* fin de vie : le sommet, trop mince, cède */
    for (let i = L.length; i--;) { const b = L[i]; if (b && b.age > b.vie) { const t = hasard() * 6.283, s = 0.35 * hasard(); B.eclater(b, [Math.cos(t) * s, Math.sqrt(1 - s * s), Math.sin(t) * s]); } }
    ecraser();
    for (const b of L) if (b.dedans) bercer(b, dt);
    for (let i = B.volutes.length; i--;) { const v = B.volutes[i]; v.t += dt; if (v.t > 6) { B.volutes.splice(i, 1); continue; } souffleEn(v.x, v.y, v.z, 1, B.t); const k = dt * 0.7; v.vx += (air[0] * 0.6 - v.vx) * k; v.vy += (1.9 - v.vy) * k; v.vz += (air[2] * 0.6 - v.vz) * k; v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt; }
  };
  B.volee = (genre) => { const b = naitreFenetre(); b.r = 3.3; b.V = volume(3.3); b.w = 2 * PI * 4; b.am = 1.8; b.vie = 70; return B.remplir(b, genre); };
  B.vider = () => { B.col = null; B.volutes.length = 0; B.liste.length = 0; B.paires.length = 0; B.file.length = 0; B.grande = null; B.poche.h = B.poche.v = B.poche.V = 0; B.poche.souffle = false; };
  /* bulle touchée par un rayon : la plus proche, avec la direction matérielle du point (repère de la bulle au repos) */
  B.viser = (o, d) => {
    let mieux = null;
    for (const b of B.liste) {
      const x = o[0] - b.x, y = o[1] - b.y, z = o[2] - b.z, h = x * d[0] + y * d[1] + z * d[2], tol = b.r < 2.2 ? 1.25 : 1.02, R = b.r * tol, q = h * h - (x * x + y * y + z * z - R * R); if (q < 0) continue;
      const t = -h - Math.sqrt(q); if (t < 1 || (mieux && t > mieux.t)) continue; const n = [x + d[0] * t, y + d[1] * t, z + d[2] * t], l = Math.hypot(...n); mieux = { b, t, n: n.map((v) => v / l) };
    }
    return mieux;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
