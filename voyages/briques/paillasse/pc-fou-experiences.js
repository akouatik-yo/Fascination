/* Paillasse & Compagnie · pc-fou-experiences.js : les neuf expériences qui débordent (PAPIER § 2, savant fou). Le spectacle, sans la recette.
 * Huit petites niches sur les piles de l'arc : on touche (ou on tire vers l'établi), l'objet vient au centre et ça part. La neuvième est la bobine.
 *   exp:dentifrice_geant · serpent_carbone · sodium_torpille · volcan_cendres · thermite · ours_hurleur · eclair_magnesium · fantome_blanc · bobine_tesla
 * Au plus deux éclats par seconde, montée douce, jamais plein écran. Aucun chiffre, aucun nom à l'écran. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};
if (!F.partie) return;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

/* la fumée vivante : celle du moteur des réactions quand il est là (pc-nappe.js), sinon nos volutes */
F.fumee = (k) => (u, v, z, o) => {
  o = o || {}; const p = k.W(u, v, z);
  if (PC.nappe && PC.nappe.pret) { const h = PC.nappe.effet('fumee', { x: p[0] * 100, y: p[1] * 100, z: p[2] * 100, couleur: o.couleur || '#d8d2dc', debit: o.debit || .5, sorte: o.sorte || 'fumee', chaleur: o.chaleur }); let t = o.duree || 3; k.plusTard((dt) => { t -= dt; if (t <= 0) { h.arreter(); return true; } return false; }); }
  else for (let i = 0; i < 8; i++) k.grain({ genre: 'volute', x: p[0] + k.al(-.05, .05), y: p[1], z: p[2], vx: k.al(-.06, .06), vy: k.al(.1, .35), r: k.al(.03, .06), gonfle: 1.6, vie: k.al(1.5, 3), couleur: o.couleur || '#d8d2dc', a: .85 });
};

F.partie('experiences', (k) => {
  const { T, G, M, E, W, L, UV, bloc, nu, etat } = k, fumee = F.fumee(k);
  const taches = []; k.plusTard = (fn) => taches.push(fn); k.avance((dt) => { for (let i = taches.length - 1; i >= 0; i--) if (taches[i](dt)) taches.splice(i, 1); });
  const Z = .14, SU = 636, SV = 690; /* la scène : au centre de l'établi, devant */

  /* ═══ un grain posé en pixels de l'image, avec sa vitesse en pixels par seconde ═══ */
  const grain = (o) => { const z = o.z == null ? Z : o.z, p = W(o.u, o.v, z), px = L(1, z); return k.grain(Object.assign({}, o, { x: p[0], y: p[1], z: p[2], r: o.r * px, vx: (o.vu || 0) * px, vy: -(o.vv || 0) * px, gy: -(o.g || 0) * px })); };
  k.grainPx = grain;

  /* ═══ la mousse qui envahit la pièce, et qu'on essuie du doigt ═══ */
  const mousse = []; const PAS = 40, BAS = 806, haut = new Array(48).fill(0), bac = (u) => borne(((u + 320) / PAS) | 0, 0, 47);
  const bulleDeMousse = (u, v, vu, vv, r, couleur, raie) => {
    const s = { u, v, vu, vv, r, pose: false, t: 0 }, z = Z + .1 + k.al(-.12, .12);
    const g = grain({ genre: 'mousse', u, v, z, r, couleur, raie, vie: 45, gonfle: 0 }); if (!g) return;
    s.g = g; mousse.push(s);
    g.maj = (q, dt) => { s.t += dt;
      if (!s.pose) { s.vv += 900 * dt; s.u += s.vu * dt; s.v += s.vv * dt;
        if (s.v < 60) { s.v = 60; s.vv = Math.abs(s.vv) * .35; s.vu += (s.u - SU) * 1.2; } /* la voûte */
        const i = bac(s.u), sol = BAS - haut[i];
        if (s.vv > 0 && s.v + s.r * .5 >= sol) { s.pose = true; s.v = sol - s.r * .25; const h = s.r * .42; haut[i] = Math.min(600, haut[i] + h); if (i > 0) haut[i - 1] = Math.min(600, haut[i - 1] + h * .55); if (i < 47) haut[i + 1] = Math.min(600, haut[i + 1] + h * .55); } }
      const p = W(s.u, s.v, q.z); q.x = p[0]; q.y = p[1] + (s.pose ? Math.sin(s.t * 3 + q.graine * 9) * .004 : 0);
      if (s.t > 30) q.r *= Math.exp(-dt * .5); if (s.t > 36) q.mort = true;
    };
  };
  const essuyer = (u, v) => { let n = 0; for (let i = mousse.length - 1; i >= 0; i--) { const s = mousse[i]; if (s.g.mort) { mousse.splice(i, 1); continue; } if (Math.hypot(s.u - u, s.v - v) < 105 + s.r * .5) { s.g.mort = true; mousse.splice(i, 1); n++; if (n % 6 === 1) grain({ genre: 'bulle', u: s.u, v: s.v, z: s.g.z, r: 9, couleur: '#f4f0ff', vu: k.al(-90, 90), vv: k.al(-160, -20), g: 500, vie: .5 }); if (s.pose) { const j = bac(s.u); haut[j] = Math.max(0, haut[j] - s.r * .42); } } } if (n) k.son('essuie', u, .5); return n; };
  const zEssuie = k.zone({ id: 'gag:essuyer', prio: 8, test: () => mousse.length > 25, bas: (p) => essuyer(p.u, p.v), bouge: (p, d0, avant) => { const n = 3; for (let i = 1; i <= n; i++) essuyer(avant.u + (p.u - avant.u) * i / n, avant.v + (p.v - avant.v) * i / n); } });
  k.avance(() => { if (mousse.length && mousse.every((s) => s.g.mort)) mousse.length = 0; if (!mousse.length) haut.fill(0); });
  k.mousse = { liste: mousse, essuyer, bulle: bulleDeMousse };

  /* ═══ les neuf : une niche, un objet, un déroulé ═══ */
  const NICHES = [['dentifrice_geant', 68, 215], ['serpent_carbone', 68, 308], ['sodium_torpille', 68, 401], ['volcan_cendres', 68, 494], ['thermite', 1188, 170], ['ours_hurleur', 1188, 260], ['eclair_magnesium', 1188, 350], ['fantome_blanc', 1188, 440]];
  const zn = -.6;
  /* chaque modèle tient dans une boîte de 80 px (de la niche), pied à l'origine ; l = pixels */
  const MODELES = {
    dentifrice_geant: (l) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([Math.cos(t * 19) * l(11), l(8) + t * l(56), Math.sin(t * 19) * l(11)]); } return [M(G.tube(pts, l(6), 80, 8), '#9fd8e0', 'lisse'), M(G.cylindre(l(20), l(9), 18, .004), '#6c4e2e', 'bois', [0, l(5), 0]), M(G.cylindre(l(13), l(8), 16, .003), '#9fd8e0', 'lisse', [0, l(68), 0]), M(G.boule(l(10), l(13), l(10)), '#e0408a', 'lisse', [l(26), l(13), 0]), M(G.cylindre(l(4), l(8), 10, .002), '#8a6a3a', 'bois', [l(26), l(29), 0])]; },
    serpent_carbone: (l) => [M(G.tour([[0, 0], [l(30), l(2)], [l(36), l(12)], [l(31), l(12)], [l(27), l(7)], [0, l(7)]], 20, .004), '#c9c2b0', 'lisse'), M(G.tour([[0, l(6)], [l(24), l(8)], [l(12), l(24)], [0, l(36)]], 18, .006), '#f7f3e4', 'lisse')],
    sodium_torpille: (l) => [M(G.tour([[0, 0], [l(30), 0], [l(38), l(26)], [l(34), l(27)], [l(28), l(6)], [0, l(6)]], 22, .004), '#8fb0b8', 'metal'), M(G.cylindre(l(32), l(3), 22, .001), E('#4a9ac8', 'lisse', { brillance: .8 }), null, [0, l(21), 0]), M(G.boule(l(11), l(8), l(9)), '#ffcb24', 'caoutchouc', [-l(10), l(28), 0]), M(G.boule(l(7)), '#ffcb24', 'caoutchouc', [-l(3), l(37), 0]), M(G.boule(l(5), l(2.5), l(4)), '#f07a1e', 'caoutchouc', [l(4), l(36), 0]), M(G.boule(l(5)), '#c9cdd6', 'metal', [l(15), l(30), 0])],
    volcan_cendres: (l) => [M(G.tour([[0, 0], [l(36), 0], [l(20), l(22)], [l(10), l(44)], [l(7), l(46)], [l(4), l(40)], [0, l(40)]], 20, .006), '#e8701e', 'pierre'), M(G.cylindre(l(40), l(5), 24, .002), '#5c5a58', 'metal', [0, l(1), 0])],
    thermite: (l) => [M(G.boite(l(66), l(14), l(40), l(3)), '#c9a86a', 'pierre', [0, l(7), 0]), M(G.tour([[0, l(30)], [l(9), l(32)], [l(20), l(58)], [l(16), l(58)], [0, l(44)]], 16, .004), '#6a3a28', 'metal'), M(G.boite(l(4), l(62), l(4), l(1)), '#3d3834', 'metal', [-l(31), l(38), 0]), M(G.boite(l(4), l(62), l(4), l(1)), '#3d3834', 'metal', [l(31), l(38), 0]), M(G.boite(l(66), l(5), l(6), l(1)), '#3d3834', 'metal', [0, l(69), 0]), M(G.tube([[l(12), l(58), 0], [l(30), l(66), l(4)], [l(40), l(40), l(6)], [l(36), l(18), l(8)]], l(1.6), 14, 5), '#c8202a', 'tissu'), M(G.boule(l(4)), '#c8202a', 'tissu', [l(36), l(15), l(8)])],
    ours_hurleur: (l) => { const c = '#e8324a', p = [M(G.boule(l(15), l(19), l(11)), c, 'caoutchouc', [0, l(25), 0]), M(G.boule(l(13)), c, 'caoutchouc', [0, l(52), 0])]; for (const s of [-1, 1]) p.push(M(G.boule(l(5.5)), c, 'caoutchouc', [s * l(10), l(63), 0]), M(G.boule(l(6.5), l(9), l(6.5)), c, 'caoutchouc', [s * l(10), l(7), l(3)]), M(G.boule(l(5), l(9), l(5)), c, 'caoutchouc', [s * l(17), l(30), l(2)], [0, 0, s * .8]), nu(M(G.boule(l(2.4)), '#2a0a12', 'lisse', [s * l(5), l(55), l(12)]))); p.push(nu(M(G.boule(l(4), l(3), l(2)), '#2a0a12', 'lisse', [0, l(48), l(12.5)]))); return p; },
    eclair_magnesium: (l) => [M(G.tube([[-l(30), l(8), 0], [-l(14), l(40), 0], [l(6), l(36), 0], [l(24), l(58), 0]], l(3), 24, 6), '#d8dce4', 'metal'), M(G.boite(l(10), l(14), l(12), l(2)), '#6c4e2e', 'bois', [-l(30), l(7), 0]), M(G.cylindre(l(8), l(30), 14, .003), '#e8dcc0', 'lisse', [l(28), l(15), 0]), M(G.tour([[0, l(32)], [l(6), l(38)], [l(3), l(46)], [0, l(54)]], 10, .004), E('#ffb52e', 'lumineux'), null, [l(28), 0, 0])],
    fantome_blanc: (l) => { const p = []; for (const s of [-1, 1]) p.push(M(G.tour([[0, 0], [l(17), 0], [l(17), l(26), 'rond'], [l(6), l(40)], [l(6), l(52)], [l(8), l(54)], [0, l(54)]], 18, .004), '#b9e2e4', 'lisse', [s * l(19), 0, 0], [0, 0, s * .12])); return p; },
  };
  const niches = [], tablettes = [];
  const EXP = F.experiences = { ids: NICHES.map((n) => n[0]).concat('bobine_tesla'), enCours: null };
  NICHES.forEach(([id, u, v]) => {
    const p = W(u, v, zn), l = (px) => L(px, zn);
    tablettes.push(M(G.boite(l(98), l(11), .17, .008), '#6e502e', 'bois', [p[0], p[1] - l(6), zn - .04]), M(G.plaque([[0, 0], [0, -l(26)], [l(7), -l(26)], [l(22), 0]], l(12), .004), '#4a3620', 'bois', [p[0] - l(30), p[1] - l(11), zn - .06]), M(G.plaque([[0, 0], [-l(22), 0], [-l(7), -l(26)], [0, -l(26)]], l(12), .004), '#4a3620', 'bois', [p[0] + l(30), p[1] - l(11), zn - .06]));
    const g = new T.Group(); g.position.set(...p); k.sceneFixe.add(g); bloc(MODELES[id](l), { ou: g, gras: 1.8 });
    const n = { id, u, v, g, p, vol: 0, t: 0 }; niches.push(n);
    k.zone({ id: 'exp:' + id, prio: 4, u, v: v - 38, r: 48, bas: () => k.son('prend', u, .4), haut: (q, d0, bref) => { if (bref || Math.hypot(q.u - SU, q.v - 600) < 330) lancer(id); } });
  });
  bloc(tablettes, { gras: 1.8 });

  /* ── lumières et ombres des expériences : montée douce ── */
  const eclat = k.halo([0, 0, .2], 1, '#ffffff', 0), eclat2 = k.halo([0, 0, .15], 3, '#ffffff', 0); eclat.renderOrder = eclat2.renderOrder = 9;
  const lum = { u: SU, v: SV, a: 0, vise: 0, coul: '#ffffff', r: 260 };
  k.avance((dt) => { lum.a += (lum.vise - lum.a) * Math.min(1, dt * (lum.vise > lum.a ? 6 : 3)); const p = W(lum.u, lum.v, .25); eclat.position.set(...p); eclat2.position.set(p[0], p[1], .2); eclat.scale.setScalar(L(lum.r, .25)); eclat2.scale.setScalar(L(lum.r, .2) * .75); eclat.material.uniforms.uA.value = lum.a * .85; eclat2.material.uniforms.uA.value = lum.a * .3; eclat.material.uniforms.uL.value.set(lum.coul); eclat2.material.uniforms.uL.value.set(lum.coul); eclat.visible = eclat2.visible = lum.a > .005; });
  const briller = (u, v, coul, a, r) => { lum.u = u; lum.v = v; lum.coul = coul; lum.vise = a; lum.r = r || 260; };
  /* les ombres immenses sur le mur (le magnésium) : des silhouettes */
  const ombresT = k.toile(512, 384, (c) => { c.fillStyle = c.strokeStyle = 'rgba(8,4,12,1)'; c.lineCap = c.lineJoin = 'round';
    /* la bobine */ c.beginPath(); c.moveTo(196, 384); for (let y = 384; y > 130; y -= 24) c.quadraticCurveTo(150 + (384 - y) * .08, y - 12, 190 + (384 - y) * .05, y - 24); c.lineTo(236, 122); for (let y = 122; y < 384; y += 24) c.quadraticCurveTo(286 - (384 - y) * .08, y + 12, 240 - (384 - y - 24) * .03, y + 24); c.fill(); c.beginPath(); c.arc(214, 96, 24, 0, 7); c.fill(); c.fillRect(208, 96, 12, 40);
    /* l'alambic */ c.beginPath(); c.moveTo(290, 384); c.bezierCurveTo(270, 300, 320, 260, 370, 250); c.bezierCurveTo(330, 220, 340, 180, 372, 170); c.lineTo(380, 140); c.lineTo(396, 168); c.bezierCurveTo(432, 180, 440, 225, 404, 250); c.bezierCurveTo(466, 265, 500, 320, 474, 384); c.fill(); c.lineWidth = 14; c.beginPath(); c.moveTo(352, 205); c.quadraticCurveTo(300, 150, 276, 220); c.stroke();
    /* le levier et sa poignée */ c.lineWidth = 16; c.beginPath(); c.moveTo(96, 384); c.lineTo(40, 190); c.stroke(); c.lineWidth = 34; c.beginPath(); c.moveTo(40, 190); c.lineTo(22, 130); c.stroke(); });
  const ombres = k.plan(ombresT, L(1100, -1.1), L(825, -1.1), W(SU, 330, -1.1), { melange: true }); ombres.material.uniforms.uA.value = 0; ombres.visible = false; ombres.renderOrder = -1;
  let ombreVise = 0; k.avance((dt, e) => { const u = ombres.material.uniforms.uA; u.value += (ombreVise - u.value) * Math.min(1, dt * 5); ombres.visible = u.value > .01; ombres.scale.set(1 + Math.sin(e.t * 9) * .012, 1 + Math.sin(e.t * 7) * .02, 1); });

  const etincelles = (u, v, n, coul, force, angle, ouv) => { for (let i = 0; i < n; i++) { const a = (angle == null ? -Math.PI / 2 : angle) + k.al(-.5, .5) * (ouv == null ? 2.2 : ouv), s = k.al(.4, 1) * force; grain({ genre: 'etincelle', u, v, z: Z + .12, r: k.al(3.5, 8), couleur: coul, vu: Math.cos(a) * s, vv: Math.sin(a) * s, g: 700, vie: k.al(.4, 1.1) }); } };
  const posees = (u, v, couleur, r, vie) => grain({ genre: 'mousse', u, v, z: Z + k.al(0, .1), r, couleur, vie: vie || 14 });

  const tubeOurs = (() => { const b = k.surTable(SU, SV), h = L(130, b[2]), p = W(SU, SV, Z); return k.verres([{ modele: 'fou-tube', x: p[0], y: p[1], z: p[2], h }], 24, true); })(); tubeOurs.cache = true;
  const bassinT = k.toile(256, 96, (c) => { c.fillStyle = '#4a9ac8'; c.strokeStyle = '#140b18'; c.lineWidth = 7; c.beginPath(); c.ellipse(128, 48, 122, 42, 0, 0, 7); c.fill(); c.stroke(); c.strokeStyle = '#bfe4f4'; c.lineWidth = 3; for (const r of [.7, .4]) { c.beginPath(); c.ellipse(128, 48, 122 * r, 42 * r, 0, .3, 2.6); c.stroke(); } });
  const voileT = k.toile(256, 320, (c) => { c.lineWidth = 7; c.strokeStyle = 'rgba(70,60,90,.9)'; c.fillStyle = 'rgba(244,246,255,.82)'; c.beginPath(); c.moveTo(30, 290); c.bezierCurveTo(30, 90, 50, 20, 128, 20); c.bezierCurveTo(206, 20, 226, 90, 226, 290); for (let x = 226; x > 30; x -= 49) c.quadraticCurveTo(x - 24, 232, x - 49, 290); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#1c1226'; c.beginPath(); c.ellipse(96, 112, 14, 22, 0, 0, 7); c.ellipse(160, 112, 14, 22, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(128, 172, 17, 12, 0, 0, 7); c.fill(); });
  const DEROULE = {
    dentifrice_geant: { duree: 12, pas(t, dt, s) { if (t < .9) return; s.reste = (s.reste || 0) + dt * (t < 6 ? 95 + etat.demesure * 45 : 0); while (s.reste >= 1) { s.reste--; const bout = t < 1.8; bulleDeMousse(SU + k.al(-14, 14), 610, k.al(-1, 1) * (bout ? 60 : 420), -k.al(720, 1150), k.al(22, 46), '#f4efe4', ['#e0408a', '#2fb6c8', '#f4a020'][(k.hasard() * 3) | 0]); } if (t > 1 && !s.son) { s.son = 1; k.son('pschitt', SU, 1); etat.secousse = .5; } } },
    serpent_carbone: { duree: 14, pas(t, dt, s) {
      if (!s.tas) { s.tas = grain({ genre: 'charbon', u: SU, v: SV - 14, r: 30, couleur: '#f4efe0', vie: 13.5 }); s.n = []; }
      if (t > .5 && s.tas) s.tas.couleur = t > 2 ? '#1c1614' : t > 1.2 ? '#7a4a16' : '#d9b83a';
      if (t > 2 && t < 9) { s.reste = (s.reste || 0) + dt; while (s.reste > .11) { s.reste -= .11; const g = grain({ genre: 'charbon', u: SU, v: SV - 24, r: k.al(30, 38), couleur: '#231c1a', vie: 14 - t }); if (g) { g.ne = t; g.maj = (q) => { const h = Math.min(t0.t, 9) - q.ne, haut = h * 64, u = SU + Math.sin(haut * .019 + 1.2) * haut * .26 + Math.sin(t0.t * 1.7 + haut * .03) * 7, p = W(u, SV - 24 - haut, q.z); q.x = p[0]; q.y = p[1]; }; s.n.push(g); s.tete = g; } if (k.hasard() < .4) etincelles(SU, SV - 20, 2, '#ff9a30', 180); } }
      const t0 = s.t0 || (s.t0 = { t: 0 }); t0.t = t;
      if (t > 2.4 && t < 9 && (s.f = (s.f || 0) - dt) < 0) { s.f = 1.1; const h = (t - 2) * 64; fumee(SU + Math.sin(h * .019 + 1.2) * h * .26, SV - 50 - h, Z, { couleur: '#77706c', debit: .7, duree: 1 }); } } },
    sodium_torpille: { duree: 8, pas(t, dt, s) {
      if (!s.bassin) { s.bassin = 1; for (let i = 0; i < 3; i++) posees(SU, SV - 6, '#2f7fb0', 1, 0); s.eau = k.plan(bassinT, L(330, Z), L(112, Z), W(SU, SV - 6, Z), { ou: k.effets, melange: true }); s.eau.renderOrder = 3; s.canard = grain({ genre: 'goutte', u: SU - 90, v: SV - 20, r: 17, couleur: '#ffcb24', vie: 8 }); }
      const a = t * 4.7, u = SU + Math.sin(a) * 120 * Math.min(1, t) + Math.sin(a * 3.3) * 18, v = SV - 14 + Math.sin(a * 1.7) * 22;
      if (s.canard) { const du = u < SU ? 105 : -105, p = W(SU + du, SV - 24 + Math.sin(t * 6) * 4, s.canard.z); s.canard.x += (p[0] - s.canard.x) * Math.min(1, dt * 4); s.canard.y = p[1]; }
      if (t > .6 && t < 5.6) { briller(u, v - 12, '#ffd23a', .65 + .1 * Math.sin(t * 8), 150); s.r = (s.r || 0) - dt; if (s.r < 0) { s.r = .04; grain({ genre: 'volute', u, v: v - 16, z: Z + .13, r: k.al(10, 18), couleur: k.hasard() < .5 ? '#ffd23a' : '#ff8a1e', vie: .28, gonfle: .3 }); etincelles(u, v - 12, 1, '#ffe080', 260); grain({ genre: 'volute', u, v: v - 30, r: 9, couleur: '#e8e4ee', vv: -90, vie: 1, gonfle: 2, a: .6 }); } if (!s.s) { s.s = 1; k.son('siffle', u, .7); } }
      if (t > 5.6 && !s.claque) { s.claque = 1; etincelles(u, v, 46, '#ffe080', 620, -Math.PI / 2, 2.6); briller(u, v, '#fff0c0', .9, 340); etat.secousse = .5; fumee(u, v - 20, Z, { couleur: '#f0ecf4', duree: .8, debit: .8 }); k.son('claque', u, 1); }
      if (t > 6.1) briller(u, v, '#ffd23a', 0); if (t > 7.6) { s.eau.material.uniforms.uA.value = Math.max(0, (8 - t) / .4); } }, fin(s) { if (s.eau) { k.effets.remove(s.eau); s.eau.geometry.dispose(); s.eau.material.dispose(); } } },
    volcan_cendres: { duree: 13, pas(t, dt, s) {
      if (t > .6 && t < 8.5) { briller(SU, SV - 105, '#ff7a20', .45 + .08 * Math.sin(t * 9), 170); s.r = (s.r || 0) + dt * (34 + etat.demesure * 30); while (s.r >= 1) { s.r--; etincelles(SU + k.al(-8, 8), SV - 102, 1, k.hasard() < .6 ? '#ffb030' : '#ff5a1e', 520, -Math.PI / 2, 1.1);
          if (k.hasard() < .62) { const u = SU + k.al(-9, 9), g = grain({ genre: 'charbon', u, v: SV - 100, z: Z + k.al(-.05, .2), r: k.al(9, 19), couleur: ['#4f7a34', '#628c40', '#3f632c'][(k.hasard() * 3) | 0], vu: k.al(-230, 230), vv: -k.al(120, 430), g: 620, vie: 12.6 - t }); if (g) { const sol = W(u, SV + 8 - k.al(0, 34) - Math.max(0, t - 3) * 5, g.z)[1]; g.sol = sol; g.gonfle = .5; } } } if (!s.s) { s.s = 1; k.son('gresil', SU, .8); } }
      if (t > 8.5) briller(SU, SV - 70, '#ff7a20', 0); } },
    thermite: { duree: 9, pas(t, dt, s) {
      if (t > .8 && t < 5) { briller(SU, SV - 128, '#fff4d8', Math.min(1, (t - .8) / .3) * .95, 300); s.r = (s.r || 0) + dt * 60; while (s.r >= 1) { s.r--; etincelles(SU + k.al(-18, 18), SV - 138, 1, k.hasard() < .5 ? '#fff0b0' : '#ffb020', 640, -Math.PI / 2, 2.4); if (k.hasard() < .5) grain({ genre: 'goutte', u: SU + k.al(-3, 3), v: SV - 98, r: k.al(8, 13), couleur: k.hasard() < .5 ? '#ffd860' : '#ff8a20', vv: 120, g: 600, vie: .38, ech: 2 }); } if (!s.s) { s.s = 1; k.son('rugit', SU, 1); etat.secousse = .35; } if (t > 1.6 && !s.lingot) s.lingot = posees(SU, SV - 14, '#ffb020', 20, 7); }
      if (t > 5) { briller(SU, SV - 20, '#ff6a10', Math.max(0, .5 - (t - 5) * .12), 180); if (s.lingot && t > 6.5) s.lingot.couleur = '#8a3a20'; }
      if (t > 1 && t < 6 && (s.f = (s.f || 0) - dt) < 0) { s.f = 1.3; fumee(SU, SV - 170, Z, { couleur: '#d8d0c8', duree: .8, debit: .45 }); } } },
    ours_hurleur: { duree: 9, pas(t, dt, s) {
      tubeOurs.cache = false;
      if (s.n) { const f = PC.doux(borne(t / 1.1, 0, 1)), p = W(SU, SV - 190 + f * f * 165, Z); s.n.g.position.set(p[0], p[1], p[2] - .01); s.n.g.scale.setScalar(1.25); s.n.g.visible = t < 2.2; }
      if (t > 1 && t < 5.4) { briller(SU, SV - 130, '#b45cff', .55 + .14 * Math.sin(t * 11), 250); s.r = (s.r || 0) - dt; if (s.r < 0) { s.r = .035; grain({ genre: 'volute', u: SU + k.al(-12, 12), v: SV - 100, z: Z + .13, r: k.al(20, 34), couleur: ['#c060ff', '#8a3ae0', '#e8a0ff'][(k.hasard() * 3) | 0], vv: -k.al(260, 520), vu: k.al(-40, 40), vie: k.al(.25, .55), gonfle: .4 }); etincelles(SU, SV - 100, 1, '#e8b0ff', 420, -Math.PI / 2, 1); } if (!s.s) { s.s = 1; k.son('hurle', SU, 1); etat.secousse = .8; } if (t < 4 && (s.f = (s.f || 0) - dt) < 0) { s.f = .9; fumee(SU, SV - 270, Z, { couleur: '#8d8496', debit: .9, duree: .8 }); } }
      if (t > 8.6) tubeOurs.cache = true;
      if (t > 5.4) { briller(SU, SV - 130, '#b45cff', 0); if (!s.halo) { s.halo = [[0, -60, 26], [0, -20, 34], [-22, -84, 13], [22, -84, 13], [-20, 4, 15], [20, 4, 15]].map(([du, dv, r]) => grain({ genre: 'bulle', u: SU + du, v: SV - 40 + dv, r, couleur: '#e8c8ff', vie: 3.4, a: .9 })); } } } },
    eclair_magnesium: { duree: 8, pas(t, dt, s) {
      if (t > 1.2 && t < 4) { briller(SU, SV - 108, '#ffffff', 1, 460); ombreVise = .66; if (!s.s) { s.s = 1; k.son('gresil', SU, 1); } if (k.hasard() < dt * 30) etincelles(SU, SV - 108, 2, '#ffffff', 260); }
      if (t > 4) { briller(SU, SV - 108, '#ffffff', 0); ombreVise = 0; }
      if (t > 3.6 && !s.cendre) { s.cendre = 1; for (let i = 0; i < 26; i++) { const g = grain({ genre: 'charbon', u: SU + k.al(-24, 24), v: SV - 80 - k.al(0, 60), z: Z + .1, r: k.al(5, 12), couleur: '#e8e6e0', vv: k.al(-60, 10), vie: 4.2 }); if (g) { const u0 = g.x, ph = k.al(0, 6); g.maj = (q, d) => { q.vy = -.07; q.y += q.vy * d; q.x = u0 + Math.sin(q.t * 2.6 + ph) * .05 * Math.min(1, q.t); q.y = Math.max(q.y, k.TABLE.y); }; } } } }, fin() { ombreVise = 0; } },
    fantome_blanc: { duree: 12, pas(t, dt, s) {
      /* le voile : il descend de l'établi, traverse la pièce, salue */
      const CH = [[1.2, SU, 640, 0], [2.6, SU, 560, 70], [4.2, 470, 760, 95], [6, 300, 520, 105], [7.6, SU, 420, 120], [9.4, 900, 500, 110], [11.5, 1360, 300, 80]];
      let i = 0; while (i < CH.length - 2 && t > CH[i + 1][0]) i++; const a = CH[i], b = CH[i + 1], f = PC.doux((t - a[0]) / (b[0] - a[0])), u = a[1] + (b[1] - a[1]) * f + Math.sin(t * 2.3) * 16, v = a[2] + (b[2] - a[2]) * f + Math.sin(t * 3.1) * 12, r = a[3] + (b[3] - a[3]) * f;
      const salut = t > 7.6 && t < 8.8 ? Math.sin((t - 7.6) / 1.2 * Math.PI) : 0;
      if (t > 1.2) { if (!s.voile) { s.voile = k.plan(voileT, 1, 1.25, [0, 0, .4], { melange: true }); s.voile.renderOrder = 7; k.son('houu', u, .6); }
          const p = W(u, v + salut * 40, .4); s.voile.position.set(...p); const t_ = L(r * 2.1, .4) * Math.min(1, (t - 1.2) * 1.4); s.voile.scale.set(t_ * (1 + Math.sin(t * 5) * .05), t_ * (1 - salut * .2), 1); s.voile.rotation.z = Math.sin(t * 1.7) * .12 + salut * .7; s.voile.material.uniforms.uA.value = t > 10.8 ? Math.max(0, (11.8 - t)) : .94;
          s.r = (s.r || 0) - dt; if (s.r < 0 && t < 10.4) { s.r = .09; grain({ genre: 'volute', u: u + k.al(-.5, .5) * r, v: v + r * k.al(.7, 1.3), z: .38, r: r * k.al(.25, .48), couleur: '#eef0fa', vv: k.al(-12, 30), vie: k.al(1, 2), gonfle: .8, a: .55 }); } } }, fin(s) { if (s.voile) { k.effets.remove(s.voile); s.voile.geometry.dispose(); s.voile.material.dispose(); } } },
    bobine_tesla: { duree: 6, pas(t) { if (k.bobine) k.bobine.etat.doigt = t < 5; } },
  };

  let cours = null;
  function lancer(id) {
    if (cours) return false; const d = DEROULE[id]; if (!d) return false;
    const n = niches.find((q) => q.id === id); if (n) { n.vol = 1; n.t = 0; k.scene.add(n.g); k.garde.sale = true; }
    cours = { id, d, s: { n }, t: -.55 }; EXP.enCours = id; k.dire('experience', { id: 'exp:' + id }); if (PC.vu) PC.vu('exp:' + id); return true;
  }
  k.avance((dt) => {
    for (const n of niches) if (n.vol) { n.t += dt; const fin = cours && cours.id === n.id; const f = borne(fin ? n.t / .55 : 1, 0, 1), but = W(SU, SV - 4, Z); const x = n.p[0] + (but[0] - n.p[0]) * PC.doux(f), y = n.p[1] + (but[1] - n.p[1]) * PC.doux(f) + Math.sin(f * Math.PI) * .25, z = zn + (Z - zn) * f; if (!(fin && n.id === 'ours_hurleur' && cours.t >= 0)) { n.g.position.set(x, y, z); n.g.scale.setScalar((1 + f * 1.2) * CZ_(z)); n.g.visible = !(fin && n.id === 'sodium_torpille' && n.t > .6); } if (!fin) { n.vol = 0; n.g.position.set(...n.p); n.g.scale.setScalar(1); n.g.visible = true; k.sceneFixe.add(n.g); k.garde.sale = true; } }
    if (!cours) return; cours.t += dt; if (cours.t < 0) return;
    cours.d.pas(cours.t, dt, cours.s);
    if (cours.t >= cours.d.duree) { if (cours.d.fin) cours.d.fin(cours.s); tubeOurs.cache = true; briller(lum.u, lum.v, lum.coul, 0); cours = null; EXP.enCours = null; }
  });
  function CZ_(z) { return (F.geometrie.CZ - z) / (F.geometrie.CZ - zn) * .9 + .1; } /* la niche est loin : on garde la taille à l'écran en avançant, à peine plus grand */
  EXP.lancer = lancer;
  return { lancer, niches, enCours: () => cours && cours.id, essuyer };
});
})(typeof window !== 'undefined' ? window : globalThis);
