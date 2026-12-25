/* Paillasse & Compagnie · pc-fou-machines.js : les six machines absurdes du repaire (PAPIER § 6), modelées en volume, à l'encre.
 *   obj:levier-geant · obj:bobine · obj:alambic · obj:cadran · obj:tubes · obj:tuyaux
 * Tout se touche. Rien ne flotte : le banc de pierre derrière l'établi porte le levier, la bobine et le trépied. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};
if (!F.partie) return;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

/* ── les éclairs : rubans d'encre, bleus, à cœur blanc ; redessinés dix fois par seconde, comme en bande dessinée. Pas d'éclat plein écran. ── */
F.partie('arcs', (k) => {
  const { T, L } = k, MAX = 4200;
  const pos = new Float32Array(MAX * 18), col = new Float32Array(MAX * 24), geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('color', new T.BufferAttribute(col, 4).setUsage(T.DynamicDrawUsage));
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute vec4 color;varying vec4 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 c;void main(){gl_FragColor=c;}' }));
  mesh.frustumCulled = false; mesh.renderOrder = 8; k.effets.add(mesh);
  const sources = [];
  const COUCHES = [[9, [.08, .10, .34, .75]], [5.4, [.36, .72, 1, 1]], [2.2, [1, 1, 1, 1]]];
  let n = 0, t = 0;
  const brise = (a, b, amp, al) => { let pts = [a, b]; for (let g = 0; g < 4; g++) { const q = [pts[0]]; for (let i = 1; i < pts.length; i++) { const u = pts[i - 1], v = pts[i], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1, d = (al() - .5) * amp * l; q.push([(u[0] + v[0]) / 2 - dy / l * d, (u[1] + v[1]) / 2 + dx / l * d, (u[2] + v[2]) / 2], v); } pts = q; amp *= .85; } return pts; };
  const ruban = (pts, larg, c, fin) => { for (let i = 0; i + 1 < pts.length && n < MAX; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w0 = L(larg, a[2]) * (1 - (1 - fin) * i / pts.length) / 2, w1 = L(larg, b[2]) * (1 - (1 - fin) * (i + 1) / pts.length) / 2;
    const q = [[a[0] + nx * w0, a[1] + ny * w0, a[2]], [a[0] - nx * w0, a[1] - ny * w0, a[2]], [b[0] - nx * w1, b[1] - ny * w1, b[2]], [b[0] + nx * w1, b[1] + ny * w1, b[2]]]; const ext = dx / l * w0 * .6, eyt = dy / l * w0 * .6; q[0][0] -= ext; q[1][0] -= ext; q[0][1] -= eyt; q[1][1] -= eyt;
    [0, 1, 2, 0, 2, 3].forEach((j, m) => { pos.set(q[j], (n * 6 + m) * 3); col.set(c, (n * 6 + m) * 4); }); n++; } };
  k.avance((dt, e) => {
    t -= dt; if (t > 0) return; t = .1;
    const liste = []; for (const s of sources) for (const a of s()) liste.push(a);
    n = 0; const traces = [];
    for (const a of liste) { const pts = brise(a.a, a.b, a.amp == null ? .42 : a.amp, k.hasard); traces.push([pts, a.w || 1, .45]);
      for (let i = 0; i < (a.branches == null ? 2 : a.branches); i++) { const j = 2 + ((k.hasard() * (pts.length - 4)) | 0), o = pts[j], d = [a.b[0] - a.a[0], a.b[1] - a.a[1]], an = Math.atan2(d[1], d[0]) + (k.hasard() < .5 ? -1 : 1) * k.al(.5, 1.2), l = Math.hypot(...d) * k.al(.18, .38); traces.push([brise(o, [o[0] + Math.cos(an) * l, o[1] + Math.sin(an) * l, o[2]], .5, k.hasard), (a.w || 1) * .55, .15]); } }
    for (const [w, c] of COUCHES) for (const [p, f, fin] of traces) ruban(p, w * f, c, fin);
    geo.setDrawRange(0, n * 6); geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  });
  k.eclairs = (fn) => sources.push(fn);
});

/* ═══ le banc de pierre et la clochette ═══ */
F.partie('banc', (k) => {
  const { G, M, W, L, bloc, etat } = k, parts = [];
  for (const [u0, u1] of [[280, 590], [592, 780]]) { const a = W(u0, 0, -.95)[0], b = W(u1, 0, -.95)[0]; parts.push(M(G.boite(b - a - .02, .09, .46, .018), '#6e675f', 'pierre', [(a + b) / 2, .765, -.98])); for (const x of [a + .09, b - .09]) parts.push(M(G.boite(.14, .72, .3, .025), '#5f5853', 'pierre', [x, .36, -1.03])); }
  bloc(parts);
  /* la clochette du levier */
  const cl = new k.T.Group(), p = W(548, 140, -.66); cl.position.set(...p); k.scene.add(cl);
  bloc([M(G.tour([[0, -.13], [.075, -.13], [.062, -.11], [.048, -.05, 'rond'], [.03, -.028, 'rond'], [0, -.022]], 24, .008), '#d6a63c', 'metal'), M(G.boule(.016), '#8b6a2c', 'metal', [0, -.14, 0]), M(G.tore(.018, .006, 8, 16), '#8b6a2c', 'metal', [0, -.012, 0])], { ou: cl, gras: 1.9 });
  bloc([M(G.tube([[0, .06, -.1], [0, .055, -.01], [0, .002, 0]], .012, 10, 8), '#4f4a55', 'metal', p)]);
  let a = 0, v = 0; k.avance((dt) => { v += (-a * 120 - v * 2.2) * dt; a += v * dt; cl.rotation.z = a; });
  const sonner = () => { v += 8; k.son('clochette', 548, .8); };
  k.zone({ id: 'gag:clochette', u: 548, v: 170, r: 32, bas: sonner });
  k.sonner = sonner;
  /* la lumière qui baisse et le grondement retombent doucement */
  let sombre = 0; k.avance((dt) => { sombre = Math.max(0, sombre - dt); etat.noir += ((sombre > 0 ? 1 : 0) - etat.noir) * Math.min(1, dt * (sombre > 0 ? 5 : 1.6)); etat.secousse = Math.max(0, etat.secousse - dt * .7); });
  k.gronder = (d) => { sombre = d; etat.secousse = 1; k.son('grondement', 390, 1); };
});

/* ═══ 1. le levier géant : il résiste, il cède ═══ */
F.partie('levier', (k) => {
  const { T, G, M, W, L, bloc, nu, etat } = k, Z = -.82;
  const u0 = 404, v0 = 570, piv = W(u0, v0, Z), l = (px) => L(px, Z), acier = '#8a8880', sombre = '#4c4844';
  /* le bâti : un quartier de fonte à fente, boulonné sur son socle */
  const quart = (r, n) => { const p = [[-l(r), -l(12)]]; for (let i = 0; i <= 16; i++) { const a = Math.PI - i / 16 * Math.PI; p.push([Math.cos(a) * l(r), Math.sin(a) * l(r) * n]); } p.push([l(r), -l(12)]); return p; };
  const bati = [M(G.boite(l(172), l(28), .24, .012), sombre, 'metal', [piv[0] + l(4), piv[1] - l(30), Z - .02])];
  for (const dz of [-.075, .075]) bati.push(M(G.plaque(quart(82, .95), .045, .012), dz > 0 ? acier : '#605c54', 'metal', [piv[0], piv[1] - l(4), Z + dz]));
  const fente = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * (.82 - i / 14 * .64); fente.push([piv[0] + Math.cos(a) * l(63), piv[1] - l(4) + Math.sin(a) * l(61), Z + .1]); }
  bati.push(nu(M(G.tube(fente, l(5), 24, 8), '#1d1724', 'lisse')));
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (.9 - i / 8 * .8); bati.push(M(G.rivet(.011), '#d9a441', 'metal', [piv[0] + Math.cos(a) * l(76), piv[1] - l(4) + Math.sin(a) * l(72), Z + .1], [Math.PI / 2, 0, 0])); }
  for (const dx of [-70, -26, 34, 78]) bati.push(M(G.boulon(.018, .016), '#b9b3bd', 'metal', [piv[0] + l(dx), piv[1] - l(30), Z + .11], [Math.PI / 2, 0, 0]));
  bloc(bati, { gras: 2.5 });
  /* le manche */
  const m = new T.Group(); m.position.set(piv[0], piv[1], Z); k.scene.add(m);
  const poig = [M(G.cylindre(l(12), l(130), 18, .004), '#85837e', 'metal', [0, l(66), 0]), M(G.cylindre(l(17), l(20), 18, .006), sombre, 'metal', [0, l(128), 0]), M(G.tour([[0, l(136)], [l(18), l(138)], [l(19), l(150)], [l(15), l(168), 'rond'], [l(18), l(196), 'rond'], [l(21), l(224)], [l(15), l(238)], [0, l(242)]], 26, .012), '#c8202a', 'caoutchouc'), M(G.cylindre(l(27), l(9), 26, .003), '#a8884a', 'metal', [0, l(142), 0])];
  bloc(poig, { ou: m, gras: 2.6 });
  bloc([M(G.cylindre(l(27), .27, 22, .008), '#8c7038', 'metal', [0, 0, 0], [Math.PI / 2, 0, 0]), M(G.boulon(l(14), .022), '#8b6a2c', 'metal', [0, 0, .145], [Math.PI / 2, 0, 0])], { ou: m, gras: 2 });
  k.ombre(piv[0], .815, Z + .05, l(95), .14);
  const BAS = .64, HAUT = -.12; /* l'angle va du repos (penché à gauche) au fond de course (à droite) */
  const s = { a: .5, v: 0, tire: null, f: 0, cede: false, retour: 0, n: 0, fume: 0 };
  s.a = BAS;
  const cede = () => { s.cede = true; s.tire = null; s.retour = 3.4; s.n++; s.v = -11; k.son('clac', u0, 1);
    if (s.n % 3 === 0) { k.sonner(); k.dire('levier', { effet: 'clochette' }); } else { k.gronder(2.6); k.dire('levier', { effet: 'gronde' }); }
    for (let i = 0; i < 9; i++) k.bouffee({ x: piv[0] + k.al(-.16, .16), y: piv[1] - .04, z: Z + .14, vx: k.al(-.4, .4), vy: k.al(.05, .3), r: k.al(.01, .026), gonfle: .9, vie: k.al(.4, .8), couleur: '#cfc8d4' }); };
  k.avance((dt, e) => {
    let but = BAS, raideur = 60, amorti = 7;
    if (s.cede) { but = HAUT; raideur = 260; amorti = 9; s.retour -= dt; if (s.retour <= 0) s.cede = false; }
    else if (s.tire != null) { /* il résiste : on tire de trois, il avance d'un */ but = BAS - Math.min(s.tire, 1) * .22; raideur = 240; amorti = 18; if (s.tire > .55) { s.f += dt; but += Math.sin(e.t * 55) * .022 * Math.min(1, (s.tire - .55) * 3); if (s.tire >= 1 && s.f > .55) cede(); if (s.f % .2 < dt) k.son('grince', u0, s.tire); } else s.f = 0; }
    s.v += ((but - s.a) * raideur - s.v * amorti) * dt; s.a += s.v * dt; m.rotation.z = s.a; m.scale.y = 1 + Math.min(.05, Math.abs(s.v) * .004);
  });
  const bout = () => [u0 - Math.sin(s.a) * 195, v0 - Math.cos(s.a) * 195];
  k.zone({ id: 'obj:levier-geant', prio: 2, test: (p) => { const [bu, bv] = bout(), du = bu - u0, dv = bv - v0, t = borne(((p.u - u0) * du + (p.v - v0) * dv) / (du * du + dv * dv), .25, 1.12); return Math.hypot(p.u - u0 - du * t, p.v - v0 - dv * t) < 36; },
    bas: () => { if (!s.cede) { s.tire = 0; s.f = 0; } }, bouge: (p, d) => { if (s.cede || s.tire == null) return; s.tire = borne(((p.u - d.u) + (p.v - d.v) * .5) / 150, 0, 1.2); }, haut: (p, d, bref) => { if (bref && !s.cede) s.v -= 1.6; s.tire = null; s.f = 0; } });
  k.levier = { etat: s, bout };
});

/* ═══ 2. la bobine de cuivre et ses arcs ═══ */
F.partie('bobine', (k) => {
  const { T, G, M, W, L, bloc, nu, etat } = k, Z = -.92, u0 = 505, l = (px) => L(px, Z), P = (u, v, z) => W(u, v, z == null ? Z : z), cu = k.E('#a4522a', 'metal', { metal: .65, brillance: .65 });
  const socle = [M(G.boite(l(112), l(70), .34, .02), '#7a4a2e', 'bois', P(u0, 584)), M(G.boite(l(128), l(16), .38, .01), '#5f3823', 'bois', P(u0, 617)), M(G.boite(l(120), l(12), .36, .008), '#8b4f33', 'metal', P(u0, 548))];
  for (const u of [462, 548]) for (const v of [566, 604]) socle.push(M(G.rivet(.012), '#e9b53c', 'metal', P(u, v, Z + .175), [Math.PI / 2, 0, 0]));
  socle.push(M(G.cylindre(l(17), l(26), 16, .005), '#e9b53c', 'metal', P(u0, 532)));
  bloc(socle, { gras: 2.3 });
  const tours = 9, helice = [], y0 = P(u0, 538)[1], y1 = P(u0, 356)[1], x = P(u0, 0)[0];
  for (let i = 0; i <= tours * 14; i++) { const t = i / (tours * 14), a = t * tours * Math.PI * 2, r = l(43 - t * 9); helice.push([x + Math.cos(a) * r, y0 + (y1 - y0) * t, Z + Math.sin(a) * r]); }
  bloc([M(G.tube(helice, l(7.4), tours * 22, 9), cu, 'metal'), M(G.cylindre(l(13), y1 - y0 + l(8), 14, .004), '#4a3646', 'caoutchouc', [x, (y0 + y1) / 2, Z]), M(G.cylindre(l(20), l(9), 18, .004), '#e9b53c', 'metal', P(u0, 352)), M(G.cylindre(l(4.5), l(36), 10, .002), '#c3cad6', 'metal', P(u0, 332))], { gras: 1.9 });
  const sommet = P(u0, 311); const bille = new T.Group(); bille.position.set(...sommet); k.scene.add(bille); bloc([M(G.boule(l(13)), '#dfe6f4', 'metal')], { ou: bille, gras: 1.7 });
  const h = k.halo([sommet[0], sommet[1], Z + .1], l(190), '#4a96ff', .4), h2 = k.halo([sommet[0], sommet[1] - .2, Z - .1], l(440), '#3d7ae0', .16);
  k.ombre(x, .815, Z + .05, l(62), .16);
  /* les quatre objets qu'on approche, posés sur l'établi */
  const objets = [];
  const objet = (id, u, v, pref, batir) => { const g = new T.Group(), rep = k.surTable(u, v); g.position.set(...rep); k.scene.add(g); batir(g); const o = { id, g, rep, u, v, pref, pris: false, pos: rep.slice(), allume: 0, ombre: k.ombre(rep[0], rep[1], rep[2], .05, .025, true) }; objets.push(o);
    k.zone({ id: 'obj:bobine-' + id, prio: 3, u: k.UV(rep[0], rep[1] + .06, rep[2])[0], v: k.UV(rep[0], rep[1] + .06, rep[2])[1], r: 26, bas: () => { o.pris = true; o.cible = null; k.son('prend', u, .3); }, bouge: (p) => { const haut = borne((v - 40 - p.v) / 230, 0, 1), z = rep[2] + (Z + .12 - rep[2]) * haut, q = p.monde(z); o.cible = [q.x, Math.max(k.TABLE.y, q.y - .08), z]; o.zone.u = p.u; o.zone.v = p.v; }, haut: () => { o.pris = false; o.cible = null; const q = k.UV(rep[0], rep[1] + .06, rep[2]); o.zone.u = q[0]; o.zone.v = q[1]; } });
    o.zone = k.zones.find((z) => z.id === 'obj:bobine-' + id); return o; };
  const lueur = (g, forme, coul) => { const q = new T.Mesh(forme, new T.MeshBasicMaterial({ color: coul, transparent: true, opacity: 0, depthWrite: false })); g.add(q); return q; };
  objet('tube', 704, 688, 3, (g) => { bloc([M(G.cylindre(.017, .17, 14, .008), '#cfe8ea', 'lisse', [0, .1, 0]), M(G.cylindre(.02, .022, 14, .004), '#8b8f9a', 'metal', [0, .012, 0]), M(G.cylindre(.02, .022, 14, .004), '#8b8f9a', 'metal', [0, .19, 0])], { ou: g, gras: 1.5 }); g.userData.l = lueur(g, new T.CylinderGeometry(.022, .022, .16, 16), 0x3dff7a); g.userData.l.position.y = .1; });
  objet('ampoule', 732, 694, 2, (g) => { bloc([M(G.tour([[0, .03], [.022, .034], [.02, .062], [.047, .1, 'rond'], [.04, .14, 'rond'], [0, .155]], 20, .012), '#e8ecd8', 'lisse'), M(G.cylindre(.024, .04, 14, .005), '#a8894a', 'metal', [0, .02, 0])], { ou: g, gras: 1.6 }); g.userData.l = lueur(g, new T.SphereGeometry(.058, 18, 12), 0xffd45a); g.userData.l.position.y = .11; });
  objet('fourchette', 761, 688, 1, (g) => { const f = [M(G.boite(.014, .12, .008, .004), '#c9d0dc', 'metal', [0, .06, 0]), M(G.boite(.055, .022, .008, .004), '#c9d0dc', 'metal', [0, .128, 0])]; for (let i = -1.5; i <= 1.5; i++) f.push(M(G.boite(.0075, .058, .006, .0025), '#c9d0dc', 'metal', [i * .016, .165, 0])); bloc(f, { ou: g, gras: 1.4 }); });
  objet('cuillere', 789, 694, -1, (g) => { bloc([M(G.boite(.013, .12, .008, .004), '#c9d0dc', 'metal', [0, .06, 0]), M(G.boule(.03, .042, .012, 16), '#c9d0dc', 'metal', [0, .155, 0])], { ou: g, gras: 1.4 }); });
  const s = { proche: null, doigt: null, boude: 0, choix: null, fort: 0 };
  const cibles = [[398, 296], [628, 236], [604, 430], [430, 512], [420, 188], [584, 524], [432, 392]].map(([u, v]) => P(u, v, -1.15));
  let tour = 0;
  k.avance((dt, e) => {
    s.choix = null; let mieux = -2;
    for (const o of objets) {
      const but = o.cible || o.rep; for (let i = 0; i < 3; i++) o.pos[i] += (but[i] - o.pos[i]) * Math.min(1, dt * 16);
      o.g.position.set(o.pos[0], o.pos[1], o.pos[2]); o.ombre.position.set(o.pos[0], k.TABLE.y + .004, o.pos[2]); o.ombre.visible = o.pos[1] < k.TABLE.y + .1;
      const uv = k.UV(o.pos[0], o.pos[1] + .12, o.pos[2]), d = Math.hypot(uv[0] - u0, uv[1] - 311); o.d = d;
      if (d < 215 && o.pref > mieux) { mieux = o.pref; s.choix = o; }
      o.allume += ((o === s.choix && o.pref > 0 ? 1 : 0) - o.allume) * Math.min(1, dt * 8);
      if (o.g.userData.l) o.g.userData.l.material.opacity = o.allume * (.55 + .12 * Math.sin(e.t * 9));
      o.g.rotation.z = o === s.choix && o.pref < 0 ? Math.sin(e.t * 30) * .06 : 0;
    }
    s.boude = s.choix && s.choix.pref < 0 ? 1 : 0;
    s.fort = borne(etat.demesure * 1.2 + (s.choix ? .3 : 0) + (etat.noir > .3 ? .6 : 0), 0, 1.4);
    tour -= dt; if (tour < 0) tour = 1.1;
    const f = (1 + .12 * Math.sin(e.t * 3.1) + s.fort * .2) * (s.boude ? .3 : 1); h.material.uniforms.uA.value = .4 * f; h2.material.uniforms.uA.value = .16 * f; k.lampes[1].c[0] = .10 * f; k.lampes[1].c[1] = .24 * f; k.lampes[1].c[2] = .62 * f;
    if (s.choix && s.choix.pref > 0) k.dire('bobine', { objet: s.choix.id });
  });
  let tirage = 0, liste = [0, 1, 2, 3, 4];
  k.eclairs(() => {
    const a = [], haut = [sommet[0], sommet[1], Z + .02];
    if (--tirage < 0) { tirage = 3; const g = [0, 4, 6].sort(() => k.hasard() - .5), d = [1, 2, 5, 3].sort(() => k.hasard() - .5); liste = [g[0], d[0], g[1], d[1], g[2], d[2], d[3]]; }
    const bout = (o) => [o.pos[0], o.pos[1] + (o.id === 'fourchette' ? .19 : .17), o.pos[2] + .01];
    if (s.boude) { /* la cuillère : les arcs lui tournent le dos */
      for (let i = 0; i < 3; i++) { const c = s.choix.pos[0] > sommet[0] ? [[410, 300], [420, 196], [436, 430]][i] : [[585, 232], [592, 428], [600, 180]][i]; a.push({ a: haut, b: P(c[0], c[1], -1.1), w: .65, amp: .6, branches: 1 }); } return a; }
    if (s.choix) { const b = bout(s.choix); a.push({ a: haut, b, w: 1.25, amp: .36, branches: 3 }, { a: haut, b, w: .8, amp: .55, branches: 1 }); a.push({ a: haut, b: cibles[liste[0]], w: .6 }); return a; }
    const d = etat.doigt; if (d && s.doigt && Math.hypot(d.u - u0, d.v - 311) > 45 && (d.v < 340 || Math.abs(d.u - u0) > 60)) { const q = d.monde(Z + .15); a.push({ a: haut, b: [q.x, q.y, q.z], w: 1.1, branches: 3 }, { a: haut, b: [q.x, q.y, q.z], w: .7, amp: .6 }); return a; }
    /* la couronne : une gerbe de filaments ramifiés tout autour de la boule */
    for (let i = 0; i < 13; i++) { const an = (i + k.hasard() * .9) / 13 * Math.PI * 2, r = L(k.al(34, 112) * (1 + s.fort * .3), Z); a.push({ a: haut, b: [haut[0] + Math.cos(an) * r, haut[1] + Math.sin(an) * r * .85, haut[2]], w: k.al(.42, .7), amp: .75, branches: 3 }); }
    const nb = s.doigt ? 7 : 5 + Math.round(s.fort * 2); for (let i = 0; i < nb; i++) a.push({ a: i > 3 ? [x + l(36), y0 + (y1 - y0) * k.hasard(), Z + .06] : haut, b: cibles[liste[i % 7]], w: i < 2 ? 1.05 : .8, branches: i < 3 ? 2 : 1 });
    return a;
  });
  k.zone({ id: 'obj:bobine', prio: 1, u0: 462, v0: 290, u1: 550, v1: 540, bas: () => { s.doigt = true; k.son('crepite', u0, .7); k.dire('menace', { u: u0 }); }, bouge: () => {}, haut: () => { s.doigt = false; } });
  k.bobine = { etat: s, objets };
});

/* ═══ 3. l'alambic ventru qui ronchonne ═══ */
F.partie('alambic', (k) => {
  const { T, G, M, E, W, L, bloc, nu, etat } = k, Z = -.86, u0 = 676, v0 = 596, l = (px) => L(px, Z), P = (u, v, dz) => W(u, v, Z + (dz || 0)), cu = E('#96492a', 'metal', { metal: .62, brillance: .62 }), cuF = '#653220';
  const base = P(u0, v0), x0 = base[0], y0 = base[1], rel = (u, v, z) => { const q = W(u, v, Z + (z || 0)); return [q[0] - x0, q[1] - y0, z || 0]; };
  /* le trépied */
  const tri = [M(G.tore(l(66), l(7), 10, 36), '#4f4a55', 'metal', [x0, y0 + l(2), Z], [Math.PI / 2, 0, 0])];
  for (const [du, dz] of [[-62, .1], [62, .1], [0, -.16]]) tri.push(M(G.tube([P(u0 + du * .95, v0, dz), P(u0 + du * 1.22, 640, dz), [x0 + l(du * 1.32), .81, Z + dz]], l(6), 10, 8), '#4f4a55', 'metal'));
  tri.push(M(G.cylindre(l(16), l(20), 14, .004), '#6d6670', 'metal', P(u0, 626)), M(G.cylindre(l(24), l(8), 16, .003), '#e9b53c', 'metal', P(u0, 638)));
  bloc(tri, { gras: 2.2 });
  const flamme = nu(M(G.tour([[0, 0], [l(11), l(8)], [l(6), l(16)], [0, l(22)]], 12, .008), E('#5ab8ff', 'lumineux'), null, P(u0, 616))); k.scene.add(flamme);
  /* la panse */
  const corps = new T.Group(); corps.position.set(x0, y0, Z); k.scene.add(corps);
  const prof = [[0, 594], [52, 592], [78, 568], [84, 540], [76, 508], [52, 486], [30, 472], [23, 460], [25, 450], [36, 436], [40, 420], [34, 401], [18, 388], [11, 374], [0, 369]].map(([r, v], i) => [l(r), l(v0 - v), i > 1 && i < 13 ? 'rond' : undefined]);
  const c = [M(G.tour(prof, 22, .012), cu, 'metal'), M(G.tore(l(82), l(5.5), 6, 28), cuF, 'metal', rel(u0, 540), [Math.PI / 2, 0, 0]), M(G.tore(l(25), l(5), 8, 28), '#e9b53c', 'metal', rel(u0, 456), [Math.PI / 2, 0, 0]), M(G.boule(l(12)), '#e9b53c', 'metal', rel(u0, 366))];
  for (let i = -4; i <= 4; i++) { const a = i * .34; c.push(M(G.rivet(l(4.2)), '#f0c060', 'metal', [Math.sin(a) * l(83), l(v0 - 540) - l(9), Math.cos(a) * l(83)], [Math.PI / 2, 0, -a])); }
  /* le col de cygne et le bec, à gauche ; le raccord à droite */
  c.push(M(G.tube([rel(u0 - 20, 410), rel(628, 394), rel(604, 408), rel(590, 430, .08)], (t) => l(14 - t * 7), 24, 14), cu, 'metal'), M(G.tore(l(8), l(3.5), 8, 20), '#e9b53c', 'metal', rel(590, 430, .08), [Math.PI / 2 - .25, .2, 0]));
  c.push(M(G.tube([rel(744, 524), rel(772, 516), rel(792, 496), rel(818, 494, -.05)], l(12), 20, 12), cu, 'metal'), M(G.cylindre(l(16), l(13), 16, .004), '#e9b53c', 'metal', rel(748, 522), [0, 0, -1.3]));
  bloc(c, { ou: corps, gras: 2.5 });
  /* la figure : sourcils de mauvaise humeur, paupières, joues, bouche */
  const face = (u, v, dr) => { const dx = l(u - u0), r = l(v < 500 ? 36 : 83); return [dx, l(v0 - v), Math.sqrt(Math.max(.0004, r * r - dx * dx)) + (dr || 0)]; };
  const fig = new T.Group(); corps.add(fig);
  const trait = (pts, ep, coul) => { const m = M(G.tube(pts, ep, 14, 8), coul || '#2a1220', 'lisse'); return nu(m); };
  const yeux = [], joues = [], sourcils = [];
  for (const s of [-1, 1]) {
    const o = new T.Group(); o.position.set(...face(u0 + s * 27, 522, .004)); corps.add(o);
    bloc([M(G.boule(l(15), l(16), l(9), 14), '#fff6e2', 'lisse', [0, 0, 0])], { ou: o, gras: 2 });
    const pup = new T.Group(); pup.position.z = l(9); o.add(pup); bloc([nu(M(G.boule(l(6), l(7), l(3), 10), '#1c0e16', 'lisse')), nu(M(G.boule(l(2), l(2), l(2), 8), E('#ffffff', 'lumineux'), null, [l(2.4), l(2.6), l(3)]))], { ou: pup });
    const pau = new T.Group(); pau.position.set(0, l(15), l(5)); o.add(pau); bloc([M(G.boite(l(36), l(13), l(14), l(5)), '#8c4526', 'metal', [0, -l(3), 0])], { ou: pau, gras: 1.5 });
    const sc = new T.Group(); sc.position.set(...face(u0 + s * 28, 497, .012)); corps.add(sc); bloc([M(G.tube([[-l(16), 0, 0], [0, l(3), l(3)], [l(16), 0, 0]], l(5), 10, 8), '#5a2a1c', 'poil')], { ou: sc, gras: 1.5 });
    yeux.push({ o, pup, pau }); sourcils.push({ g: sc, s });
    const j = new T.Group(); j.position.set(...face(u0 + s * 53, 550, -l(9))); corps.add(j); bloc([M(G.boule(l(19), l(16), l(12), 14), '#b85e3a', 'metal')], { ou: j, gras: 1.6 }); joues.push({ g: j, s });
  }
  const bouche = new T.Group(); bouche.position.set(...face(u0, 560, .006)); corps.add(bouche);
  const moue = trait([[-l(22), -l(6), -l(3)], [-l(8), l(3), l(2)], [l(8), l(3), l(2)], [l(22), -l(6), -l(3)]], l(4)); bouche.add(moue);
  const o_ = new T.Group(); bouche.add(o_); bloc([nu(M(G.boule(l(15), l(17), l(6)), '#2a0d16', 'lisse')), M(G.tore(l(16), l(3.6), 8, 24), '#96532f', 'metal', [0, 0, l(3)])], { ou: o_, gras: 1.4 }); o_.visible = false;
  const nez = new T.Group(); nez.position.set(...face(u0, 540, .006)); corps.add(nez); bloc([M(G.boule(l(10), l(8), l(9), 12), '#b85e3a', 'metal')], { ou: nez, gras: 1.6 });
  k.ombre(x0, .815, Z + .05, l(85), .2);
  const s = { grogne: 0, chat: 0, plein: 0, etern: 0, parle: 4, joue: 0, goutte: -1, atch: 0 };
  const vapeur = (u, v, n, vx, vy, r) => { for (let i = 0; i < n; i++) { const p = P(u, v, .08); k.bouffee({ x: p[0], y: p[1], z: p[2], vx: vx + k.al(-.12, .12), vy: vy + k.al(-.08, .12), r: r * k.al(.7, 1.3), gonfle: 1.3, vie: k.al(.7, 1.4), couleur: '#c2bccb' }); } };
  const eternue = () => { if (s.etern > 0) return; s.etern = 2.4; s.plein = 0; k.son('eternue', u0, 1); };
  k.avance((dt, e) => {
    s.parle -= dt; if (s.parle < 0) { s.parle = k.al(3.5, 7); s.grogne = 1; vapeur(590, 430, 3, -.12, .14, .025); k.son('grommelle', u0, .4); }
    s.grogne = Math.max(0, s.grogne - dt * 1.3); s.chat = Math.max(0, s.chat - dt * 1.4); s.plein = Math.max(0, s.plein - dt * .12);
    const respire = Math.sin(e.t * 1.9) * .012; let sx = 1 + respire, sy = 1 - respire, rz = Math.sin(e.t * 9) * .012 * s.grogne + Math.sin(e.t * 26) * .06 * s.chat, joue = .15 * s.grogne + .5 * s.chat + s.plein * .9, ferme = .42 + .2 * s.grogne - .3 * s.chat, ouvre = false;
    if (s.etern > 0) { const a = s.etern; s.etern -= dt;
      if (a > 1.5) { const t = (2.4 - a) / .9; joue = .4 + t * 1.3; sy = 1 + t * .1; sx = 1 - t * .04; rz = -t * .09; ferme = .5 + t * .5; ouvre = t > .75; }
      else { if (s.atch === 0) { s.atch = 1; vapeur(u0, 562, 14, 0, -.1, .045); vapeur(590, 430, 8, -.55, -.05, .035); etat.secousse = Math.max(etat.secousse, .25); k.dire('fumee', { u: u0 }); s.goutte = 1; }
        const t = a / 1.5; sy = 1 - .16 * t * t * Math.cos((1.5 - a) * 16); sx = 1 + .1 * t * t * Math.cos((1.5 - a) * 16); joue = .1; ferme = .95 * t + .4 * (1 - t); ouvre = a > .9; rz = .08 * t * t; }
      if (s.etern <= 0) s.atch = 0; }
    if (s.goutte > 0) { s.goutte = 0; const p = P(590, 436, .1); k.bouffee({ x: p[0], y: p[1], z: p[2] + .05, r: .024, etire: 1.6, gonfle: 0, g: -2.2, vie: 2, sol: k.TABLE.y - .06, couleur: ['#54e03a', '#ff5aa8', '#3ac6ff', '#ffd030'][(k.hasard() * 4) | 0] }); }
    corps.scale.set(sx, sy, sx); corps.rotation.z = rz;
    for (const j of joues) { const v = .55 + joue; j.g.scale.set(v, v, v); j.g.position.x = l(j.s * (53 + joue * 8)); }
    const cligne = (e.t % 4.7) < .14 ? 1 : 0, f = Math.max(cligne, Math.min(1, ferme));
    const d = etat.doigt, gu = d ? borne((d.u - u0) / 260, -1, 1) : Math.sin(e.t * .7) * .4, gv = d ? borne((d.v - 522) / 260, -1, 1) : .15;
    for (const y of yeux) { y.pau.scale.y = .25 + f * 1.75; y.pup.position.x = gu * l(6); y.pup.position.y = -gv * l(6) - l(2); }
    for (const q of sourcils) q.g.rotation.z = q.s * (.34 + .2 * s.grogne - .7 * s.chat);
    moue.visible = !ouvre; o_.visible = ouvre; bouche.scale.x = 1 - .2 * joue * .3; if (s.chat > .2 && !ouvre) moue.scale.y = -1; else moue.scale.y = 1;
    flamme.scale.y = 1 + Math.sin(e.t * 19) * .15 + etat.demesure * .8;
  });
  const chatouille = (q) => { s.chat = Math.min(1, s.chat + q); s.plein += q * .62; if (s.plein > 1) eternue(); };
  let passe = null;
  k.zone({ id: 'obj:alambic', u0: 600, v0: 380, u1: 752, v1: 590, bas: (p) => { passe = p; chatouille(.5); k.son('glousse', u0, .5); }, bouge: (p) => { if (passe && Math.hypot(p.u - passe.u, p.v - passe.v) > 30) { passe = p; chatouille(.3); } } });
  k.alambic = { etat: s, eternue, nourrir: () => { s.plein += .7; s.grogne = 1; if (s.plein > 1) eternue(); }, chatouille };
});

/* ═══ 4. le grand cadran, raisonnable ou déraisonnable ═══ */
F.partie('cadran', (k) => {
  const { T, G, M, W, L, bloc, nu, etat } = k, Z = -1.16, u0 = 816, v0 = 344, R_ = 96, l = (px) => L(px, Z), c = W(u0, v0, Z);
  const face = k.toile(512, 512, (g) => { const m = 256;
    g.fillStyle = '#ddcd9c'; g.beginPath(); g.arc(m, m, 254, 0, 7); g.fill(); { const a = PC.hasard(5); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,85,40,.10)'; g.beginPath(); g.arc(a() * 512, a() * 512, 4 + a() * 34, 0, 7); g.fill(); } }
    const sect = (a0, a1, coul) => { g.fillStyle = coul; g.beginPath(); g.arc(m, m, 214, a0, a1); g.arc(m, m, 108, a1, a0, true); g.closePath(); g.fill(); };
    const D = Math.PI / 180; sect(150 * D, 215 * D, '#3fae3f'); sect(215 * D, 248 * D, '#9fce5a'); sect(248 * D, 292 * D, '#eee1a0'); sect(292 * D, 325 * D, '#f09a4a'); sect(325 * D, 390 * D, '#d8323a');
    g.strokeStyle = '#1b1420'; g.lineCap = 'round'; for (let i = 0; i <= 40; i++) { const a = (150 + i * 6) * D, gr = i % 5 === 0; g.lineWidth = gr ? 9 : 4; g.beginPath(); g.moveTo(m + Math.cos(a) * 214, m + Math.sin(a) * 214); g.lineTo(m + Math.cos(a) * (gr ? 170 : 190), m + Math.sin(a) * (gr ? 170 : 190)); g.stroke(); }
    /* deux figures au lieu de mots : sage à gauche, fou à droite */
    const tete = (x, y, fou) => { g.lineWidth = 6; g.fillStyle = fou ? '#d8323a' : '#3fae3f'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1b1420'; if (fou) { g.beginPath(); g.arc(x - 11, y - 7, 9, 0, 7); g.arc(x + 13, y - 9, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 18, y + 12); for (let i = 1; i <= 6; i++) g.lineTo(x - 18 + i * 6, y + 12 + (i % 2 ? 9 : 0)); g.stroke(); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 12, y - 34); g.lineTo(x + i * 19, y - 56); g.stroke(); } } else { g.beginPath(); g.arc(x - 12, y - 6, 5, 0, 7); g.arc(x + 12, y - 6, 5, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + 2, 17, .5, 2.64); g.stroke(); } };
    tete(m - 92, m + 124, false); tete(m + 92, m + 124, true);
    g.lineWidth = 6; g.beginPath(); g.arc(m, m, 248, 0, 7); g.stroke(); });
  const corps = [M(G.cylindre(l(R_ + 13), .09, 44, .012), '#3c3834', 'metal', [c[0], c[1], Z - .05], [Math.PI / 2, 0, 0]), M(G.tore(l(R_ + 3), l(12), 12, 52), '#55524c', 'metal', c), M(G.tore(l(R_ + 17), l(4), 8, 52), '#403c38', 'metal', [c[0], c[1], Z - .02])];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .39; corps.push(M(G.rivet(l(4.5)), '#e9b53c', 'metal', [c[0] + Math.cos(a) * l(R_ + 3), c[1] + Math.sin(a) * l(R_ + 3), Z + l(12)], [Math.PI / 2, 0, 0])); }
  corps.push(M(G.cylindre(l(16), l(20), 16, .004), '#6a665e', 'metal', W(u0 - 82, v0 - 76, Z - .02), [0, 0, .82]), M(G.tore(l(13), l(4), 8, 20), '#6a665e', 'metal', W(u0 - 92, v0 - 86, Z - .02), [0, 0, .82]));
  bloc(corps, { gras: 2.6 });
  k.plan(face, l(R_) * 2, l(R_) * 2, [c[0], c[1], Z + .012]);
  const ag = new T.Group(); ag.position.set(c[0], c[1], Z + .04); k.scene.add(ag);
  bloc([M(G.plaque([[-l(6), -l(22)], [l(6), -l(22)], [l(2.2), l(78)], [0, l(84)], [-l(2.2), l(78)]], .014, .003), '#1d1520', 'lisse')], { ou: ag, gras: 1.2 });
  bloc([M(G.cylindre(l(13), .03, 20, .006), '#c3c8d4', 'metal', [c[0], c[1], Z + .06], [Math.PI / 2, 0, 0]), M(G.boite(l(17), l(3), .006, .001), '#3a3340', 'lisse', [c[0], c[1], Z + .078], [0, 0, .7])], { gras: 1.6 });
  const s = { val: .35, a: 0, v: 0, tour: 0, tenu: false, fait: false, boum: 0 };
  const ANG = (v) => (2.094 - v * 4.189); /* rotation z : + 120° (vert) à − 120° (rouge) */
  s.a = ANG(.35);
  k.avance((dt, e) => {
    etat.demesure = s.val;
    const affole = (etat.noir > .3 ? 1 : 0) + (k.bobine && k.bobine.etat.choix ? .35 : 0) + (k.alambic && k.alambic.etat.etern > 0 ? .5 : 0);
    let but = ANG(s.val) - s.tour * Math.PI * 2; but += Math.sin(e.t * 37) * .012 * (1 + s.val * 4) + Math.sin(e.t * 13) * .02 * s.val + (Math.sin(e.t * 17) * .5 + Math.sin(e.t * 29) * .25) * Math.min(1, affole);
    s.v += ((but - s.a) * 130 - s.v * 11) * dt; s.a += s.v * dt; ag.rotation.z = s.a;
    s.boum = Math.max(0, s.boum - dt);
  });
  const regle = (p) => { let a = Math.atan2(-(p.v - v0), p.u - u0) - Math.PI / 2; if (a < -Math.PI) a += Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (Math.abs(a) > 2.6 && Math.sign(a) !== Math.sign(2.094 - s.val * 4.189)) return; const v = borne((2.094 - a) / 4.189, 0, 1);
    if (v > .985 && !s.fait) { s.fait = true; s.tour++; s.boum = 1; etat.secousse = .7; k.son('siffle', u0, 1); k.dire('demesure', { max: true }); } if (v < .7) s.fait = false; s.val = v; };
  k.zone({ id: 'obj:cadran', u: u0, v: v0, r: R_ + 10, bas: (p) => { if (Math.hypot(p.u - u0, p.v - v0) > 30) regle(p); else s.v += 6; k.son('cran', u0, .4); }, bouge: regle });
  k.cadran = { etat: s };
});

/* ═══ 5. les tubes à étincelles ═══ */
F.partie('tubes', (k) => {
  const { T, G, M, W, L, bloc, etat } = k, base = k.surTable(851, 654), z = base[2], l = (px) => L(px, z), x0 = base[0], y0 = base[1], bois = '#7d4a28';
  const rack = [M(G.boite(l(122), l(12), .11, .006), bois, 'bois', [x0, y0 + l(8), z]), M(G.boite(l(122), l(11), .11, .006), bois, 'bois', [x0, y0 + l(58), z - .012])];
  for (const s of [-1, 1]) rack.push(M(G.boite(l(10), l(76), .075, .006), '#5f3721', 'bois', [x0 + s * l(58), y0 + l(38), z]));
  bloc(rack, { gras: 2 }); k.ombre(x0, y0, z, l(62), .07);
  const us = [816, 840, 864, 888].map((u) => u - 1), couleurs = [[.3, .9, .2], [.96, .3, .7], [.76, .28, .93], [.86, .3, .85]], xs = us.map((u) => W(u, 0, z)[0]), haut = y0 + l(100);
  k.verres(xs.map((x, i) => ({ modele: 'fou-tube', x, y: y0 + l(13), z, h: l(84), liquide: { t: couleurs[i], n: [.55, .66, .6, .72][i] } })));
  const bou = []; for (const x of xs) bou.push(M(G.cylindre(l(10.5), l(13), 16, .003), '#d6a63c', 'metal', [x, y0 + l(99), z]), M(G.boule(l(5)), '#e9d9a0', 'metal', [x, y0 + l(109), z]));
  bloc(bou, { gras: 1.6 });
  const halos = xs.map((x, i) => k.halo([x, y0 + l(50), z + .03], l(70), ['#52ff3a', '#ff4ab8', '#b45cff', '#e060ff'][i], .28));
  const actifs = [0, 0, 0, 0], file = []; let dernier = -1;
  const toucher = (i) => { if (i < 0 || i > 3 || i === dernier) return; dernier = i; actifs[i] = .9; file.push({ i, j: i < 3 ? i + 1 : i - 1, t: .55 }); k.son('note' + i, us[i], .8); k.dire('note', { i, hauteur: [0, 4, 7, 12][i] }); };
  k.avance((dt, e) => { for (let i = 0; i < 4; i++) { actifs[i] = Math.max(0, actifs[i] - dt); halos[i].material.uniforms.uA.value = .24 + actifs[i] * .6 + .06 * Math.sin(e.t * 2 + i); } for (let i = file.length - 1; i >= 0; i--) if ((file[i].t -= dt) <= 0) file.splice(i, 1); });
  const pointe = (i) => [xs[i], y0 + l(111), z + .02];
  k.eclairs(() => { const a = []; const calme = etat.demesure; for (const f of file) a.push({ a: pointe(f.i), b: pointe(f.j), w: .9, amp: .9, branches: 1 }, { a: pointe(f.i), b: [xs[f.i] + k.al(-.04, .04), haut + l(42), z], w: .6, branches: 1 });
    /* au repos, une petite étincelle qui cherche */
    const i = (k.etat.t * 1.3 | 0) % 3; a.push({ a: pointe(i), b: pointe(i + 1), w: .42 + calme * .3, amp: 1.1, branches: 1 }, { a: pointe((i + 2) % 4), b: [xs[(i + 2) % 4] + k.al(-.03, .03), haut + l(30 + calme * 26), z], w: .4, branches: 0 }); return a; });
  const quel = (p) => { let m = 0; for (let i = 1; i < 4; i++) if (Math.abs(p.u - us[i]) < Math.abs(p.u - us[m])) m = i; return m; };
  k.zone({ id: 'obj:tubes', prio: 2, u0: 800, v0: 545, u1: 906, v1: 650, bas: (p) => { dernier = -1; toucher(quel(p)); }, bouge: (p) => { if (p.v > 520 && p.v < 670 && p.u > 795 && p.u < 910) toucher(quel(p)); }, haut: () => { dernier = -1; } });
  k.tubes = { toucher: (i) => { dernier = -1; toucher(i); }, file };
});

/* ═══ 6. les tuyaux et leurs vannes ═══ */
F.partie('tuyaux', (k) => {
  const { T, G, M, W, L, bloc, etat } = k;
  const VANNES = [[336, 278, -1.24], [886, 217, -1.22], [412, 432, -1.22]], GONFLE = [[766, 108, -1.14, 'v'], [590, 312, -1.19, 'h'], [134, 618, -.57, 'v']];
  const vannes = VANNES.map(([u, v, z], i) => {
    const c = W(u, v, z), g = new T.Group(), r = L(27, z); g.position.set(c[0], c[1], z + .06); k.scene.add(g);
    const p = [M(G.tore(r, r * .2, 10, 32), '#c92c2c', 'metal'), M(G.cylindre(r * .26, r * .34, 14, .004), '#c3c8d4', 'metal', [0, 0, .01], [Math.PI / 2, 0, 0])];
    for (let a = 0; a < 3; a++) p.push(M(G.boite(r * 2, r * .2, r * .18, .003), '#a82326', 'metal', [0, 0, 0], [0, 0, a * Math.PI / 3]));
    bloc(p, { ou: g, gras: 2.1 }); bloc([M(G.cylindre(r * .2, .08, 10, .002), '#6d6670', 'metal', [c[0], c[1], z + .015], [Math.PI / 2, 0, 0])]);
    const o = { u, v, g, ferme: 0, but: 0, a: 0, t: 0 };
    let a0 = null;
    const ang = (q) => Math.atan2(q.v - v, q.u - u);
    k.zone({ id: 'obj:tuyaux' + (i ? i + 1 : ''), prio: 1, u, v, r: 34, bas: (q) => { a0 = ang(q); o.tourne = 0; }, bouge: (q) => { let d = ang(q) - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; a0 = ang(q); if (Math.hypot(q.u - u, q.v - v) > 8) { o.tourne += Math.abs(d); o.a -= d; o.but = Math.max(0, Math.min(1, o.but + d / 4)); if (o.but > .9) o.t = 6; } }, haut: (q, d0, bref) => { if (bref) { o.but = o.but > .5 ? 0 : 1; o.t = o.but ? 6 : 0; k.son('grince', u, .6); } } });
    return o;
  });
  const boules = GONFLE.map(([u, v, z, sens]) => { const c = W(u, v, z), g = new T.Group(), r = L(16, z); g.position.set(...c); k.scene.add(g); bloc([M(G.boule(r, r * 1.5, r, 20), '#c2744a', 'metal')], { ou: g, gras: 2.2 }); if (sens === 'h') g.rotation.z = Math.PI / 2; g.scale.setScalar(.001); return { g, u, v, z, x: 0, v_: 0 }; });
  let jet = 0;
  k.avance((dt, e) => {
    vannes.forEach((o, i) => {
      if (o.t > 0) { o.t -= dt; if (o.t <= 0) o.but = 0; }
      o.ferme += (o.but - o.ferme) * Math.min(1, dt * 5); o.g.rotation.z = o.a - o.ferme * 4.2;
    });
    boules.forEach((b, i) => { const but = vannes[i].ferme; b.v_ += ((but - b.x) * 30 - b.v_ * 4) * dt; b.x += b.v_ * dt; const x = Math.max(0, b.x), trem = 1 + Math.sin(e.t * 31 + i) * .06 * x; b.g.scale.set(Math.max(.001, x * (2.3 + etat.demesure * 1.2) * trem), Math.max(.001, Math.min(1, x * 4)) * (1 + x * .7), Math.max(.001, x * (2.3 + etat.demesure * 1.2) * trem)); b.g.visible = x > .02; });
    /* la pression ressort par la vanne d'à côté */
    jet -= dt; if (jet <= 0) { jet = .07; vannes.forEach((o, i) => { if (o.ferme < .5) return; const q = vannes[(i + 1) % 3]; if (q.ferme > .5) return; const p = W(q.u + 10, q.v - 16, -1.1); k.bouffee({ x: p[0], y: p[1], z: p[2], vx: k.al(.15, .5) * (i === 1 ? -1 : 1), vy: k.al(.2, .55), r: k.al(.018, .04), gonfle: 1.4, vie: k.al(.5, .9), couleur: '#c2bccb' }); }); }
    if (vannes.every((o) => o.ferme > .8)) { vannes.forEach((o) => { o.but = 0; o.t = 0; }); etat.secousse = .6; k.son('siffle', 620, 1); boules.forEach((b) => { for (let j = 0; j < 7; j++) { const p = W(b.u, b.v, b.z + .1); k.bouffee({ x: p[0], y: p[1], z: p[2], vx: k.al(-.4, .4), vy: k.al(-.2, .4), r: k.al(.03, .06), gonfle: 1.2, vie: k.al(.7, 1.3), couleur: '#c2bccb' }); } }); }
  });
  k.tuyaux = { vannes, boules };
});
})(typeof window !== 'undefined' ? window : globalThis);
