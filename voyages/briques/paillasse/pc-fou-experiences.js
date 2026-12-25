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

  /* ═══ la mousse qui envahit la pièce : elle gicle en rubans, rebondit sous la voûte, retombe en cascade, s'entasse, s'étale ; on l'essuie du doigt ═══ */
  const mousse = []; const PAS = 40, BAS = 812, NB = 34, GAUCHE = -40, haut = new Array(NB).fill(0), bac = (u) => borne(((u - GAUCHE) / PAS) | 0, 0, NB - 1);
  const bulleDeMousse = (u, v, vu, vv, r, couleur, raie) => {
    const s = { u, v, vu, vv, r, pose: 0, t: 0, tu: u }, z = Z + .1 + k.al(-.1, .1);
    const g = grain({ genre: 'mousse', u, v, z, r, couleur, raie, vie: 45 }); if (!g) return;
    s.g = g; mousse.push(s);
    const r0 = g.r;
    g.maj = (q, dt) => { s.t += dt;
      if (s.pose === 0) { s.vv += 900 * dt; s.u += s.vu * dt; s.v += s.vv * dt;
        if (s.u < -10 || s.u > 1258) { s.u = borne(s.u, -10, 1258); s.vu *= -.3; }
        if (s.v < 64 + s.r * .4) { s.v = 64 + s.r * .4; s.vv = Math.abs(s.vv) * .25; s.vu += (s.u - SU) * 1.1 + k.al(-60, 60); }
        const i = bac(s.u), sol = BAS - haut[i];
        if (s.vv > 0 && s.v + s.r * .4 >= sol) { let j = i; for (let d = -4; d <= 4; d++) { const c = borne(i + d, 0, NB - 1); if (haut[c] + Math.abs(d) * 14 < haut[j] + Math.abs(j - i) * 14 - 8) j = c; }
          s.pose = 1; s.bac = j; s.tu = GAUCHE + (j + .5) * PAS + k.al(-19, 19); s.tv = BAS - haut[j] - s.r * .1; const h = s.r * .50; const toit = (c) => 400 + 70 * Math.sin(c * 1.7) + 40 * Math.sin(c * .6 + 2); haut[j] = Math.min(toit(j), haut[j] + h); if (j > 0) haut[j - 1] = Math.min(toit(j - 1), haut[j - 1] + h * .3); if (j < NB - 1) haut[j + 1] = Math.min(toit(j + 1), haut[j + 1] + h * .3); s.pt = 0; q.tour = 0; s.rot = Math.PI / 2 + k.al(-.3, .3); if (k.hasard() < .25) q.raie = null; } }
      else if (s.pose === 1) { s.pt += dt; const f = Math.min(1, dt * 6); s.u += (s.tu - s.u) * f; s.v += (s.tv - s.v) * f; if (s.tv < BAS) s.tv += 2.5 * dt; }
      const p = W(s.u, s.v, q.z); q.x = p[0]; q.y = p[1] + (s.pose === 1 ? Math.sin(s.t * 2.6 + q.graine * 9) * .003 : 0);
      if (s.pose === 0) { q.rot = Math.atan2(-s.vv, s.vu) - Math.PI / 2; q.ech = 1 + Math.min(.5, Math.hypot(s.vu, s.vv) / 1600); q.r = r0; }
      else if (s.pose === 1) { const e = Math.min(1, s.pt * 2); q.rot = s.rot; q.ech = 1 - .1 * e; q.r = r0 * (1 + .30 * e); }
      if (s.t > 30) q.r = r0 * Math.max(0, 1 - (s.t - 30) / 7); if (s.t > 37) q.mort = true;
    };
    return s;
  };

  /* les traînées que laisse le doigt : un voile de mousse étiré, qui s'efface */
  const tr = document.createElement('canvas'); tr.width = 624; tr.height = 416; const tc = tr.getContext('2d'), traceT = new T.CanvasTexture(tr); traceT.colorSpace = T.NoColorSpace;
  const trace = k.plan(traceT, L(1248, .5), L(832, .5), W(624, 416, .5), { melange: true }); trace.material.depthTest = false; trace.renderOrder = 6.8; trace.visible = false;
  let traceReste = 0, traceTic = 0, teintes = ['#f4efe4'], passe = 0;
  /* une traînée humide : un voile large et pâle aux bords fondus, un peu de la couleur essuyée, deux reflets et quelques perles d'eau ; aucune ligne sombre */
  const etaler = (u0, v0, u1, v1) => { const dx = u1 - u0, dy = v1 - v0, d = Math.hypot(dx, dy); if (d < 2) return; const nx = -dy / d, ny = dx / d; tc.lineCap = 'butt';
    const trait = (o, w, coul, al) => { tc.strokeStyle = coul; tc.globalAlpha = al; tc.lineWidth = w; tc.beginPath(); tc.moveTo((u0 + nx * o) / 2, (v0 + ny * o) / 2); tc.lineTo((u1 + nx * o) / 2, (v1 + ny * o) / 2); tc.stroke(); };
    for (const [w, al] of [[76, .035], [62, .040], [48, .045], [34, .050], [20, .050]]) trait(0, w, '#dfeaf4', al);
    trait(-22, 17, teintes[(passe + 1) % teintes.length], .09); trait(19, 12, teintes[(passe + 2) % teintes.length], .09);
    trait(-31, 5, '#ffffff', .16); trait(-31, 2, '#ffffff', .22); trait(27, 3, '#ffffff', .12);
    tc.globalAlpha = .5; tc.fillStyle = '#f4faff'; for (let i = 0; i < 2; i++) { const f = ((passe * 7 + i * 13) % 10) / 10, o = ((passe * 29 + i * 41) % 76) - 38; tc.beginPath(); tc.arc((u0 + dx * f + nx * o) / 2, (v0 + dy * f + ny * o) / 2, 1.2 + (passe + i) % 3 * .7, 0, 7); tc.fill(); }
    tc.globalAlpha = 1; passe++; traceReste = 3.5; trace.visible = true; traceT.needsUpdate = true; };
  k.avance((dt) => { if (traceReste <= 0) return; traceReste -= dt; traceTic -= dt; if (traceTic > 0) return; traceTic = .15; tc.globalCompositeOperation = 'destination-out'; tc.fillStyle = 'rgba(0,0,0,.09)'; tc.fillRect(0, 0, 624, 416); tc.globalCompositeOperation = 'source-over'; if (traceReste <= 0) { tc.clearRect(0, 0, 624, 416); trace.visible = false; } traceT.needsUpdate = true; });

  const essuyer = (u, v) => { let n = 0; for (let i = mousse.length - 1; i >= 0; i--) { const s = mousse[i]; if (s.g.mort) { mousse.splice(i, 1); continue; } if (Math.hypot(s.u - u, s.v - v) < 82 + s.r * .6) { s.g.mort = true; mousse.splice(i, 1); n++; teintes[n % 4] = s.g.raie || s.g.couleur; if (n % 7 === 1) grain({ genre: 'bulle', u: s.u, v: s.v, z: s.g.z, r: 9, couleur: '#f4f0ff', vu: k.al(-90, 90), vv: k.al(-160, -20), g: 500, vie: .5 }); if (s.pose === 1) haut[s.bac] = Math.max(0, haut[s.bac] - s.r * .5); } } if (n) { passe++; k.son('essuie', u, .5); } return n; };
  const zEssuie = k.zone({ id: 'gag:essuyer', prio: 8, test: () => mousse.length > 25, bas: (p) => { essuyer(p.u, p.v); }, bouge: (p, d0, avant) => { const n = 4; let touche = 0; for (let i = 1; i <= n; i++) touche += essuyer(avant.u + (p.u - avant.u) * i / n, avant.v + (p.v - avant.v) * i / n); if (touche || traceReste > 3) etaler(avant.u, avant.v, p.u, p.v); } });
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
    /* une pince de métal (deux branches croisées, poignées rouges) tient le ruban par le bas */
    eclair_magnesium: (l) => [M(G.tube([[-l(30), l(8), 0], [-l(14), l(40), 0], [l(6), l(36), 0], [l(24), l(58), 0]], l(2.4), 24, 6), '#e4e8f0', 'metal'),
      M(G.tube([[-l(27), l(13), 0], [-l(34), l(5), l(2)], [-l(43), l(2), l(2)], [-l(54), -l(1), 0]], l(2.6), 20, 8), '#7c808a', 'metal'), M(G.tube([[-l(32), l(14), 0], [-l(34), l(5), -l(2)], [-l(38), -l(4), -l(2)], [-l(43), -l(14), 0]], l(2.6), 20, 8), '#7c808a', 'metal'),
      M(G.tube([[-l(47), l(1), 0], [-l(60), -l(3), 0]], l(4.6), 8, 10), '#b8382c', 'lisse'), M(G.tube([[-l(40.5), -l(8), 0], [-l(47), -l(20), 0]], l(4.6), 8, 10), '#b8382c', 'lisse'), M(G.boule(l(3.6), l(3.6), l(3.6), 10), '#c79a3a', 'metal', [-l(34), l(5), l(3)])],
    fantome_blanc: (l) => { const p = []; for (const s of [-1, 1]) p.push(M(G.tour([[0, 0], [l(17), 0], [l(17), l(26), 'rond'], [l(6), l(40)], [l(6), l(52)], [l(8), l(54)], [0, l(54)]], 18, .004), '#b9e2e4', 'lisse', [s * l(19), 0, 0], [0, 0, s * .12])); return p; },
  };
  const niches = [], tablettes = [];
  const EXP = F.experiences = { ids: NICHES.map((n) => n[0]).concat('bobine_tesla'), enCours: null };
  NICHES.forEach(([id, u, v]) => {
    const p = W(u, v, zn), l = (px) => L(px, zn);
    tablettes.push(M(G.boite(l(98), l(11), .17, .008), '#6e502e', 'bois', [p[0], p[1] - l(6), zn - .04]), M(G.plaque([[0, 0], [0, -l(26)], [l(7), -l(26)], [l(22), 0]], l(12), .004), '#4a3620', 'bois', [p[0] - l(30), p[1] - l(11), zn - .06]), M(G.plaque([[0, 0], [-l(22), 0], [-l(7), -l(26)], [0, -l(26)]], l(12), .004), '#4a3620', 'bois', [p[0] + l(30), p[1] - l(11), zn - .06]));
    const g = new T.Group(); g.position.set(...p); k.scene.add(g); /* vivante : la prendre ne fait jamais repeindre tout le décor */ bloc(MODELES[id](l), { ou: g, gras: 1.8 });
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

  const etincelles = (u, v, n, coul, force, angle, ouv) => { for (let i = 0; i < n; i++) { const a = (angle == null ? -Math.PI / 2 : angle) + k.al(-.5, .5) * (ouv == null ? 2.2 : ouv), s = k.al(.4, 1) * force; grain({ genre: 'etincelle', u, v, z: Z + .12, r: k.al(2.6, 5.5), couleur: coul, vu: Math.cos(a) * s, vv: Math.sin(a) * s, g: 700, vie: k.al(.4, 1.1), file: 1 }); } };
  const posees = (u, v, couleur, r, vie) => grain({ genre: 'mousse', u, v, z: Z + k.al(0, .1), r, couleur, vie: vie || 14 });

  const tubeOurs = (() => { const b = k.surTable(SU, SV), h = L(130, b[2]), p = W(SU, SV, Z); return k.verres([{ modele: 'fou-tube', x: p[0], y: p[1], z: p[2], h }], 24, true); })(); tubeOurs.cache = true;

  /* ═══ le bassin : un vrai plat creux, de l'eau qui ride, un canard de bain ═══ */
  const bassin = (() => {
    const c = k.surTable(SU, 702), rx = L(178, c[2]), rz = .23, h = .075, g = new T.Group(); g.position.set(...c); g.visible = false; k.scene.add(g);
    const plat = new T.Group(); plat.scale.z = rz / rx; g.add(plat);
    bloc([M(G.tour([[0, 0], [rx * .86, 0], [rx * 1.02, h * .9], [rx * 1.08, h], [rx * 1.04, h * 1.16], [rx * .97, h], [rx * .84, h * .28], [0, h * .28]], 40, .006), '#d9d3c4', 'lisse')], { ou: plat, gras: 2.2 });
    const pts = Array.from({ length: 10 }, () => new T.Vector4(0, 0, 9, 0));
    const mat = new T.ShaderMaterial({ uniforms: { t: k.FC.U.uT, P: { value: pts }, lum: k.teinteCommune, feu: { value: new T.Vector3(0, 0, 0) } }, vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float t; uniform vec4 P[10]; uniform vec3 lum, feu; varying vec2 u;
void main(){ float d = length(u); vec2 w = u + .025 * vec2(sin(u.y * 9. + t * 1.7), sin(u.x * 11. - t * 2.1));
  vec3 col = mix(vec3(.17, .47, .62), vec3(.33, .68, .77), smoothstep(-.6, .7, -w.y + .25 * sin(w.x * 3. + t * .6)));
  col *= 1. - .34 * smoothstep(.0, .5, w.y) * smoothstep(.55, .95, d);
  float refl = smoothstep(.025, .0, abs(w.y + .45 - .06 * sin(w.x * 7. + t))) * step(abs(w.x + .3), .28) + smoothstep(.02, .0, abs(w.y + .12)) * step(abs(w.x - .45), .16) + smoothstep(.02, .0, abs(w.y - .5)) * step(abs(w.x + .05), .2);
  for (int i = 0; i < 10; i++) { float age = P[i].z; if (age > 1.4) continue; vec2 q = (w - P[i].xy) * vec2(1., .8); float r = length(q), f = 1. - age / 1.4; float R = .05 + age * .42;
    float creux = smoothstep(.05, .02, abs(r - R + .045)), crete = smoothstep(.04, .015, abs(r - R)); col = mix(col, col * .55, creux * f); col = mix(col, vec3(.86, .97, .98), crete * f); }
  col = mix(col, vec3(.88, .97, .98), min(1., refl) * .8);
  float g = length((u - feu.xy) * vec2(1., .7)); col += vec3(.9, .6, .12) * feu.z * smoothstep(.65, .0, g);
  col = mix(col * lum, vec3(.10, .06, .11), smoothstep(.93, .965, d));
  gl_FragColor = vec4(col, 1.); }` });
    const eau = new T.Mesh(new T.CircleGeometry(1, 48), mat); eau.rotation.x = -Math.PI / 2; eau.scale.set(rx * .97, rz * .97, 1); eau.position.y = h * .9; g.add(eau);
    const l = (px) => L(px, c[2]), canard = new T.Group(); g.add(canard);
    bloc([M(G.boule(l(27), l(17), l(21), 16), '#ffc81e', 'caoutchouc', [0, l(13), 0]), M(G.boule(l(16), l(15), l(15), 16), '#ffc81e', 'caoutchouc', [l(15), l(35), 0]), M(G.tour([[0, 0], [l(9), 0], [l(6), l(7)], [0, l(15)]], 10, .002), '#ffc81e', 'caoutchouc', [-l(21), l(17), 0], [0, 0, .9]), M(G.boule(l(10), l(3.6), l(8), 10), '#f0701c', 'caoutchouc', [l(31), l(32), 0]), nu(M(G.boule(l(3.4)), '#140b18', 'lisse', [l(23), l(40), l(11)])), nu(M(G.boule(l(3.4)), '#140b18', 'lisse', [l(23), l(40), -l(11)])), M(G.boule(l(13), l(8), l(5), 10), '#f5b312', 'caoutchouc', [-l(3), l(16), l(19)], [0, 0, .25])], { ou: canard, gras: 1.7 });
    const bille = new T.Group(); g.add(bille); bloc([M(G.boule(l(9), l(7.5), l(9), 12), '#dfe3ec', 'metal', [0, l(4), 0])], { ou: bille, gras: 1.6 });
    const flammeT = k.toile(128, 192, (q) => { const f = (s, coul, trait) => { q.beginPath(); q.moveTo(64, 184); q.bezierCurveTo(64 - 58 * s, 184, 64 - 50 * s, 184 - 66 * s, 64 - 30 * s, 184 - 92 * s); q.lineTo(64 - 24 * s, 184 - 66 * s); q.bezierCurveTo(64 - 26 * s, 184 - 130 * s, 64 + 8 * s, 184 - 138 * s, 64 + 4 * s, 184 - 178 * s); q.bezierCurveTo(64 + 28 * s, 184 - 134 * s, 64 + 24 * s, 184 - 112 * s, 64 + 30 * s, 184 - 96 * s); q.lineTo(64 + 46 * s, 184 - 120 * s); q.bezierCurveTo(64 + 66 * s, 184 - 56 * s, 64 + 58 * s, 184, 64, 184); q.fillStyle = coul; q.fill(); if (trait) { q.lineWidth = 7; q.strokeStyle = '#1a0e1e'; q.stroke(); } }; f(1, '#ff9418', 1); f(.68, '#ffd23a'); f(.38, '#fff6c8'); });
    const flamme = k.plan(flammeT, l(40), l(60), [0, 0, 0], { melange: true, lumineux: true, ou: k.scene }); flamme.geometry.translate(0, l(26), 0); flamme.renderOrder = 4; flamme.visible = false;
    let tic = 0, ip = 0;
    return { g, c, rx, rz, h, pts, mat, canard, bille, flamme, l,
      rider(x, z) { pts[ip = (ip + 1) % 10].set(x, z, 0, 0); },
      pas(dt) { for (const p of pts) p.z += dt; tic -= dt; if (tic < 0) { tic = .42; this.rider(canard.position.x / rx, -canard.position.z / rz); } },
    };
  })();

  /* ═══ le feu dessiné : une gerbe d'encre à pointes (magnésium, thermite) ; elle respire lentement, elle ne clignote pas ═══ */
  const gerbeT = (ext, mil, coeur) => k.toile(256, 256, (q) => { const etoile = (n, r0, r1, coul, trait, dec) => { q.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * 6.2832 + dec, r = i % 2 ? r0 * (1 + ((i * 7) % 5) * .05) : r1 * (.72 + ((i * 13) % 7) * .047); q[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } q.closePath(); q.fillStyle = coul; q.fill(); if (trait) { q.lineWidth = 6; q.lineJoin = 'miter'; q.strokeStyle = '#1a0e1e'; q.stroke(); } };
    etoile(13, 58, 122, ext, 1, .1); etoile(10, 40, 88, mil, 0, .45); etoile(8, 26, 56, coeur, 0, .2); });
  const feuBlanc = k.plan(gerbeT('#bfe0ff', '#eef8ff', '#ffffff'), 1, 1, [0, 0, .3], { melange: true, lumineux: true }), feuOr = k.plan(gerbeT('#ff9a1e', '#ffd84a', '#fffbe0'), 1, 1, [0, 0, .3], { melange: true, lumineux: true });
  for (const q of [feuBlanc, feuOr]) { q.visible = false; q.renderOrder = 8.5; }
  const gerbeFeu = (q, u, v, taille, t) => { q.visible = taille > 4; if (!q.visible) return; const s = L(taille, .3) * (1 + .09 * Math.sin(t * 9.4) + .05 * Math.sin(t * 5.7)); q.position.set(...W(u, v, .3)); q.scale.set(s, s, 1); q.rotation.z = Math.sin(t * 3.1) * .22; };

  /* ═══ la thermite : le filet de métal, la flaque dans le sable, la vitre ═══ */
  const filetM = new T.ShaderMaterial({ uniforms: { t: k.FC.U.uT, a: { value: 0 }, fr: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, a, fr; varying vec2 u;
void main(){ float y = 1. - u.y; if (y > fr) discard; float x = (u.x - .5) * 2. + .16 * sin(y * 9. - t * 13.) * y; float larg = .48 + .2 * sin(y * 17. - t * 21.) + .28 * smoothstep(.8, 1., y); float d = abs(x) / larg; if (d > 1.) discard;
  vec3 col = d > .72 ? vec3(.12, .05, .08) : d > .46 ? vec3(1., .46, .08) : d > .2 ? vec3(1., .78, .22) : vec3(1., .97, .78); gl_FragColor = vec4(col, a); }` });
  const filet = new T.Mesh(new T.PlaneGeometry(1, 1), filetM); filet.visible = false; filet.renderOrder = 7.5; k.effets.add(filet);
  const flaqueT = k.toile(256, 96, (q) => { const tache = (s, coul, trait) => { q.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.2832, r = s * (1 + ((i % 18) * 7 % 5 - 2) * .06); q[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r * 118, 48 + Math.sin(a) * r * 36); } q.closePath(); q.fillStyle = coul; q.fill(); if (trait) { q.lineWidth = 7; q.strokeStyle = '#1a0e1e'; q.stroke(); } }; tache(1, '#ff6a12', 1); tache(.7, '#ffc83a'); tache(.36, '#fff6c0'); });
  const flaque = k.plan(flaqueT, 1, 1, [0, 0, .2], { melange: true, lumineux: true }); flaque.visible = false; flaque.renderOrder = 7.6; flaque.material.depthTest = false;
  const vitreT = k.toile(256, 320, (q) => { q.fillStyle = 'rgba(190,230,240,.13)'; q.fillRect(8, 8, 240, 304); q.lineCap = 'round'; q.strokeStyle = 'rgba(255,255,255,.75)'; for (const [x, y, lg, w] of [[36, 120, 84, 9], [58, 134, 48, 4], [180, 270, 62, 7]]) { q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.lineTo(x + lg * .62, y - lg); q.stroke(); }
    q.strokeStyle = '#1a0e1e'; q.lineWidth = 9; q.strokeRect(8, 8, 240, 304); q.strokeStyle = '#8b6a2c'; q.lineWidth = 3; q.strokeRect(9, 9, 238, 302); q.fillStyle = '#d9a441'; for (const x of [16, 240]) for (const y of [16, 304]) { q.beginPath(); q.arc(x, y, 7, 0, 7); q.fill(); q.lineWidth = 2; q.strokeStyle = '#1a0e1e'; q.stroke(); } });
  const vitre = k.plan(vitreT, L(250, .34), L(290, .34), [0, 0, .34], { melange: true }); vitre.visible = false; vitre.renderOrder = 9.5; vitre.material.depthTest = false;
  const voileT = k.toile(256, 320, (c) => { c.lineWidth = 7; c.strokeStyle = 'rgba(70,60,90,.9)'; c.fillStyle = 'rgba(244,246,255,.82)'; c.beginPath(); c.moveTo(30, 290); c.bezierCurveTo(30, 90, 50, 20, 128, 20); c.bezierCurveTo(206, 20, 226, 90, 226, 290); for (let x = 226; x > 30; x -= 49) c.quadraticCurveTo(x - 24, 232, x - 49, 290); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#1c1226'; c.beginPath(); c.ellipse(96, 112, 14, 22, 0, 0, 7); c.ellipse(160, 112, 14, 22, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(128, 172, 17, 12, 0, 0, 7); c.fill(); });
  const DEROULE = {
    dentifrice_geant: { duree: 12, pas(t, dt, s) {
      if (t < .9) return; const a = t - .9;
      /* dès la sortie, quatre rubans qui s'écartent : jamais de colonne ; leurs têtes sont effilées et éclaboussent */
      const RUBANS = [[-560, -720, '#f6f1e6', '#e0408a'], [290, -1010, '#c6eef2', '#1f9fb8'], [-300, -960, '#fdeeb4', '#f08a10'], [570, -760, '#f8d3e6', '#2fb6c8']];
      s.reste = (s.reste || 0) + dt * (t < 6.4 ? 120 + etat.demesure * 30 : 0);
      while (s.reste >= 1) { s.reste--; s.num = (s.num || 0) + 1; const i = s.num % 4, R_ = RUBANS[i], fine = Math.min(1, .38 + a * .9), ond = Math.sin(a * (3.1 + i * .5) + i * 2.1);
        bulleDeMousse(SU + (i < 2 ? -1 : 1) * 5 + (i % 2 ? 6 : -6), 606, R_[0] + ond * 120 + k.al(-18, 18), R_[1] * (1 + .07 * Math.sin(a * 4.3 + i)) + k.al(-18, 18), (k.al(17, 22) + Math.min(1, Math.max(0, a - 1.3)) * k.al(5, 15)) * fine, R_[2], R_[3]); }
      /* et ça déborde au pied : des paquets qui retombent tout de suite, de part et d'autre */
      s.pied = (s.pied || 0) + dt * (a > 1.2 && t < 7.2 ? 42 : 0);
      while (s.pied >= 1) { s.pied--; const c = k.hasard() < .5 ? -1 : 1, R_ = RUBANS[(k.hasard() * 4) | 0]; bulleDeMousse(SU + c * k.al(10, 40), 614, c * k.al(60, 390), -k.al(180, 480), k.al(24, 38), R_[2], R_[3]); }
      if (a < .7 && k.hasard() < dt * 40) grain({ genre: 'bulle', u: SU + k.al(-20, 20), v: 590, r: k.al(6, 13), couleur: '#e4fbff', vu: k.al(-520, 520), vv: -k.al(250, 800), g: 800, vie: .9 });
      if (t > 1 && !s.son) { s.son = 1; k.son('pschitt', SU, 1); etat.secousse = .5; } } },
    serpent_carbone: { duree: 14, pas(t, dt, s) {
      /* un serpent de charbon noueux : il se vrille, se ramifie, s'effeuille ; ses bouts restent pointus */
      if (!s.tas) {
        s.tas = grain({ genre: 'charbon', u: SU, v: SV - 14, r: 30, couleur: '#f4efe0', vie: 13.5 });
        /* tout part en même temps dans plusieurs sens : jamais un tronc seul */
        const BRANCHES = [[0, 21, [[636, 668], [590, 648], [546, 598], [578, 550], [520, 522], [468, 548], [436, 500]]], [0, 21, [[636, 668], [692, 642], [746, 658], [792, 608], [758, 560], [808, 518], [868, 540]]], [0, 19, [[636, 666], [606, 602], [670, 560], [622, 506], [570, 478], [588, 426]]],
          [150, 15, [[670, 560], [728, 538], [714, 478], [774, 446], [820, 470]]], [110, 13, [[546, 598], [492, 614], [466, 574], [418, 590]]], [230, 12, [[622, 506], [694, 474], [672, 422], [724, 390]]], [200, 11, [[792, 608], [848, 612], [866, 580], [908, 592]]], [260, 10, [[520, 522], [520, 468], [470, 450], [476, 414]]]];
        s.noeuds = [];
        for (const [depart, gros, P] of BRANCHES) { let d = depart; const pts = []; for (let i = 0; i + 1 < P.length; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 9 | 0);
              for (let j = 0; j < n; j++) { const f = j / n, c = (m) => .5 * (2 * p1[m] + (p2[m] - p0[m]) * f + (2 * p0[m] - 5 * p1[m] + 4 * p2[m] - p3[m]) * f * f + (3 * p1[m] - p0[m] - 3 * p2[m] + p3[m]) * f * f * f); pts.push([c(0), c(1)]); } }
          for (let i = 0; i < pts.length; i++) { const [u, v] = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; const f = i / pts.length;
            s.noeuds.push({ d, u: u + Math.sin(i * 1.9) * 5, v: v + Math.cos(i * 2.3) * 5, r: gros * (1 - .78 * f) * (1 + .2 * Math.sin(i * 1.15)), rot: Math.atan2(-(q[1] - o[1]), q[0] - o[0]) - Math.PI / 2 + Math.sin(i * .9) * .35, bout: depart + pts.length * 9 }); d += 9; } }
        s.noeuds.sort((a, b) => a.d - b.d); s.i = 0;
      }
      if (t > .5 && s.tas) s.tas.couleur = t > 2 ? '#1c1614' : t > 1.2 ? '#4a4652' : '#e8d050';
      const pousse = borne(t - 2, 0, 6.6) * 140;
      while (s.i < s.noeuds.length && s.noeuds[s.i].d <= pousse) { const n = s.noeuds[s.i++], g = grain({ genre: 'charbon', masse: 'cendre', u: n.u, v: n.v, z: Z + k.al(-.04, .06), r: n.r, couleur: s.i % 3 ? '#322f3a' : '#4a4754', vie: 13.6 - t });
        if (!g) continue; g.rot = n.rot; const x0 = g.x, y0 = g.y, r0 = g.r, ph = n.d * .012;
        g.maj = (q) => { const jeune = borne((Math.min((t2.t - 2) * 140, n.bout) - n.d) / 110, 0, 1), fini = borne(((t2.t - 2) * 140 - n.bout) / 200, 0, 1), ep = Math.max(.16 + .84 * jeune, .2 + .25 * fini); q.r = r0 * ep; q.x = x0 + Math.sin(t2.t * 2.2 + ph) * .006 * Math.min(1, n.d / 200); q.y = y0; };
        if (s.i % 9 === 0) etincelles(n.u, n.v, 2, '#ff9a30', 170);
        if (s.i % 7 === 0) grain({ genre: 'charbon', masse: 'cendre', u: n.u + k.al(-34, 34), v: n.v + k.al(-30, 20), z: Z + .1, r: k.al(4, 8), couleur: '#4a4754', vv: k.al(30, 90), vu: k.al(-50, 50), g: 120, vie: k.al(1.2, 2.4) }); }
      const t2 = s.t2 || (s.t2 = { t: 0 }); t2.t = t;
      if (t > 2.4 && t < 9 && (s.f = (s.f || 0) - dt) < 0) { s.f = 1.1; fumee(SU + k.al(-150, 150), SV - 200, Z, { couleur: '#77706c', debit: .5, duree: 1 }); } } },
    sodium_torpille: { duree: 8, pas(t, dt, s) {
      const B = bassin, l = B.l, entre = PC.doux(borne(t / .5, 0, 1)), sort = PC.doux(borne((t - 7.4) / .6, 0, 1));
      B.g.visible = true; B.g.position.y = B.c[1] + (1 - entre) * -.9 + sort * -.9;
      const a = t * 3.9, x = (Math.sin(a) * .62 + Math.sin(a * 3.3) * .12) * Math.min(1, t) * B.rx, z = (Math.sin(a * 1.7) * .46 + .08) * B.rz;
      const vx = x - (s.x == null ? x : s.x); s.x = x;
      const vivant = t > .55 && t < 5.6, y = B.h * .9;
      B.bille.visible = B.flamme.visible = vivant; B.bille.position.set(x, y, z);
      const P = [B.g.position.x + x, B.g.position.y + y, B.g.position.z + z]; B.flamme.position.set(P[0], P[1] + l(5), P[2] + .012);
      const gros = 1 + .14 * Math.sin(t * 17) + .1 * Math.sin(t * 29); B.flamme.scale.set(.95 * gros, 1.05 + .18 * Math.sin(t * 13), 1); B.flamme.rotation.z = borne(vx / Math.max(.001, dt) * 1.3, -1.15, 1.15);
      const uv = k.UV(...P), u = uv[0], v = uv[1];
      B.mat.uniforms.feu.value.set(x / B.rx, -z / B.rz, vivant ? .55 : Math.max(0, B.mat.uniforms.feu.value.z - dt * 2));
      /* le canard s'écarte, se retourne, sursaute au claquement */
      const cx = B.canard.position.x, but = (x > 0 ? -.62 : .62) * B.rx; B.canard.position.x += (but - cx) * Math.min(1, dt * 2.4); B.canard.position.z += ((z > 0 ? -.3 : .3) * B.rz - B.canard.position.z) * Math.min(1, dt * 2);
      const saut = t > 5.6 && t < 6.5 ? Math.sin((t - 5.6) / .9 * Math.PI) : 0;
      B.canard.position.y = B.h * .78 + Math.sin(t * 5.2) * l(2) + saut * l(46); B.canard.rotation.z = Math.sin(t * 4.3) * .12 + saut * .5;
      s.cap = s.cap == null ? 0 : s.cap; s.cap += ((x > cx ? -.25 : Math.PI + .25) - s.cap) * Math.min(1, dt * 3); B.canard.rotation.y = s.cap;
      B.pas(dt);
      if (vivant) { briller(u, v - 14, '#ffd23a', .42, 110); s.r = (s.r || 0) - dt; if (s.r < 0) { s.r = .09; B.rider(x / B.rx, -z / B.rz); etincelles(u, v - 12, 2, '#ffe080', 300); grain({ genre: 'volute', u, v: v - 46, z: B.g.position.z + z, r: k.al(8, 12), couleur: '#eceaf4', vv: -70, vie: 1.1, gonfle: 1.6, a: .65 }); } if (!s.s) { s.s = 1; k.son('siffle', u, .7); } }
      if (t > 5.6 && !s.claque) { s.claque = 1; B.rider(x / B.rx, -z / B.rz); etincelles(u, v - 8, 36, '#ffe080', 560, -Math.PI / 2, 2.6); etat.secousse = .5; fumee(u, v - 30, Z, { couleur: '#f0ecf4', duree: .8, debit: .8 }); for (let i = 0; i < 16; i++) grain({ genre: 'goutte', u: u + k.al(-20, 20), v: v - 6, z: B.g.position.z + .05, r: k.al(4, 8), couleur: '#8fd4e4', vu: k.al(-230, 230), vv: -k.al(150, 430), g: 950, vie: .8 }); k.son('claque', u, 1); s.cu = u; s.cv = v; }
      gerbeFeu(feuOr, s.cu || 0, (s.cv || 0) - 14, s.claque && t < 6.15 ? 190 * Math.sin(borne((t - 5.6) / .55, 0, 1) * Math.PI) : 0, t);
      if (t > 5.75) briller(u, v, '#ffd23a', 0); }, fin() { bassin.g.visible = false; bassin.flamme.visible = false; feuOr.visible = false; for (const p of bassin.pts) p.z = 9; } },
    volcan_cendres: { duree: 13, pas(t, dt, s) {
      if (t > .6 && t < 8.5) { briller(SU, SV - 105, '#ff7a20', .45 + .08 * Math.sin(t * 9), 170); s.r = (s.r || 0) + dt * (34 + etat.demesure * 30); while (s.r >= 1) { s.r--; etincelles(SU + k.al(-8, 8), SV - 102, 1, k.hasard() < .6 ? '#ffb030' : '#ff5a1e', 520, -Math.PI / 2, 1.1);
          if (k.hasard() < .62) { const u = SU + k.al(-9, 9), g = grain({ genre: 'charbon', masse: 'cendre', u, v: SV - 100, z: Z + k.al(-.05, .2), r: k.al(7, 17), couleur: ['#5c7650', '#738a62', '#48603f'][(k.hasard() * 3) | 0], vu: (s.vu = k.al(-1, 1) * k.al(.1, 1) * 140), vv: -(s.vv = k.al(120, 430)), g: 620, vie: 12.6 - t }); if (g) { /* là où ce grain retombera : le tas est un cône au pied du volcan, haut au milieu, nul sur les bords */ const tombe = u + s.vu * (s.vv + Math.sqrt(s.vv * s.vv + 1240 * 108)) / 620, cone = Math.pow(Math.max(0, 1 - Math.abs(tombe - SU) / 165), 1.3); const sol = W(u, SV + 12 - k.al(0, 22) - cone * Math.min(1, t / 7.5) * k.al(60, 120), g.z)[1]; g.sol = sol; g.gonfle = .5; } } } if (!s.s) { s.s = 1; k.son('gresil', SU, .8); } }
      if (t > 8.5) briller(SU, SV - 70, '#ff7a20', 0); } },
    thermite: { duree: 9, pas(t, dt, s) {
      /* la vitre descend d'abord, puis le creuset : cœur blanc, gerbes, un filet de métal qui coule dans le sable */
      const V0 = SV - 4, bas = V0 - 66, haut = V0 - 128, sable = V0 - 31;
      const vit = PC.doux(borne(t / .6, 0, 1)), sort = PC.doux(borne((t - 8.3) / .6, 0, 1)); vitre.visible = true; vitre.position.set(...W(SU, V0 - 100 - (1 - vit) * 620 - sort * 620, .34));
      const brule = t > .8 && t < 5;
      gerbeFeu(feuOr, SU, haut - 26, brule ? 170 * PC.doux(borne((t - .8) / .35, 0, 1)) * (t > 4.4 ? (5 - t) / .6 : 1) : 0, t);
      if (brule) { briller(SU, haut - 16, '#ffb840', Math.min(1, (t - .8) / .3) * .55, 210); s.r = (s.r || 0) + dt * 46; while (s.r >= 1) { s.r--; etincelles(SU + k.al(-18, 18), haut - 8, 1, k.hasard() < .5 ? '#fff0b0' : '#ffb020', 700, -Math.PI / 2, 2.3); } if (k.hasard() < dt * 22) etincelles(SU + k.al(-8, 8), sable - 8, 3, '#ffd060', 260, -Math.PI / 2, 2.4); if (!s.s) { s.s = 1; k.son('rugit', SU, 1); etat.secousse = .35; } }
      const coule = t > 1.4 && t < 5.4; filet.visible = coule; if (coule) { const a = W(SU, bas, .2), b = W(SU, sable + 3, .2); filet.position.set(a[0], (a[1] + b[1]) / 2, .2); filet.scale.set(L(30, .2), a[1] - b[1], 1); filetM.uniforms.fr.value = borne((t - 1.4) / .35, 0, 1); filetM.uniforms.a.value = borne((5.4 - t) / .4, 0, 1); }
      const fl = PC.doux(borne((t - 1.7) / 3.2, 0, 1)); flaque.visible = t > 1.7; if (flaque.visible) { flaque.position.set(...W(SU, sable + 2, .21)); flaque.scale.set(L(20 + fl * 100, .21), L(10 + fl * 22, .21), 1); const froid = borne((t - 5.2) / 2.4, 0, 1); if (!s.teinte) s.teinte = flaque.material.uniforms.uL.value; s.teinte.setRGB(1 - froid * .45, 1 - froid * .66, 1 - froid * .68); flaque.material.uniforms.uA.value = 1 - sort; }
      if (t > 5) briller(SU, sable, '#ff6a10', Math.max(0, .4 - (t - 5) * .12), 140);
      if (t > 1 && t < 6 && (s.f = (s.f || 0) - dt) < 0) { s.f = 1.3; fumee(SU, haut - 90, Z, { couleur: '#d8d0c8', duree: .8, debit: .45 }); } }, fin() { vitre.visible = filet.visible = flaque.visible = feuOr.visible = false; } },
    ours_hurleur: { duree: 9, pas(t, dt, s) {
      tubeOurs.cache = false;
      if (s.n) { const f = PC.doux(borne(t / 1.1, 0, 1)), p = W(SU, SV - 190 + f * f * 165, Z); s.n.g.position.set(p[0], p[1], p[2] - .01); s.n.g.scale.setScalar(1.25); s.n.g.visible = t < 2.2; }
      if (t > 1 && t < 5.4) { briller(SU, SV - 130, '#b45cff', .55 + .14 * Math.sin(t * 11), 250); s.r = (s.r || 0) - dt; if (s.r < 0) { s.r = .035; grain({ genre: 'volute', u: SU + k.al(-12, 12), v: SV - 100, z: Z + .13, r: k.al(20, 34), couleur: ['#c060ff', '#8a3ae0', '#e8a0ff'][(k.hasard() * 3) | 0], vv: -k.al(160, 420), vu: k.al(-230, 230), vie: k.al(.25, .55), gonfle: .4 }); etincelles(SU, SV - 100, 1, '#e8b0ff', 420, -Math.PI / 2, 1); } if (!s.s) { s.s = 1; k.son('hurle', SU, 1); etat.secousse = .8; } if (t < 4 && (s.f = (s.f || 0) - dt) < 0) { s.f = .9; fumee(SU, SV - 270, Z, { couleur: '#8d8496', debit: .9, duree: .8 }); } }
      if (t > 8.6) tubeOurs.cache = true;
      if (t > 5.4) { briller(SU, SV - 130, '#b45cff', 0); if (!s.halo) { s.halo = [[0, -60, 26], [0, -20, 34], [-22, -84, 13], [22, -84, 13], [-20, 4, 15], [20, 4, 15]].map(([du, dv, r]) => grain({ genre: 'bulle', u: SU + du, v: SV - 40 + dv, r, couleur: '#e8c8ff', vie: 3.4, a: .9 })); } } } },
    eclair_magnesium: { duree: 8, pas(t, dt, s) {
      /* une seule montée douce ; la flamme remonte le ruban en se tordant */
      const M0 = SU - 178, f = borne((t - 1.2) / 2.8, 0, 1), U = [M0 - 66, M0 - 31, M0 + 13, M0 + 53], V = [SV - 22, SV - 92, SV - 83, SV - 132], i = Math.min(2, (f * 3) | 0), q = f * 3 - i, u = U[i] + (U[i + 1] - U[i]) * q, v = V[i] + (V[i + 1] - V[i]) * q;
      const monte = PC.doux(borne((t - 1.2) / .45, 0, 1)) * (1 - borne((t - 3.6) / .45, 0, 1));
      gerbeFeu(feuBlanc, u, v, t > 1.2 && t < 4.1 ? 215 * monte : 0, t);
      if (t > 1.2 && t < 4) { briller(u, v, '#9cc4ff', .45, 230); ombreVise = .62; if (!s.s) { s.s = 1; k.son('gresil', SU, 1); } if (k.hasard() < dt * 34) etincelles(u, v, 2, '#ffffff', 340, -Math.PI / 2, 2.8); s.f = (s.f || 0) - dt; if (s.f < 0) { s.f = .16; grain({ genre: 'volute', u: u + k.al(-20, 20), v: v - 90, z: Z, r: k.al(16, 26), couleur: '#f4f4fa', vv: -k.al(70, 140), vu: k.al(-30, 30), vie: 1.8, gonfle: 1.3, a: .75 }); } }
      if (t > 4) { briller(M0, SV - 108, '#cfe4ff', 0); ombreVise = 0; }
      if (t > 3.4 && !s.cendre) { s.cendre = 1; for (let i = 0; i < 40; i++) { const g = grain({ genre: 'charbon', masse: 'cendre', u: M0 + k.al(-55, 55), v: SV - 60 - k.al(0, 100), z: Z + .1, r: k.al(6, 12), couleur: '#e4e2dc', vv: k.al(-60, 10), vie: 4.4 }); if (g) { const u0 = g.x, ph = k.al(0, 6); g.maj = (q, d) => { q.vy = -.09; q.y += q.vy * d; q.x = u0 + Math.sin(q.t * 2.6 + ph) * .05 * Math.min(1, q.t); q.y = Math.max(q.y, k.TABLE.y + .01); }; } } } }, fin() { ombreVise = 0; feuBlanc.visible = false; } },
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

  const DECALE = { eclair_magnesium: -178 };   /* le magnésium se tient à gauche : rien ne vient sur le visage de l'alambic */
  let cours = null;
  function lancer(id) {
    if (cours) return false; const d = DEROULE[id]; if (!d) return false;
    const n = niches.find((q) => q.id === id); if (n) { n.vol = 1; n.t = 0; }
    cours = { id, d, s: { n }, t: -.55 }; EXP.enCours = id; k.dire('experience', { id: 'exp:' + id }); if (PC.vu) PC.vu('exp:' + id); return true;
  }
  k.avance((dt) => {
    for (const n of niches) if (n.vol) { n.t += dt; const fin = cours && cours.id === n.id; const f = borne(fin ? n.t / .55 : 1, 0, 1), but = W(SU + (DECALE[n.id] || 0), SV - 4, Z); const x = n.p[0] + (but[0] - n.p[0]) * PC.doux(f), y = n.p[1] + (but[1] - n.p[1]) * PC.doux(f) + Math.sin(f * Math.PI) * .25, z = zn + (Z - zn) * f; if (!(fin && n.id === 'ours_hurleur' && cours.t >= 0)) { n.g.position.set(x, y, z); n.g.scale.setScalar((1 + f * 1.2) * CZ_(z)); n.g.visible = !(fin && n.id === 'sodium_torpille' && n.t > .6); } if (!fin) { n.vol = 0; n.g.position.set(...n.p); n.g.scale.setScalar(1); n.g.visible = true; } }
    if (!cours) return; cours.t += dt; if (cours.t < 0) return;
    cours.d.pas(cours.t, dt, cours.s);
    if (cours.t >= cours.d.duree) { if (cours.d.fin) cours.d.fin(cours.s); tubeOurs.cache = true; briller(lum.u, lum.v, lum.coul, 0); cours = null; EXP.enCours = null; }
  });
  function CZ_(z) { return (F.geometrie.CZ - z) / (F.geometrie.CZ - zn) * .9 + .1; } /* la niche est loin : on garde la taille à l'écran en avançant, à peine plus grand */
  EXP.lancer = lancer;
  return { lancer, niches, enCours: () => cours && cours.id, essuyer };
});
})(typeof window !== 'undefined' ? window : globalThis);
