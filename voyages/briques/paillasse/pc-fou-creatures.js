/* Paillasse & Compagnie · pc-fou-creatures.js : les anciennes expériences (PAPIER § 6).
 *   obj:bocaux-yeux (et obj:oeil-poisson, poulpe, cornichon, cerveau, meduse, patate) · obj:plante (douze attitudes) · obj:echecs (la moisissure, coups légaux)
 * Le haut du fichier (PC.fou.echecs) est de la logique pure : il se charge dans Node. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};

/* ═══ les échecs : case = 8 × rangée + colonne, rangée 0 du côté des blancs ; majuscules = blancs ═══ */
const E = F.echecs = {};
E.neuf = () => ({ c: ('RNBQKBNR' + 'PPPPPPPP' + '.'.repeat(32) + 'pppppppp' + 'rnbqkbnr').split(''), trait: 'b', roque: 'KQkq', ep: -1 });
const blanc = (p) => p >= 'A' && p <= 'Z', campDe = (p) => (p === '.' ? null : blanc(p) ? 'b' : 'n');
const SAUTS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], DROITES = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAGS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const vise = (c, s, camp) => { /* la case s est-elle attaquée par `camp` ? */
  const x = s & 7, y = s >> 3, p = (dx, dy) => (x + dx < 0 || x + dx > 7 || y + dy < 0 || y + dy > 7 ? null : c[(y + dy) * 8 + x + dx]), de = (q, lettres) => q && campDe(q) === camp && lettres.includes(q.toLowerCase());
  const sens = camp === 'b' ? -1 : 1; if (de(p(1, sens), 'p') || de(p(-1, sens), 'p')) return true;
  for (const [dx, dy] of SAUTS) if (de(p(dx, dy), 'n')) return true;
  for (const [dirs, l] of [[DROITES, 'rq'], [DIAGS, 'bq']]) for (const [dx, dy] of dirs) for (let i = 1; i < 8; i++) { const q = p(dx * i, dy * i); if (q === null) break; if (q !== '.') { if (de(q, l)) return true; break; } }
  for (const [dx, dy] of DROITES.concat(DIAGS)) if (de(p(dx, dy), 'k')) return true;
  return false;
};
E.echec = (p, camp) => vise(p.c, p.c.indexOf(camp === 'b' ? 'K' : 'k'), camp === 'b' ? 'n' : 'b');
E.jouer = (p, m) => {
  const c = p.c.slice(), pi = c[m.de], t = pi.toLowerCase(), prise = m.ep ? c[m.a + (blanc(pi) ? -8 : 8)] : c[m.a];
  c[m.a] = m.promo ? (blanc(pi) ? m.promo.toUpperCase() : m.promo) : pi; c[m.de] = '.';
  if (m.ep) c[m.a + (blanc(pi) ? -8 : 8)] = '.';
  if (m.roque) { const [a, b] = m.a > m.de ? [m.de + 3, m.de + 1] : [m.de - 4, m.de - 1]; c[b] = c[a]; c[a] = '.'; }
  let roque = p.roque; const perd = (s, l) => { if (m.de === s || m.a === s) for (const x of l) roque = roque.replace(x, ''); };
  perd(4, 'KQ'); perd(60, 'kq'); perd(7, 'K'); perd(0, 'Q'); perd(63, 'k'); perd(56, 'q');
  return { c, trait: p.trait === 'b' ? 'n' : 'b', roque, ep: t === 'p' && Math.abs(m.a - m.de) === 16 ? (m.a + m.de) / 2 : -1, prise: prise !== '.' ? prise : null };
};
E.coups = (p) => {
  const c = p.c, camp = p.trait, l = [], adv = camp === 'b' ? 'n' : 'b';
  const met = (de, a, o) => l.push(Object.assign({ de, a }, o));
  for (let s = 0; s < 64; s++) {
    if (campDe(c[s]) !== camp) continue; const t = c[s].toLowerCase(), x = s & 7, y = s >> 3;
    const va = (dx, dy) => { const X = x + dx, Y = y + dy; if (X < 0 || X > 7 || Y < 0 || Y > 7) return false; const a = Y * 8 + X; if (campDe(c[a]) === camp) return false; met(s, a); return c[a] === '.'; };
    if (t === 'p') { const d = camp === 'b' ? 1 : -1, dep = camp === 'b' ? 1 : 6, fin = camp === 'b' ? 7 : 0;
      const pousse = (a, o) => { if ((a >> 3) === fin) for (const q of 'qrbn') met(s, a, Object.assign({ promo: q }, o)); else met(s, a, o); };
      const a1 = s + 8 * d; if (c[a1] === '.') { pousse(a1); if (y === dep && c[a1 + 8 * d] === '.') met(s, a1 + 8 * d); }
      for (const dx of [-1, 1]) { if (x + dx < 0 || x + dx > 7) continue; const a = a1 + dx; if (campDe(c[a]) === adv) pousse(a); else if (a === p.ep) met(s, a, { ep: true }); }
    } else if (t === 'n') for (const [dx, dy] of SAUTS) va(dx, dy);
    else if (t === 'k') { for (const [dx, dy] of DROITES.concat(DIAGS)) va(dx, dy);
      const base = camp === 'b' ? 4 : 60; if (s === base && !vise(c, s, adv)) { const [K, Q] = camp === 'b' ? ['K', 'Q'] : ['k', 'q'];
        if (p.roque.includes(K) && c[s + 1] === '.' && c[s + 2] === '.' && !vise(c, s + 1, adv)) met(s, s + 2, { roque: true });
        if (p.roque.includes(Q) && c[s - 1] === '.' && c[s - 2] === '.' && c[s - 3] === '.' && !vise(c, s - 1, adv)) met(s, s - 2, { roque: true }); } }
    else { const dirs = t === 'r' ? DROITES : t === 'b' ? DIAGS : DROITES.concat(DIAGS); for (const [dx, dy] of dirs) for (let i = 1; i < 8; i++) if (!va(dx * i, dy * i)) break; }
  }
  return l.filter((m) => !E.echec(E.jouer(p, m), camp));
};
E.perft = (p, n) => (n === 0 ? 1 : E.coups(p).reduce((t, m) => t + E.perft(E.jouer(p, m), n - 1), 0));
/* niveau débutant : prend ce qui traîne, évite de donner trop, hésite beaucoup */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
E.choisir = (p, al) => {
  let best = null, sb = -1e9;
  for (const m of E.coups(p)) { const q = E.jouer(p, m); let s = (q.prise ? VAL[q.prise.toLowerCase()] * 1.1 : 0) + (al() * 1.4) + (m.promo === 'q' ? 8 : m.promo ? -5 : 0);
    const x = m.a & 7, y = m.a >> 3; s += .12 * (3.5 - Math.abs(x - 3.5)) + .08 * (3.5 - Math.abs(y - 3.5));
    if (vise(q.c, m.a, q.trait)) s -= VAL[q.c[m.a].toLowerCase()] * .8;
    if (E.echec(q, q.trait)) s += .5; if (!E.coups(q).length) s += E.echec(q, q.trait) ? 100 : -20;
    if (s > sb) { sb = s; best = m; } }
  return best;
};
if (typeof module !== 'undefined') module.exports = PC;
if (!F.partie || !R.THREE) return;

/* les découpes de images/creatures.webp (copie de planches.json : hors ligne, pas de lecture de fichier) */
const CADRES = { 'plante-dort': [28, 54, 152, 210], 'plante-reveillee': [195, 48, 145, 217], 'plante-vexee': [370, 47, 121, 218], 'plante-dos': [541, 48, 115, 216], 'plante-rit': [694, 46, 120, 218], 'plante-baille': [840, 47, 157, 217], 'plante-surprise': [42, 310, 122, 217], 'plante-dents': [205, 309, 124, 218], 'plante-mache': [370, 309, 121, 218], 'plante-eternue': [528, 311, 139, 216], 'plante-amoureuse': [695, 308, 121, 219], 'plante-non': [856, 309, 142, 219], 'moisi-reflechit': [36, 594, 130, 142], 'moisi-joue': [187, 603, 165, 147], 'moisi-triomphe': [355, 602, 151, 134], 'moisi-furieuse': [521, 585, 147, 150], 'moisi-dort': [681, 635, 146, 96], 'moisi-renverse': [837, 604, 163, 136], 'oeil-poisson': [32, 824, 139, 135], poulpe: [195, 813, 154, 165], cornichon: [391, 805, 93, 172], cerveau: [520, 836, 145, 141], meduse: [684, 796, 144, 183], patate: [855, 815, 130, 163] };
/* les yeux peints (pixels de la planche) : blanc (rx, ry), prunelle, paupière */
const YEUX = { 'oeil-poisson': { peau: '#7fc0c8', l: [[136, 894, 20, 22, 11]] }, poulpe: { peau: '#e88a50', l: [[260, 877, 7.5, 8.5, 4.6], [287, 876, 7.5, 8.5, 4.6]] }, cerveau: { peau: '#f2a9b4', l: [[545, 892, 9, 11, 5.6], [589, 891, 9, 11, 5.6]] }, meduse: { peau: '#a9d8f4', l: [[768, 879, 5, 5.5, 3.8], [795, 879, 5, 5.5, 3.8]], points: true }, patate: { peau: '#c3924a', l: [[915, 846, 9, 9, 4.8], [894, 869, 9.5, 9.5, 5], [934, 869, 9.5, 9.5, 5]] } };

/* une figure découpée, peinte dans sa propre toile (au double) */
const figure = (k, nom, img, o) => {
  const [X, Y, l, h] = CADRES[nom], c = document.createElement('canvas'); c.width = l * 2 + 8; c.height = h * 2 + 8; const g = c.getContext('2d');
  const t = new k.T.CanvasTexture(c); t.colorSpace = k.T.NoColorSpace; t.anisotropy = 4;
  const peindre = (regard, ferme) => {
    g.clearRect(0, 0, c.width, c.height); g.drawImage(img, X, Y, l, h, 4, 4, l * 2, h * 2);
    const y = YEUX[nom]; if (y && regard) y.l.forEach(([ex, ey, rx, ry, rp], i) => { const x = (ex - X) * 2 + 4, yy = (ey - Y) * 2 + 4, r = regard[i % regard.length];
      g.lineWidth = 3; g.strokeStyle = '#24121a';
      if (ferme) { g.fillStyle = y.peau; g.beginPath(); g.ellipse(x, yy, rx * 2 + 2, ry * 2 + 2, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, yy - ry * .7, rx * 1.7, .5, 2.64); g.stroke(); return; }
      g.fillStyle = y.points ? y.peau : '#fbf6e8'; g.beginPath(); g.ellipse(x, yy, rx * 2, ry * 2, 0, 0, 7); g.fill(); if (!y.points) g.stroke();
      const px = x + r[0] * (rx - rp * .8) * 2 + (y.points ? r[0] * 3 : 0), py = yy + r[1] * (ry - rp * .8) * 2 + (y.points ? r[1] * 3 : 0);
      g.fillStyle = '#1a0d16'; g.beginPath(); g.arc(px, py, rp * 1.7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px - rp * .6, py - rp * .7, rp * .55, 0, 7); g.fill(); });
    t.needsUpdate = true;
  };
  return { t, l: c.width, h: c.height, peindre };
};
/* une plaque dont le pied est à l'origine */
const debout = (k, tex) => { const geo = new k.T.PlaneGeometry(1, 1); geo.translate(0, .5, 0); const m = new k.T.Mesh(geo, k.matPeinte(tex, {})); k.scene.add(m); return m; };

/* ═══ les six bocaux qui suivent des yeux ═══ */
F.partie('bocaux', (k) => {
  const { T, G, M, W, L, bloc } = k, et = k.etageres;
  /* nom, étagère, u, hauteur du bocal (pixels), teinte du liquide */
  const LISTE = [['oeil-poisson', et.gh, 166, 94, [.80, .97, .86]], ['poulpe', et.gh, 237, 100, [.87, .95, .98]], ['meduse', et.dh, 1024, 108, [.82, .92, .99]], ['patate', et.dh, 1108, 96, [.97, .94, .80]], ['cornichon', et.db, 1040, 102, [.89, .98, .77]], ['cerveau', et.db, 1110, 96, [.97, .89, .95]]];
  const poses = [], couvercles = [];
  const bocaux = LISTE.map(([nom, e, u, hp, teinte], i) => {
    const z = e.z, x = W(u, 0, z)[0], y = e.yA(x), h = L(hp, z), r = h * .385;
    poses.push({ modele: 'fou-bocal', x, y, z, h, liquide: { t: teinte, n: .84 } });
    couvercles.push(M(G.cylindre(r * .9, h * .09, 24, .006), '#a9713f', 'bois', [x, y + h * 1.035, z]), M(G.tore(r * .86, h * .017, 6, 28), '#d6a63c', 'metal', [x, y + h * .985, z], [Math.PI / 2, 0, 0]));
    k.ombre(x, y, z, r, r * .5);
    const b = { nom, i, x, y, z, h, r, u, v: k.UV(x, y + h * .5, z)[1], fig: null, m: null, tape: 0, cle: '', px: 0, sens: 1 };
    k.image('creatures').then((img) => { b.fig = figure(k, nom, img); b.m = debout(k, b.fig.t); b.m.material = k.matPeinte(b.fig.t, { lumineux: true }); b.m.material.uniforms.uL.value.setRGB(.93, .93, .93); });
    k.zone({ id: 'obj:' + nom, u, v: b.v, r: hp * .46, bas: () => { b.tape = 1; taper(); k.son('toc', u, .5); k.dire('bocal', { id: 'obj:' + nom }); } });
    return b;
  });
  /* le verre des bocaux : reflet réduit au tiers, pour qu'on voie la bête */
  const lj = k.verres(poses, 14, true); lj.lot.maille.material = new T.ShaderMaterial(PC.verre.melange({ uniforms: PC.verre.U, vertexShader: PC.verre.VS, fragmentShader: PC.verre.matiere().fragmentShader.replace('reflets(N, vI.y, vI.z));', 'reflets(N, vI.y, vI.z) * .34);'), side: T.DoubleSide }));
  bloc(couvercles, { gras: 1.7 });
  const coups = []; let dodo = 0;
  const taper = () => { const t = k.etat.t; coups.push(t); while (coups.length && t - coups[0] > 3) coups.shift(); if (coups.length >= 5) { dodo = 4; coups.length = 0; } };
  k.avance((dt, e) => {
    dodo = Math.max(0, dodo - dt); const d = e.doigt, tour = (e.t / .8 | 0) % 9, dans = e.t % .8 < .14;
    for (const b of bocaux) {
      if (!b.m) continue; b.tape = Math.max(0, b.tape - dt * 1.5);
      const gu = d ? Math.max(-1, Math.min(1, (d.u - b.u) / 240)) : Math.sin(e.t * .4 + b.i * 1.7) * .5, gv = d ? Math.max(-1, Math.min(1, (d.v - b.v) / 240)) : Math.sin(e.t * .7 + b.i) * .3;
      const cligne = dodo > 0 || (b.nom !== 'oeil-poisson' && dans && tour === b.i);
      let regard = [[gu, gv]]; if (b.nom === 'patate' && !d) regard = [[Math.sin(e.t * .9), -1], [-1, Math.sin(e.t * 1.3) * .5], [1, Math.cos(e.t * .7)]].map((q) => [q[0] * .8, q[1] * .8]);
      const cle = regard.map((q) => (q[0] * 6 | 0) + ',' + (q[1] * 6 | 0)).join() + cligne; if (cle !== b.cle) { b.cle = cle; b.fig.peindre(regard, cligne); }
      const hc = b.h * (b.nom === 'cornichon' || b.nom === 'meduse' ? .78 : .7), lc = hc * b.fig.l / b.fig.h, saut = Math.sin(b.tape * Math.PI) * .25;
      let dx = gu * b.r * .12, dy = b.h * .08 + Math.sin(e.t * 1.4 + b.i * 2) * b.h * .02, sx = 1, sy = 1 + saut * .4, rz = -gu * .13, rx = gv * .1;
      if (b.nom === 'cornichon') { const a = e.t * .55, p = Math.sin(a); dx = p * (b.r - lc * .42); b.sens = Math.cos(a) > 0 ? 1 : -1; sx = b.sens; dy = b.h * .06 + Math.abs(Math.sin(e.t * 5)) * b.h * .025; rz = Math.sin(e.t * 5) * .06; }
      if (b.nom === 'cerveau') { sy *= 1 - Math.max(0, Math.sin(e.t * (d ? 9 : 2.2))) * (d ? .09 : .03); }
      if (b.nom === 'meduse') { const p = Math.sin(e.t * 2.4); sx = 1 + p * .06; sy *= 1 - p * .08; dy += Math.sin(e.t * 2.4 - 1) * b.h * .04; rz += Math.sin(e.t * .8) * .1; }
      if (b.nom === 'poulpe') { sx = 1 + Math.sin(e.t * 3.1) * .025 * (1 + b.tape * 3); }
      if (b.nom === 'oeil-poisson') { const g = 1 + Math.sin(b.tape * Math.PI) * .25; sx = (gu < -.15 ? -1 : 1) * g; sy = g; }
      b.m.position.set(b.x + dx, b.y + dy, b.z); b.m.scale.set(lc * sx, hc * sy, 1); b.m.rotation.set(rx, gu * .26, rz);
    }
  });
  return { bocaux, dort: () => dodo > 0 };
});

/* ═══ la plante susceptible : douze attitudes ═══ */
F.partie('plante', (k) => {
  const { T, G, M, W, L, bloc } = k, C = PC.PLAN.creatures.plante, Z = -.36, u0 = 1176, v0 = 636;
  const pied = W(u0, v0, Z), h0 = L(186, Z), AT = C.attitudes;
  /* son tonneau */
  const t = [M(G.tour([[0, 0], [.13, 0], [.17, pied[1] * .5, 'rond'], [.135, pied[1]], [0, pied[1]]], 22, .012), '#74452a', 'bois', [pied[0], 0, Z])];
  for (const f of [.16, .36, .64, .9]) t.push(M(G.tore(.135 + .037 * Math.sin(f * Math.PI), .01, 8, 26), '#4f4a55', 'metal', [pied[0], pied[1] * f, Z], [Math.PI / 2, 0, 0]));
  bloc(t); k.ombre(pied[0], pied[1], Z, .09, .05);
  const figs = {}; let plaque = null;
  k.image('creatures').then((img) => { for (const nom of new Set(Object.values(AT))) { figs[nom] = figure(k, nom, img); figs[nom].peindre(); } plaque = debout(k, figs[C.attitudes.arrivee].t); });
  const s = { image: AT.arrivee, veut: null, mord: 0, rebond: 0, reste: 0, suite: null, calme: 0, taps: 0, historique: [] };
  const montrer = (nom) => { if (s.image === nom && !s.veut) { const q = C.suite[nom]; if (q) s.reste = q[1]; return; } s.veut = nom; s.mord = .085; };
  const evenement = (ev) => {
    const nom = AT[ev]; if (!nom) return; const occupee = s.image === AT.raisin || s.image === AT.repue;
    if (occupee && ev !== 'repue') return;
    if (s.image === AT.insiste && ev !== 'arrosee' && ev !== 'raisin') return; /* elle tourne le dos, et y reste */
    if (ev === 'effleuree' && s.image !== AT.reveil && s.image !== C.repos) return;
    s.calme = 0; s.historique.push(ev); if (s.historique.length > 40) s.historique.shift(); montrer(nom); k.son('plante-' + ev, u0, .5);
  };
  k.avance((dt, e) => {
    s.calme += dt;
    if (s.veut) { s.mord -= dt; if (s.mord <= 0) { s.image = s.veut; s.veut = null; s.rebond = 0; const q = C.suite[s.image]; s.suite = q ? q[0] : null; s.reste = q ? q[1] : 0; } }
    else if (s.suite) { s.reste -= dt; if (s.reste <= 0) { const n = s.suite; s.suite = null; montrer(n); } }
    if (s.calme > C.sommeil && s.image !== AT.arrivee && !s.veut) { s.taps = 0; s.suite = null; montrer(AT.arrivee); }
    if (s.calme > 8) s.taps = 0;
    s.rebond += dt;
    const d = e.doigt; if (d && s.image === AT.arrivee && !s.veut && Math.hypot(d.u - u0, d.v - 550) < 250) evenement('reveil');
    if (!plaque) return; const f = figs[s.veut || s.image], g = figs[s.image]; if (!g) return;
    const ecrase = s.veut ? 1 - .2 * (1 - s.mord / .085) : 1 - .2 * Math.exp(-s.rebond * 11) * Math.cos(s.rebond * 26);
    const hauteur = h0 * CADRES[s.image][3] / CADRES[C.repos][3], large = hauteur * g.l / g.h, respire = Math.sin(e.t * (s.image === AT.arrivee ? 1.5 : 2.6)) * .018;
    plaque.material.uniforms.t.value = g.t; plaque.position.set(pied[0], pied[1] - .004, Z); plaque.scale.set(large * (2 - ecrase) * (1 - respire * .5), hauteur * ecrase * (1 + respire), 1); plaque.rotation.z = d && s.image !== AT.insiste ? Math.max(-.07, Math.min(.07, (u0 - d.u) / 5000)) : 0;
  });
  k.ecouter('fumee', () => evenement('fumee')); k.ecouter('menace', () => evenement('menace'));
  let passe = 0;
  k.zone({ id: 'obj:plante', u0: 1115, v0: 455, u1: 1240, v1: 630, bas: () => { passe = 0; }, bouge: (p, d) => { passe = Math.max(passe, Math.hypot(p.x - d.x, p.y - d.y)); if (passe > 12) evenement('effleuree'); }, haut: (p, d, bref) => { if (!bref) return; if (s.image === AT.arrivee) { evenement('reveil'); return; } s.taps++; evenement(s.taps >= 3 ? 'insiste' : 'touchee'); } });
  /* l'arrosoir et le raisin, à lui tendre */
  const offrande = (id, u, v, batir, donne) => { const g = new T.Group(), rep = k.surTable(u, v); g.position.set(...rep); k.scene.add(g); batir(g); const ombre = k.ombre(rep[0], rep[1], rep[2], .06, .03, true); const o = { pos: rep.slice(), cible: null, penche: 0, g };
    const uv = k.UV(rep[0], rep[1] + .06, rep[2]);
    const z = k.zone({ id: 'obj:' + id, prio: 3, u: uv[0], v: uv[1], r: 30, bas: () => k.son('prend', u, .3), bouge: (p) => { const q = p.monde(Z + .05); o.cible = [Math.min(pied[0] - .05, q.x), Math.max(k.TABLE.y, q.y - .05), rep[2] + (Z + .05 - rep[2]) * Math.max(0, Math.min(1, (p.u - u) / Math.max(40, u0 - u)))]; z.u = p.u; z.v = p.v; }, haut: (p) => { if (Math.hypot(p.u - u0, p.v - 540) < 130) donne(o); o.cible = null; z.u = uv[0]; z.v = uv[1]; } });
    k.avance((dt) => { const but = o.cible || rep; for (let i = 0; i < 3; i++) o.pos[i] += (but[i] - o.pos[i]) * Math.min(1, dt * 14); g.position.set(...o.pos); ombre.visible = o.pos[1] < k.TABLE.y + .08; o.penche = Math.max(0, o.penche - dt); g.rotation.z = o.penche > 0 ? -.9 * Math.min(1, o.penche * 3) : 0; g.visible = o.cache ? (o.cache -= dt) <= 0 : true; if (o.cache <= 0) o.cache = 0;
      if (o.penche > .2 && Math.random() < .5) k.bouffee({ x: pied[0] - .02 + k.al(-.04, .04), y: pied[1] + h0 + .03, z: Z + .03, r: .008, etire: 1.6, gonfle: 0, g: -2.4, vie: .5, couleur: '#86c6ee' }); });
    return o; };
  offrande('arrosoir', 1104, 708, (g) => bloc([M(G.tour([[0, 0], [.05, 0], [.046, .085], [.03, .092], [0, .092]], 18, .008), '#4f9a8a', 'metal'), M(G.tube([[.04, .03, 0], [.09, .075, 0], [.12, .11, 0]], .009, 10, 8), '#4f9a8a', 'metal'), M(G.cylindre(.02, .012, 14, .002), '#e9b53c', 'metal', [.125, .115, 0], [0, 0, -.75]), M(G.tube([[-.035, .085, 0], [-.085, .08, 0], [-.045, .025, 0]], .008, 12, 6), '#3f7a70', 'metal')], { ou: g, gras: 1.6 }), (o) => { o.penche = 1.6; evenement('arrosee'); });
  offrande('raisin', 872, 716, (g) => { const p = []; for (const [x, y, z] of [[0, .018, 0], [-.024, .034, .004], [.022, .036, -.004], [.002, .05, .01], [-.012, .062, -.006], [.016, .064, .002], [.0, .08, 0]]) p.push(M(G.boule(.019, .019, .019, 12), '#7b3a8c', 'caoutchouc', [x, y, z])); p.push(M(G.tube([[0, .09, 0], [.012, .115, 0]], .004, 6, 6), '#6a4a24', 'bois')); bloc(p, { ou: g, gras: 1.4 }); }, (o) => { o.cache = 9; evenement('raisin'); });
  /* un objet de la bobine qu'on lui tend : non */
  k.avance(() => { const b = k.bobine; if (!b) return; for (const o of b.objets) if (o.pris && o.pos[0] > pied[0] - .5 && s.image !== AT.refuse && !s.veut) evenement('refuse'); });
  return { etat: s, evenement };
});

/* ═══ la moisissure joue aux échecs ═══ */
F.partie('echecs', (k) => {
  const { T, G, M, W, L, bloc, nu, etat } = k, C = PC.PLAN.creatures.moisi, AT = C.attitudes, cote = .34, ca = cote / 8;
  const centre = k.surTable(450, 702), bx = centre[0], bz = centre[2], yb = k.TABLE.y + .022;
  const pl = [M(G.boite(cote + .03, .022, cote + .03, .005), '#6a3f26', 'bois', [bx, k.TABLE.y + .011, bz])];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) pl.push(nu(M(G.boite(ca, .004, ca, .0004), (x + y) % 2 ? '#e8d9ae' : '#7a4a30', 'lisse', [bx + (x - 3.5) * ca, yb + .0002, bz + (3.5 - y) * ca])));
  bloc(pl, { gras: 1.4 }); k.ombre(bx, k.TABLE.y, bz, .17, .12);
  const lieu = (s) => [bx + ((s & 7) - 3.5) * ca, yb + .0022, bz + (3.5 - (s >> 3)) * ca];
  /* les pièces */
  const tour = (p, c) => M(G.tour(p.map(([r, y]) => [r * ca, y * ca]), 14, ca * .06), c, 'lisse');
  const PROFILS = { p: [[0, 0], [.3, 0], [.28, .1], [.14, .2], [.1, .55], [.18, .6], [.08, .66], [.18, .82], [0, .98]], r: [[0, 0], [.34, 0], [.3, .14], [.2, .24], [.2, .78], [.31, .82], [.31, 1.08], [0, 1.08]], b: [[0, 0], [.33, 0], [.3, .12], [.13, .28], [.1, .72], [.22, .78], [.1, .84], [.2, 1.02], [.13, 1.24], [0, 1.36]], q: [[0, 0], [.36, 0], [.32, .14], [.15, .32], [.12, 1.0], [.26, 1.08], [.13, 1.14], [.27, 1.42], [.1, 1.4], [.09, 1.56], [0, 1.6]], k: [[0, 0], [.37, 0], [.33, .14], [.16, .32], [.13, 1.06], [.27, 1.14], [.14, 1.2], [.23, 1.46], [0, 1.5]], n: [[0, 0], [.34, 0], [.3, .14], [.18, .28], [0, .3]] };
  const piece = (lettre) => { const t = lettre.toLowerCase(), c = lettre === t ? '#3b2630' : '#d9c79a', g = new T.Group(), p = [tour(PROFILS[t], c)];
    if (t === 'n') { const f = [[-.2, .25], [.2, .25], [.14, .6], [.36, .78], [.34, .98], [.06, .98], [-.02, 1.22], [-.16, 1.02], [-.24, .72]].map(([x, y]) => [x * ca, y * ca]); p.push(M(G.plaque(f, ca * .24, ca * .04), c, 'lisse', null, [0, lettre === t ? -.5 : .5, 0])); }
    if (t === 'k') p.push(M(G.boite(ca * .09, ca * .34, ca * .09, ca * .02), c, 'lisse', [0, ca * 1.66, 0]), M(G.boite(ca * .26, ca * .09, ca * .09, ca * .02), c, 'lisse', [0, ca * 1.7, 0]));
    bloc(p, { ou: g, gras: .9 }); k.sceneFixe.add(g); k.garde.sale = true; return g; };
  let pos = E.neuf(), pieces = new Array(64).fill(null);
  const tombes = [];
  const installer = () => { pieces.forEach((q) => q && q.g.removeFromParent()); tombes.splice(0).forEach((q) => q.g.removeFromParent()); k.garde.sale = true; pieces = new Array(64).fill(null); pos.c.forEach((l, s) => { if (l === '.') return; const q = { g: piece(l), l, x: lieu(s), vers: null, t: 1 }; q.g.position.set(...q.x); pieces[s] = q; }); };
  installer();
  const marques = []; const marqueTex = k.toile(64, 64, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(32, 32, 24, 0, 7); c.stroke(); });
  const marque = (s, coul) => { const q = k.plan(marqueTex, ca * .9, ca * .9, lieu(s), { melange: true, lumineux: true }); q.material.uniforms.uL.value.set(coul); q.position.y += .002; q.rotation.x = -Math.PI / 2; q.renderOrder = 2; marques.push(q); };
  const effacer = () => marques.splice(0).forEach((q) => { k.effets.remove(q); q.geometry.dispose(); q.material.dispose(); });
  /* la joueuse */
  const figs = {}; let plaque = null;
  k.image('creatures').then((img) => { for (const n of [C.repos, ...Object.values(AT)]) { figs[n] = figure(k, n, img); figs[n].peindre(); } plaque = debout(k, figs[C.repos].t); plaque.renderOrder = 2; });
  const s = { image: C.repos, reste: 0, suite: null, veut: null, mord: 0, rebond: 1, choisi: -1, coups: [], attente: 0, idle: 0, dort: false, prisesSubies: 0, fini: 0, journal: [] };
  const montrer = (nom) => { if (s.image === nom) return; s.veut = nom; s.mord = .085; };
  const deplacer = (m) => {
    const q = pieces[m.de], cible = pieces[m.ep ? m.a + (pos.trait === 'b' ? -8 : 8) : m.a];
    if (cible) { const i = pieces.indexOf(cible); pieces[i] = null; tombes.push(cible); cible.vers = [bx + (cible.l < 'a' ? -1 : 1) * (cote * .5 + .035), k.TABLE.y, bz + ((tombes.length % 8) - 3.5) * ca * .9]; cible.de = cible.x; cible.t = 0; }
    if (m.roque) { const [a, b] = m.a > m.de ? [m.de + 3, m.de + 1] : [m.de - 4, m.de - 1]; const r = pieces[a]; pieces[b] = r; pieces[a] = null; r.de = r.x; r.vers = lieu(b); r.t = 0; }
    pieces[m.a] = q; pieces[m.de] = null; q.de = q.x; q.vers = lieu(m.a); q.t = 0;
    const promu = m.promo; pos = E.jouer(pos, m); if (promu) { q.g.removeFromParent(); q.l = pos.c[m.a]; q.g = piece(q.l); q.g.position.set(...q.x); }
    s.journal.push(m); k.son('pion', 462, .5); return !!cible;
  };
  const finPartie = () => { const l = E.coups(pos); if (l.length) return false; const mat = E.echec(pos, pos.trait); s.fini = 4; montrer(mat && pos.trait === 'b' ? AT.gagne : AT.renverse); return true; };
  const reveil = () => { if (!s.dort) return; s.dort = false; s.idle = 0; /* elle triche en se réveillant : un pion blanc disparaît */
    const l = []; pos.c.forEach((c, i) => c === 'P' && l.push(i)); if (l.length > 3 && s.journal.length) { const i = l[(k.hasard() * l.length) | 0]; pos.c[i] = '.'; const q = pieces[i]; pieces[i] = null; q.de = q.x; q.vers = [bx - cote * .5 - .06, k.TABLE.y, bz - cote * .4]; q.t = 0; tombes.push(q); k.dire('triche', { case: i }); }
    montrer(C.repos); };
  const choisir = (sq) => {
    if (pos.trait !== 'b' || s.fini > 0) return false;
    const coup = s.coups.find((m) => m.a === sq && m.de === s.choisi);
    if (coup) { effacer(); s.choisi = -1; s.coups = []; const prise = deplacer(coup); if (prise) { s.prisesSubies++; montrer(AT.perd); if (s.prisesSubies % 2 === 0) s.basculer = 1.9; } if (!finPartie()) s.attente = prise ? 2.6 : 1.1; return true; }
    effacer(); s.coups = []; s.choisi = -1;
    const l = E.coups(pos).filter((m) => m.de === sq); if (!l.length) return false; s.choisi = sq; s.coups = l; marque(sq, '#ffd23a'); l.forEach((m) => marque(m.a, '#5dff6a')); return true;
  };
  /* la vue de près */
  const vue = { f: 0, actif: false, champ: 32, pos: [bx - .025, yb + .53, bz + .315], cible: [bx - .025, yb + .012, bz + .012] };
  const approcher = (oui) => { vue.actif = oui; etat.vue = vue; if (!oui) { effacer(); s.choisi = -1; s.coups = []; } };
  k.avance((dt, e) => {
    vue.f = Math.max(0, Math.min(1, vue.f + (vue.actif ? dt : -dt) / .6));
    s.idle += dt; if (s.fini > 0) { s.fini -= dt; if (s.fini <= 0) { pos = E.neuf(); installer(); s.journal = []; montrer(C.repos); } }
    if (s.idle > C.sommeil && !s.dort && pos.trait === 'b' && s.fini <= 0) { s.dort = true; montrer(AT.attend); }
    if (s.attente > 0) { s.attente -= dt; if (s.attente <= 0) { const m = E.choisir(pos, k.hasard); if (m) { montrer(AT.joue); const prise = deplacer(m); if (prise) s.apres = .9; finPartie(); } } }
    if (s.apres > 0) { s.apres -= dt; if (s.apres <= 0) montrer(AT.gagne); }
    if (s.basculer > 0) { s.basculer -= dt; if (s.basculer <= 0) { montrer(AT.renverse); const q = pieces.find((p) => p && p.l === 'r'); if (q) { q.couche = 2.6; k.son('claque', 462, .6); } } }
    if (s.veut) { s.mord -= dt; if (s.mord <= 0) { s.image = s.veut; s.veut = null; s.rebond = 0; const q = C.suite[s.image]; s.suite = q ? q[0] : null; s.reste = q ? q[1] : 0; } }
    else if (s.suite) { s.reste -= dt; if (s.reste <= 0) { const n = s.suite; s.suite = null; if (n !== AT.renverse || !(s.basculer > 0)) montrer(n); } }
    for (const q of pieces.concat(tombes)) { if (!q) continue; const remue = !!(vue.f > 0 || q.vers || q.couche > 0); if (remue !== !!q.remue) { q.remue = remue; (remue ? k.scene : k.sceneFixe).add(q.g); k.garde.sale = true; } if (q.vers) { q.t = Math.min(1, q.t + dt * 3.2); const f = PC.doux(q.t); for (let i = 0; i < 3; i++) q.x[i] === undefined || (q.g.position.setComponent(i, q.de[i] + (q.vers[i] - q.de[i]) * f)); q.g.position.y += Math.sin(q.t * Math.PI) * ca * 1.2; if (q.t >= 1) { q.x = q.vers.slice(); q.g.position.set(...q.x); q.vers = null; } }
      if (q.couche > 0) { q.couche -= dt; q.g.rotation.z = q.couche > 0 ? Math.min(1.5, (2.6 - q.couche) * 7) : 0; } }
    s.rebond += dt;
    if (!plaque) return; const g = figs[s.image]; if (!g) return;
    const f = PC.doux(vue.f), ecrase = s.veut ? 1 - .2 * (1 - s.mord / .085) : 1 - .2 * Math.exp(-s.rebond * 11) * Math.cos(s.rebond * 26), hauteur = L(94, -.46) * CADRES[s.image][3] / CADRES[C.repos][3] * (1 - f * .55), respire = Math.sin(e.t * (s.dort ? 1.4 : 2.8)) * .022;
    const loin = k.surTable(450, 648), pres = [bx - cote * .5 - .08, k.TABLE.y, bz + .03];
    plaque.material.uniforms.t.value = g.t; plaque.position.set(loin[0] + (pres[0] - loin[0]) * f, loin[1] + (pres[1] - loin[1]) * f, loin[2] + (pres[2] - loin[2]) * f); plaque.scale.set(hauteur * g.l / g.h * (2 - ecrase), hauteur * ecrase * (1 + respire), 1); plaque.rotation.x = -f * .85;
  });
  /* de loin : on s'approche ; de près : on joue, un toucher hors du plateau recule */
  k.zone({ id: 'obj:echecs', prio: 2, u0: 394, v0: 590, u1: 516, v1: 730, bas: () => { s.idle = 0; reveil(); approcher(true); k.son('mmh', 462, .5); } });
  let pris = -1;
  const sous = (p) => { const q = p.sol(yb), x = Math.floor((q.x - bx) / ca + 4), y = Math.floor((bz - q.z) / ca + 4); return x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1; };
  k.zone({ id: 'obj:echecs-jeu', gros: true, prio: 9, test: () => true, bas: (p) => { s.idle = 0; if (s.dort) { reveil(); pris = -1; return; } const sq = sous(p); if (sq < 0) { approcher(false); pris = -1; return; } choisir(sq); pris = s.choisi; }, haut: (p, d, bref) => { if (bref || pris < 0 || !vue.actif) return; const sq = sous(p); if (sq >= 0 && sq !== pris) choisir(sq); } });
  return { etat: s, vue, approcher, choisir, position: () => pos, lieu, reveil, endormir: () => { s.idle = C.sommeil + 1; } };
});
})(typeof window !== 'undefined' ? window : globalThis);
