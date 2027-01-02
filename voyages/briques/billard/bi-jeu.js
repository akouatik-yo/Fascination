/* Le billard qui se retourne · le jeu : visée, Main adverse, boules à caractère, retournement, les trois jeux de billes. */
(function (r) {
  'use strict';
  const BI = r.BI, JX = r.JX;
  const SPECIALES = ['bombe', 'aimant', 'neige', 'savon', 'gluante', 'dormeuse', 'ressort', 'panique'];
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const NEUF = svg('M5 12a7 7 0 1 0 2.2-5.1M7 2.500v4.800h4.800'), TOURNE = svg('M3.500 9c2-4 15-4 17 0M20.500 4v5h-5M20.500 15c-2 4-15 4-17 0M3.500 20v-5h5');
  const COULS = { givre: [.65, .85, 1], mousse: [1, .93, .95], sable: [.9, .72, .4] };
  let E = null, T;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), hasard = (a, b) => a + Math.random() * (b - a), un = (l) => l[Math.random() * l.length | 0];

  /* ---------- le son de la pièce ---------- */
  const son = {
    choc: (f) => { JX.son.bruit({ f: 3400, q: 6, d: .035, v: Math.min(.5, f * .25) }); JX.son.note({ f: 1900 + Math.random() * 300, d: .05, v: Math.min(.18, f * .09) }); },
    verre: (f) => { JX.son.note({ f: 2600 + Math.random() * 900, d: .09, v: Math.min(.14, f * .14) }); JX.son.bruit({ f: 5200, q: 9, d: .025, v: Math.min(.2, f * .2) }); },
    bande: (f) => JX.son.bruit({ f: 260, q: 2, d: .09, v: Math.min(.35, f * .2), type: 'lowpass' }),
    queue: (f) => { JX.son.bruit({ f: 1300, q: 3, d: .06, v: .15 + f * .06 }); JX.son.note({ f: 210, f2: 90, d: .08, v: .2 }); },
    mache: () => { for (let i = 0; i < 3; i++) { JX.son.note({ f: 190, f2: 80, d: .13, v: .22, forme: 'triangle', retard: i * .19 }); JX.son.bruit({ f: 500, q: 4, d: .07, v: .16, retard: i * .19 + .05 }); } },
    crache: () => { JX.son.note({ f: 110, f2: 520, d: .22, v: .25, forme: 'sawtooth' }); JX.son.bruit({ f: 900, f2: 3000, d: .25, v: .2 }); },
    boum: () => { JX.son.bruit({ f: 900, f2: 60, d: .7, v: .6, type: 'lowpass' }); JX.son.note({ f: 90, f2: 30, d: .5, v: .4 }); },
    tinte: (h = 880) => { JX.son.note({ f: h, d: .5, v: .12 }); JX.son.note({ f: h * 1.5, d: .6, v: .08, retard: .09 }); },
    levier: () => { JX.son.bruit({ f: 700, q: 8, d: .08, v: .3 }); JX.son.note({ f: 70, f2: 130, d: 1.7, v: .14, forme: 'sawtooth', attaque: .3 }); JX.son.bruit({ f: 240, q: 3, d: 1.9, v: .12, attaque: .5 }); },
    plouf: (f) => { JX.son.bruit({ f: 1500, f2: 400, d: .28, v: Math.min(.3, .08 + f * .14), type: 'lowpass' }); JX.son.note({ f: 600 + Math.random() * 300, f2: 250, d: .12, v: .08 }); },
    bravo: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { JX.son.note({ f, d: i > 5 ? 1.1 : .22, v: .16, forme: 'triangle', retard: i * .13 }); JX.son.note({ f: f * 2, d: .3, v: .04, retard: i * .13 }); }); for (let i = 0; i < 26; i++) JX.son.bruit({ f: 1800 + Math.random() * 2500, q: 2, d: .035, v: .09, retard: .2 + Math.random() * 2.6 }); },
    gag: () => JX.son.note({ f: 520, f2: 150, d: .45, v: .18, forme: 'triangle' })
  };
  const dire = (t, s = 2.6) => { E.dit.textContent = t; E.dit.classList.remove('parti'); clearTimeout(E.ditT); const d = E.dit; E.ditT = setTimeout(() => d.classList.add('parti'), s * 1000); };

  /* ---------- le billard : la mise ---------- */
  function mise() {
    const M = BI.table(), R = BI.P.R, d = R * 2 + .0008;
    M.boules.push(BI.boule(0, 'blanche', -.7, 0));
    const ordre = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 14, 6, 15, 7]; let k = 0;
    for (let a = 0; a < 5; a++) for (let j = 0; j <= a; j++) M.boules.push(BI.boule(ordre[k++], 'pleine', .55 + a * d * .867, (j - a / 2) * d));
    return M;
  }
  const blanche = () => E.M.boules.find((b) => b.id === 0);
  /* une place libre près du point demandé */
  function place(M, x, z, sauf) {
    for (let i = 0; i < 400; i++) { const a = i * 2.4, d = .012 * Math.sqrt(i) * 3, px = borne(x + Math.cos(a) * d, -1.3, 1.3), pz = borne(z + Math.sin(a) * d, -.62, .62); if (M.boules.every((b) => b === sauf || !b.on || Math.hypot(b.x - px, b.z - pz) > (b.r + BI.P.R) * 1.08)) return [px, pz]; }
    return [x, z];
  }

  /* ---------- les mailles, tenues à jour d'après la physique ---------- */
  function maillage(b, face) {
    const cle = (face === E.t.faceB ? 'B' : 'A') + b.id; let m = E.mailles.get(cle);
    if (m && m.userData.type !== b.type) { m.parent.remove(m); m = null; }
    if (!m) { m = BI.mailleBoule(b.type, b.id); face.add(m); E.mailles.set(cle, m); m.traverse((o) => { if (o.material && !o.material.userData.jx) { o.material.userData.jx = 1; JX.cachable(o.material); } }); }
    return m;
  }
  const _q = () => E.q, _a = () => E.a;
  function suivre(M, face, ombres, dt) {
    let i = 0;
    for (const b of M.boules) {
      const m = maillage(b, face), vol = E.vols.find((v) => v.b === b);
      m.visible = b.on || !!vol || !!b.voie;
      if (!m.visible) continue;
      let x = b.x, z = b.z, y = b.y + b.r;
      if (vol) { x = vol.x; y = vol.y; z = vol.z; }
      if (b.voie) { x = b.voie.p.x; y = b.voie.p.y + b.r * .7; z = b.voie.p.z; }
      const px = m.position.x, pz = m.position.z, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      m.position.set(x, y, z); m.scale.setScalar(b.r);
      if (d > 1e-5 && d < .3) { _a().set(dz / d, 0, -dx / d); m.userData.roule.quaternion.premultiply(_q().setFromAxisAngle(_a(), d / b.r)); }
      if (b.wy && dt) m.userData.roule.quaternion.premultiply(_q().setFromAxisAngle(_a().set(0, 1, 0), b.wy * dt));
      const dbt = m.userData.debout, v = Math.hypot(b.vx, b.vz);
      if (dbt.children.length) {
        if (b.type === 'panique') dbt.position.set(b.charge ? Math.sin(E.temps * 60) * .03 : 0, 0, 0);
        if (dbt.userData.meche) dbt.userData.meche.scale.setScalar(.1 + Math.random() * .08);
        if (v > .05) dbt.rotation.y = Math.atan2(b.vx, b.vz) * .3;
      }
      if (ombres && face.visible) ombres.poser(i++, x + .012, (M.relief ? M.relief(x, z).h : 0) + .0025 + i * 1e-5, z - .008, b.r * 1.55, borne(1.25 - (y - b.r - (M.relief ? M.relief(x, z).h : 0)) * 4, .3, 1));
    }
    if (ombres) for (; i < 24; i++) ombres.oter(i);
  }

  /* ---------- étincelles, fumées, bulles : un seul nuage de points ---------- */
  function poussiere() {
    const N = 360, ge = new T.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('color', new T.BufferAttribute(col, 3));
    const tex = BI.toile(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#fffc'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
    const pts = new T.Points(ge, new T.PointsMaterial({ size: .035, map: tex, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    pts.frustumCulled = false; E.J.objet.add(pts); const L = [];
    for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -99; L.push({ t: 0 }); } let k = 0;
    return {
      jeter(x, y, z, n, c, o = {}) { for (let i = 0; i < n; i++) { const p = L[k = (k + 1) % N], a = Math.random() * 6.283, v = Math.random() * (o.v || .5); Object.assign(p, { i: k, t: (o.t || .8) * hasard(.5, 1), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * (o.haut === undefined ? .6 : o.haut), g: o.g === undefined ? 1.6 : o.g }); pos.set([x, y, z], k * 3); col.set(c, k * 3); } },
      pas(dt) { let vif = false; for (const p of L) { if (p.t <= 0) continue; vif = true; p.t -= dt; p.vy -= p.g * dt; pos[p.i * 3] += p.vx * dt; pos[p.i * 3 + 1] += p.vy * dt; pos[p.i * 3 + 2] += p.vz * dt; if (p.t <= 0) pos[p.i * 3 + 1] = -99; } if (vif) { ge.attributes.position.needsUpdate = true; ge.attributes.color.needsUpdate = true; } return vif; }
    };
  }

  /* ---------- la fête : confettis, fanfare, bannière, la Main qui salue ---------- */
  function fete3d() {
    const N = 420, ge = new T.PlaneGeometry(.026, .016), mat = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), c = new T.InstancedMesh(ge, mat, N), L = [], X = new T.Matrix4(), Q = new T.Quaternion(), Eu = new T.Euler(), P = new T.Vector3(), un1 = new T.Vector3(1, 1, 1);
    const teintes = [0xf2c14e, 0xe8455a, 0x4fc3d9, 0x8fd16a, 0xb98cf0, 0xfff0d0, 0xf08a2e];
    for (let i = 0; i < N; i++) { c.setColorAt(i, E.c.setHex(teintes[i % teintes.length])); L.push({}); }
    c.frustumCulled = false; c.visible = false; E.J.objet.add(c);
    const main = salut(); main.scale.setScalar(1.5); main.visible = false; E.J.objet.add(main);
    const f = { t: 0, qui: 0,
      lancer(qui) { f.t = 7; f.qui = qui; c.visible = true; main.visible = true; for (const p of L) Object.assign(p, { x: hasard(-1.5, 1.5), y: hasard(.15, 1.5), z: hasard(-.8, .8), vy: hasard(-.05, .45), a: hasard(0, 6.3), va: hasard(2, 9), d: hasard(0, 1.4) }); son.bravo(); for (const bo of E.t.bouches) bo.mache = 2.4; },
      finir() { f.t = 0; c.visible = false; main.visible = false; },
      pas(dt) {
        if (f.t <= 0) return false; f.t -= dt; if (f.t <= 0) { f.finir(); return true; }
        const age = 7 - f.t;
        for (let i = 0; i < N; i++) { const p = L[i]; if (p.d > 0) { p.d -= dt; X.makeScale(0, 0, 0); } else { p.vy -= .55 * dt; if (p.vy < -.24) p.vy = -.24; p.a += p.va * dt; p.x += Math.sin(p.a * .7) * dt * .09; p.y = Math.max(.004, p.y + p.vy * dt); P.set(p.x, p.y, p.z); Q.setFromEuler(Eu.set(p.y > .005 ? p.a : Math.PI / 2, p.a * .6, p.y > .005 ? p.a * .35 : 0)); X.compose(P, Q, un1); } c.setMatrixAt(i, X); }
        c.instanceMatrix.needsUpdate = true;
        /* des bouquets d'étincelles */
        if (f.t > 2 && Math.random() < dt * 3.2) { const x = hasard(-1.2, 1.2), z = hasard(-.5, .4), y = hasard(.25, .65), t = un([[1, .82, .35], [1, .45, .55], [.5, .85, 1], [.7, 1, .55]]); E.poussiere.jeter(x, y, z, 34, t, { v: .75, haut: .7, g: .9, t: 1.1 }); }
        const s = borne(age / .6, 0, 1), fin = borne(f.t / .6, 0, 1); main.position.set(f.qui ? .95 : -.95, -.45 + .6 * s * fin, -.1); main.rotation.set(-.3, 0, Math.sin(age * 7) * .38);
        return true;
      } };
    return f;
  }
  function feter(qui, titre, sous) {
    E.fete.lancer(qui); E.ban.innerHTML = `<b>${titre}</b><span>${sous}</span>`; E.ban.hidden = false; clearTimeout(E.banT); const b = E.ban; E.banT = setTimeout(() => { b.hidden = true; }, 6500);
  }

  /* ---------- la queue, et la Main ---------- */
  function salut() {
    const m = new T.Group(), blanc = new T.MeshStandardMaterial({ color: 0xf8f4ec, roughness: .6 }), velours = new T.MeshStandardMaterial({ color: 0x6a1a34, roughness: .85 }), or = new T.MeshStandardMaterial({ color: 0xd6a650, metalness: 1, roughness: .3 });
    const piece = (g, mat, x, y, z, rz = 0) => { const o = new T.Mesh(g, mat); o.position.set(x, y, z); o.rotation.z = rz; m.add(o); return o; };
    piece(new T.SphereGeometry(.07, 20, 14), blanc, 0, .14, 0).scale.set(1, 1.05, .5);
    [[-.052, .225, .17, .07], [-.018, .245, .05, .085], [.018, .245, -.05, .082], [.052, .222, -.18, .062]].forEach(([x, y, a, l]) => piece(new T.CapsuleGeometry(.0175, l, 5, 10), blanc, x, y, 0, a));
    piece(new T.CapsuleGeometry(.02, .055, 5, 10), blanc, -.09, .14, .005, .95);
    for (const x of [-.025, 0, .025]) piece(new T.CapsuleGeometry(.0028, .05, 3, 5), or, x, .14, .036, x * -2);
    piece(new T.CylinderGeometry(.046, .062, .09, 20), velours, 0, .035, 0); piece(new T.TorusGeometry(.049, .014, 8, 24), blanc, 0, .083, 0).rotation.x = Math.PI / 2; piece(new T.TorusGeometry(.063, .007, 8, 24), or, 0, -.008, 0).rotation.x = Math.PI / 2; piece(new T.SphereGeometry(.012, 10, 8), or, 0, .04, .058);
    return m;
  }
  function gant() {
    const main = new T.Group(), blanc = new T.MeshStandardMaterial({ color: 0xf6f2ea, roughness: .75 }), dentelle = new T.MeshStandardMaterial({ color: 0x5a1830, roughness: .9 }), or = new T.MeshStandardMaterial({ color: 0xd6a650, metalness: 1, roughness: .3 });
    const boule = (x, y, z, a, b, c, m = blanc) => { const o = new T.Mesh(new T.SphereGeometry(1, 14, 10), m); o.position.set(x, y, z); o.scale.set(a, b, c); main.add(o); return o; };
    boule(.012, .035, 0, .055, .04, .07); for (let i = 0; i < 4; i++) { const d = boule(-.024, .006 - i * .002, -.042 + i * .028, .038, .014, .014); d.rotation.z = .5; } boule(.02, .01, -.06, .018, .016, .04);
    const piece = (g, m, x, y, z, rx) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; main.add(o); };
    piece(new T.CylinderGeometry(.04, .052, .05, 16), dentelle, .032, .07, .07, .9); piece(new T.TorusGeometry(.048, .014, 8, 16), blanc, .038, .086, .09, -.65); boule(.062, .086, .07, .01, .01, .01, or);
    return main;
  }
  function queue3d() {
    const gr = new T.Group(), bois = new T.MeshStandardMaterial({ color: 0xc89858, roughness: .3 }), noir = new T.MeshStandardMaterial({ color: 0x3a160c, roughness: .25 }), laiton = new T.MeshStandardMaterial({ color: 0xd6a650, metalness: 1, roughness: .3 }), craie = new T.MeshStandardMaterial({ color: 0x2f70c0, roughness: 1 });
    const bout = (r1, r2, l, z, m) => { const g = new T.CylinderGeometry(r1, r2, l, 12); g.rotateX(-Math.PI / 2); const a = new T.Mesh(g, m); a.position.z = z + l / 2; gr.add(a); };
    bout(.009, .009, .012, 0, craie); bout(.0095, .01, .025, .012, laiton); bout(.01, .015, .66, .037, bois); bout(.015, .016, .02, .697, laiton); bout(.016, .02, .35, .717, noir); bout(.02, .02, .02, 1.067, laiton);
    const main = gant();
    main.position.z = .82; main.visible = false; gr.add(main);
    main.scale.setScalar(1.35); gr.userData.main = main; return gr;
  }
  function placerQueue(b, ax, az, recul) {
    const q = E.queue; q.visible = true; q.position.set(b.x - ax * (b.r + .012 + recul), b.r + .004, b.z - az * (b.r + .012 + recul)); q.rotation.set(0, Math.atan2(-ax, -az), 0); q.rotateX(-.09);
  }
  /* le trait de visée, la boule fantôme, les deux départs */
  function traits() {
    const blanc = new T.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: .85, depthWrite: false, toneMapped: false }), dore = blanc.clone(); dore.color.set(0xffc04a);
    const barre = (m) => { const g = new T.BoxGeometry(1, .001, 1); g.translate(0, 0, .5); const a = new T.Mesh(g, m); E.t.faceA.add(a); return a; };
    const points = new T.InstancedMesh(new T.SphereGeometry(.007, 8, 6), blanc, 40); points.frustumCulled = false; E.t.faceA.add(points);
    const an = new T.RingGeometry(BI.P.R * .82, BI.P.R * 1.04, 32); an.rotateX(-Math.PI / 2); const fantome = new T.Mesh(an, blanc); E.t.faceA.add(fantome);
    return { points, fantome, cible: barre(dore), retour: barre(blanc), X: new T.Matrix4() };
  }
  function tracer() {
    const R = E.trait, M = E.M, voir = E.face === 0 && !E.bascule && !E.fini && (E.etat === 'vise' || E.etat === 'tire');
    for (const k of ['points', 'fantome', 'cible', 'retour']) R[k].visible = voir;
    if (!voir) return;
    const b = E.tireur, v = BI.viser(M, b, E.ax, E.az); let n = 0;
    for (let d = b.r + .035; d < v.t - .02 && n < 40; d += .05) { R.X.makeTranslation(b.x + E.ax * d, b.r, b.z + E.az * d); R.points.setMatrixAt(n++, R.X); }
    R.points.count = n; R.points.instanceMatrix.needsUpdate = true;
    R.fantome.position.set(v.x, b.r, v.z);
    const poser = (a, x, z, dx, dz, l) => { a.position.set(x, b.r, z); a.rotation.y = Math.atan2(dx, dz); a.scale.set(.007, 1, l); };
    R.cible.visible = R.retour.visible = !!v.boule;
    if (v.boule) { const o = v.boule; let nx = o.x - v.x, nz = o.z - v.z; const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d; const c = E.ax * nx + E.az * nz; poser(R.cible, o.x, o.z, nx, nz, .08 + c * .3); let tx = E.ax - nx * c, tz = E.az - nz * c; const t = Math.hypot(tx, tz); poser(R.retour, v.x, v.z, tx, tz, t * .22); R.retour.visible = t > .08; }
    if (v.mur) { const s = v.mur, c = E.ax * s.nx + E.az * s.nz; R.retour.visible = true; poser(R.retour, v.x, v.z, E.ax - 2 * c * s.nx, E.az - 2 * c * s.nz, .16); }
  }

  /* ---------- le coup ---------- */
  const groupe = (b) => (b.id >= 1 && b.id <= 7 ? 'pleines' : b.id >= 9 ? 'rayées' : b.id === 8 ? 'noire' : 'blanche');
  const restent = (g) => E.M.boules.filter((b) => b.on && groupe(b) === g).length;
  function tirer(force, ex, ey) {
    const b = E.tireur, V = .25 + Math.pow(force, 1.35) * 4.95;
    BI.frapper(E.M, b, E.ax, E.az, V, ex, ey); son.queue(V);
    E.coup = { empoche: [], touche: false, faute: false, noire: false }; E.etat = 'roule'; E.frappe = .16;
  }
  function apres() {
    const c = E.coup, M = E.M, w = blanche();
    BI.vieillir(M);
    for (const b of M.boules) if (b.saute) { b.saute = false; const [x, z] = place(M, b.x, b.z, b); Object.assign(b, { on: true, x, z, y: 0 }); }
    if (E.special) { if (E.mode !== 'libre') E.prises[E.tour][E.special] = 1; E.special = null; }
    for (const b of M.boules) { const t = b.id ? 'pleine' : 'blanche'; if (b.type !== t) BI.changer(b, t); }
    if (!w.on) { const [x, z] = place(M, -.7, 0, w); Object.assign(w, { on: true, x, z, y: 0 }); }
    let reste = false;
    if (E.mode === 'duel' || E.mode === 'seul') {
      const qui = E.tour, moi = E.groupes[qui];
      if (c.noire) {
        const gagne = moi && !restent(moi) && !c.faute;
        E.fini = true; const g = gagne ? qui : 1 - qui; E.vainqueur = g; feter(g, g ? 'La Main gagne !' : 'Gagné !', gagne ? (qui ? 'Elle salue, très digne.' : 'La noire est à toi.') : (qui ? 'La Main a avalé la noire trop tôt.' : 'La noire, trop tôt… la Main n’en revient pas.'));
      } else {
        if (!moi && c.empoche.length && !c.faute) { E.groupes[qui] = groupe(c.empoche[0]); E.groupes[1 - qui] = E.groupes[qui] === 'pleines' ? 'rayées' : 'pleines'; dire((qui ? 'La Main prend les ' : 'Tu as les ') + E.groupes[qui] + '.'); }
        reste = !c.faute && c.empoche.some((b) => !E.groupes[qui] || groupe(b) === E.groupes[qui]);
        if (c.faute) dire(qui ? 'La Main a raté : la poche recrache sa blanche.' : 'La poche recrache la blanche. À la Main.');
        else if (!c.touche) dire(qui ? 'La Main n’a rien touché. Elle fait comme si de rien n’était.' : 'Rien touché.');
        else if (qui && !reste && Math.random() < .5) dire(un(['La Main hausse les doigts.', 'La Main : « C’était prévu. »', 'La Main tapote la bande, vexée.']));
        if (E.mode === 'duel' && !reste) E.tour = 1 - qui;
      }
    }
    if (!E.fini && !M.boules.some((b) => b.on && b.id)) { E.fini = true; feter(0, 'Table vide !', 'Le tapis bâille de contentement.'); }
    E.etat = E.tour === 1 && E.mode === 'duel' && !E.fini ? 'autre' : 'vise';
    E.tireur = blanche(); if (E.etat === 'autre') E.ia = { t: 0 }; else viserAuMieux();
    hud(); E.J.garder();
  }
  /* la visée de départ : vers la boule la plus proche */
  function viserAuMieux() {
    const b = E.tireur; let best = null, d = 99;
    for (const o of E.M.boules) { if (o === b || !o.on) continue; const q = Math.hypot(o.x - b.x, o.z - b.z); if (q < d) { d = q; best = o; } }
    if (best) { E.ax = (best.x - b.x) / d; E.az = (best.z - b.z) / d; }
  }
  /* la Main choisit : la boule fantôme la plus facile, puis elle tremble un peu */
  function choisir() {
    const M = E.M, w = blanche(), g = E.groupes[E.tour];
    let L = M.boules.filter((b) => b.on && b.id && (g ? groupe(b) === g : b.id !== 8)); if (g && !L.length) L = M.boules.filter((b) => b.on && b.id === 8); if (!L.length) L = M.boules.filter((b) => b.on && b.id);
    const libre = (ax, az, bx, bz, ra, sauf) => M.boules.every((o) => { if (!o.on || sauf.includes(o)) return true; const ex = bx - ax, ez = bz - az, t = borne(((o.x - ax) * ex + (o.z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); return Math.hypot(o.x - ax - ex * t, o.z - az - ez * t) > o.r + ra; });
    let best = null;
    for (const o of L) for (const p of M.trous) {
      const px = p.x * .975, pz = p.z * .965; let dx = px - o.x, dz = pz - o.z; const d2 = Math.hypot(dx, dz); dx /= d2; dz /= d2;
      const gx = o.x - dx * (o.r + w.r), gz = o.z - dz * (o.r + w.r); let ax = gx - w.x, az = gz - w.z; const d1 = Math.hypot(ax, az) || 1e-6; ax /= d1; az /= d1;
      const c = ax * dx + az * dz; if (c < .25 || !libre(w.x, w.z, gx, gz, w.r, [w, o]) || !libre(o.x, o.z, px, pz, o.r, [w, o])) continue;
      const s = c * c / (.4 + d1 + d2); if (!best || s > best.s) best = { s, ax, az, v: borne(.75 + (d1 + d2 / c) * .75, .8, 3.6) };
    }
    if (!best) { const o = un(L); const d = Math.hypot(o.x - w.x, o.z - w.z) || 1; best = { ax: (o.x - w.x) / d, az: (o.z - w.z) / d, v: hasard(1.4, 3.4) }; }
    const rate = Math.random() < .16, e = rate ? hasard(-.12, .12) : hasard(-.017, .017), c = Math.cos(e), s = Math.sin(e);
    if (E.M.boules.filter((b) => b.on).length === 16) best = { ax: 1, az: 0, v: 4.6 };
    else if (rate) dire(un(['La Main éternue.', 'La Main regarde ailleurs en tirant.', 'La Main tente « le coup du colibri ».']));
    else if (Math.random() < .25) dire(un(['La Main frotte sa craie, très sûre d’elle.', 'La Main mesure l’angle avec son petit doigt.']));
    return { ax: best.ax * c - best.az * s, az: best.ax * s + best.az * c, v: best.v * (rate ? hasard(.7, 1.3) : 1), ex: rate ? hasard(-.6, .6) : 0, ey: hasard(-.3, .3) };
  }
  function penser(dt) {
    const ia = E.ia; ia.t += dt; if (ia.t < .5) return;
    const w = blanche(); if (!ia.coup) { ia.coup = choisir(); ia.a0 = Math.atan2(-E.az, -E.ax) + Math.PI; }
    const c = ia.coup, k = borne((ia.t - .5) / .9, 0, 1), a1 = Math.atan2(c.az, c.ax); let da = a1 - ia.a0; da = Math.atan2(Math.sin(da), Math.cos(da)); const a = ia.a0 + da * k * k * (3 - 2 * k);
    const recul = ia.t < 1.5 ? .04 + Math.abs(Math.sin(ia.t * 7)) * .05 : ia.t < 2.1 ? .04 + (ia.t - 1.5) * .35 : Math.max(-.01, .25 - (ia.t - 2.1) * 2.6);
    E.ax = Math.cos(a); E.az = Math.sin(a); placerQueue(w, E.ax, E.az, recul); E.queue.userData.main.visible = true;
    if (ia.t > 2.2) { E.ax = c.ax; E.az = c.az; E.tireur = w; const V = c.v; BI.frapper(E.M, w, c.ax, c.az, V, c.ex, c.ey); son.queue(V); E.coup = { empoche: [], touche: false, faute: false, noire: false }; E.etat = 'roule'; E.frappe = .16; E.queue.userData.main.visible = false; }
  }

  /* ---------- ce que la physique raconte ---------- */
  function evenements(M, face) {
    const P = E.poussiere, bas = face === E.t.faceB;
    for (const e of M.ev) {
      const b = e.b;
      if (e.k === 'choc') { (bas ? son.verre : son.choc)(e.f); if (E.coup && (e.a === E.tireur || e.b === E.tireur)) E.coup.touche = true; if (e.f > 1.4) P.jeter((e.a.x + e.b.x) / 2, e.a.y + e.a.r, (e.a.z + e.b.z) / 2, 6, [1, .85, .5], { v: .5, t: .35 }); if (bas) jeuChoc(e); }
      else if (e.k === 'bande') son.bande(e.f);
      else if (e.k === 'sol') son.bande(e.f);
      else if (e.k === 'saut') JX.son.note({ f: 400, f2: 1100, d: .18, v: .12 });
      else if (e.k === 'boum') { b.on = false; son.boum(); P.jeter(b.x, b.y + b.r, b.z, 70, [1, .6, .15], { v: 1.4, haut: 1.4, t: .7 }); P.jeter(b.x, b.r, b.z, 40, [.35, .3, .4], { v: .5, haut: .5, g: -.25, t: 1.4 }); if (b.id === 0) dire('BOUM. La blanche reviendra quand elle se sera recoiffée.'); }
      else if (e.k === 'givre') { son.tinte(1600); P.jeter(b.x, b.r, b.z, 40, [.75, .9, 1], { v: .6, haut: .7, t: .9 }); }
      else if (e.k === 'colle') { JX.son.note({ f: 300, f2: 90, d: .25, v: .2, forme: 'triangle' }); P.jeter(b ? b.x : e.a.x, e.a.r * 2, e.a.z, 14, [.45, .9, .3], { v: .3, t: .6 }); dire('La Gluante a trouvé l’âme sœur.'); }
      else if (e.k === 'fuite') { JX.son.note({ f: 900, f2: 1800, d: .14, v: .12 }); P.jeter(b.x, b.r * 2.4, b.z, 5, [.6, .8, 1], { v: .2, haut: .5, t: .5 }); }
      else if (e.k === 'trou') (bas ? trouBille : empocher)(b, e.t);
      else if (bas) paysEvenement(e);
    }
    M.ev.length = 0;
  }
  function empocher(b, t) {
    const bo = E.t.bouches[t.n], c = E.coup || { empoche: [] };
    bo.mache = 1.1; son.mache();
    const degout = b.id === 0 || b.type === 'bombe' || b.type === 'neige' || b.type === 'panique';
    E.vols.push({ b, t: 0, d: degout ? 1.5 : .35, x0: b.x, z0: b.z, x1: t.x, z1: t.z, degout, x: b.x, y: b.r, z: b.z });
    if (b.id === 0) { c.faute = true; } else if (b.id === 8) c.noire = true; else c.empoche.push(b);
    if (b.type !== 'blanche' && b.id === 0) dire({ neige: 'La poche a les dents gelées. Elle recrache.', bombe: 'La poche refuse de mâcher ça.', panique: 'La Panique hurle : la poche la rend.' }[b.type] || 'Beurk, dit la poche.');
  }
  function vols(dt) {
    for (const v of E.vols) {
      v.t += dt; const b = v.b, a = borne(v.t / .25, 0, 1);
      if (v.t < .35 || !v.degout) { v.x = v.x0 + (v.x1 - v.x0) * a; v.z = v.z0 + (v.z1 - v.z0) * a; v.y = b.r - Math.max(0, v.t - .08) * .5; }
      else if (v.t < .7) { v.y = -.2; }
      else {
        if (!v.cible) { const [x, z] = place(E.M, -.7, 0, b); v.cible = [x, z]; son.crache(); E.poussiere.jeter(v.x1, .05, v.z1, 12, [.9, .8, .9], { v: .4, t: .4 }); }
        const k = borne((v.t - .7) / .8, 0, 1); v.x = v.x1 + (v.cible[0] - v.x1) * k; v.z = v.z1 + (v.cible[1] - v.z1) * k; v.y = b.r + Math.sin(k * Math.PI) * .38;
      }
    }
    const fin = E.vols.filter((v) => v.t >= v.d);
    for (const v of fin) if (v.cible) Object.assign(v.b, { on: true, x: v.cible[0], z: v.cible[1], y: 0, vx: 0, vz: 0 });
    E.vols = E.vols.filter((v) => v.t < v.d);
    return E.vols.length > 0 || fin.length > 0;
  }

  /* ---------- le pays des billes ---------- */
  const NOMS = { triangle: 'Le triangle', poursuite: 'La poursuite', parcours: 'Le parcours' };
  function partie(jeu) {
    const M = BI.pays(), B = { jeu, M, tour: 0, coups: [0, 0], pts: [0, 0], etape: [0, 0], fini: false, depart: [[-1.23, -.02], [-1.23, .13]] };
    if (jeu === 'poursuite') B.depart = [[-1.23, -.02], [1.18, .21]];
    const calot = (i) => BI.bille(100 + i, ...B.depart[i], { r: .049, m: 1.3 });
    M.boules.push(calot(0), calot(1), BI.caillou());
    if (jeu === 'triangle') { let n = 0; for (const [x, z] of [[-.57, -.07], [-.61, .04], [-.53, .04], [-.68, .15], [-.6, .15], [-.52, .15], [-.44, .15]]) M.boules.push(BI.bille(n++, x, z, { mu: 2.6 })); }
    if (jeu === 'poursuite') { let n = 0; for (const [x, z] of [[-.4, .02], [.24, -.02], [.1, .45]]) M.boules.push(BI.bille(n++, x, z)); }
    return B;
  }
  const calot = (i) => E.B.M.boules.find((b) => b.id === 100 + i);
  const gagner = (qui, titre, sous) => { E.B.fini = true; feter(qui, titre, sous); };
  function jeuChoc(e) {
    const B = E.B; if (B.jeu !== 'poursuite' || B.fini || !B.parti) return;
    if (e.a.id + e.b.id === 201) gagner(B.tour, B.tour ? 'La Main t’a rattrapé !' : 'Touché !', B.tour ? 'Elle fait la roue sur deux doigts.' : 'La poursuite est à toi.');
  }
  const rendre = (b, x, z, d = 1.1) => { b.rendre = d; b.ou = [x, z]; };
  function trouBille(b, t) {
    const B = E.B, i = b.id - 100;
    if (t.voie) {
      b.voie = { nom: t.voie, t: 0, p: new T.Vector3(b.x, b.y, b.z) };
      dire({ tour: 'La tour ! Elle monte, puis dévale.', canal: 'Dans le canal de verre !', tunnel: 'Le souterrain… où va-t-elle ressortir ?' }[t.voie], 2.6); JX.son.note({ f: t.voie === 'tunnel' ? 180 : 420, f2: t.voie === 'tunnel' ? 70 : 900, d: .5, v: .18 });
      if (t.voie === 'tour' && i >= 0 && B.jeu === 'parcours' && B.etape[i] === 3) avancerEtape(i, 3);
      return;
    }
    E.poussiere.jeter(t.x, t.h + .03, t.z, 16, [1, .85, .45], { v: .3, t: .6 }); JX.son.note({ f: 520, f2: 130, d: .35, v: .22 });
    if (b.type === 'caillou') { rendre(b, ...BI.decor.caillou, 1.6); dire('Le caillou est tombé. Il remonte en grommelant.'); return; }
    if (i < 0) { if (B.jeu === 'triangle') sortie(b); else b.perdu = true; return; }
    if (B.jeu === 'parcours' && t.nom === 'arrivee' && B.etape[i] === 4) { B.etape[i] = 5; hud(); gagner(i, i ? 'La Main arrive la première !' : 'Parcours bouclé !', (i ? 'Elle a mis ' : 'En ') + B.coups[i] + ' pichenettes.'); return; }
    rendre(b, ...B.depart[i]); if (t.nom === 'arrivee' && B.jeu === 'parcours') dire('L’arrivée viendra après les fanions.'); else son.gag();
  }
  function avancerEtape(i, k) { E.B.etape[i] = k + 1; if (i === 0) dire('Fanion : ' + BI.decor.drapeaux[k][2] + ' !'); son.tinte(600 + k * 150); const [x, z] = BI.decor.drapeaux[k]; E.poussiere.jeter(x, BI.hauteur(x, z) + .2, z - .1, 26, [1, .8, .3], { v: .4, t: .8 }); hud(); }
  function sortie(b) { if (b.compte) return; b.compte = true; const B = E.B; B.pts[B.tour]++; B.encore = true; son.tinte(700 + B.pts[B.tour] * 90); }
  function paysEvenement(e) {
    const b = e.b, P = E.poussiere;
    if (e.k === 'eclabousse') { son.plouf(e.f); P.jeter(b.x, -.002, b.z, 5 + (e.f * 14 | 0), [.7, .95, 1], { v: .25 + e.f * .2, haut: .3 + e.f * .6, t: .55 }); }
    else if (e.k === 'plouf') { son.plouf(1.4); P.jeter(b.x, 0, b.z, 30, [.6, .9, 1], { v: .35, haut: .9, t: .7 }); const i = b.id - 100; rendre(b, ...(b.rx === undefined ? E.B.depart[Math.max(0, i)] : [b.rx, b.rz]), 1.3); if (i === 0) dire('Plouf. L’eau la rend sur la berge.'); }
    else if (e.k === 'plot') {
      if (e.p.k === 'tortue') { const t = E.pays.tortue; if (!t.eveillee) { t.eveillee = true; t.t = 0; JX.son.note({ f: 130, f2: 70, d: .9, v: .25, forme: 'triangle', retard: .4 }); dire('La petite dune n’en était pas une.', 4); } else { t.t = 3; JX.son.note({ f: 150, f2: 90, d: .3, v: .18, forme: 'triangle' }); } }
      else if (e.p.k === 'palmier') { E.pays.palmiers[e.p.n].secousse = 1; son.bande(e.f); P.jeter(e.p.x, BI.decor.palmiers[e.p.n][2] + BI.hauteur(e.p.x, e.p.z), e.p.z, 10, [1, .8, .35], { v: .2, haut: .1, t: .8 }); }
      else son.bande(e.f);
    }
  }
  function paysPas(dt) {
    const B = E.B, M = B.M; let vif = false;
    BI.pas(M, dt); evenements(M, E.t.faceB);
    for (const b of M.boules) {
      if (b.voie) { vif = true; const u = b.voie, v = BI.voies[u.nom]; u.t += dt / v.duree; const k = Math.min(1, u.t); E.pays.chemins[u.nom].getPointAt(u.nom === 'tour' ? k * k * .35 + k * .65 : k, u.p); if (u.nom !== 'tunnel' && Math.random() < .25) JX.son.note({ f: u.nom === 'canal' ? 1500 - k * 600 : 1400 - k * 800, d: .07, v: .05 });
        if (u.t >= 1) { const [x, z, vx, vz] = v.sortie; Object.assign(b, { on: true, voie: null, x, z, y: BI.hauteur(x, z), vx, vz, dodo: 0 }); E.poussiere.jeter(x, b.y + .04, z, 12, [1, .85, .55], { v: .3, t: .4 }); JX.son.note({ f: 300, f2: 700, d: .12, v: .14 }); } }
      if (b.rendre) { vif = true; b.rendre -= dt; if (b.rendre <= 0) { b.rendre = 0; const [x, z] = b.ou; Object.assign(b, { on: true, x, z, y: BI.hauteur(x, z), dodo: 2, mouille: 0 }); E.poussiere.jeter(x, b.y + .05, z, 10, [1, .9, .7], { v: .2, t: .4 }); } }
      if (!b.on) continue;
      if (b.vx || b.vz) { const dx = b.x - (b.tx === undefined ? b.x : b.tx), dz = b.z - (b.tz === undefined ? b.z : b.tz), d = Math.hypot(dx, dz); if (d > .008) { if (d < .2 && !b.air) E.pays.creuser(b.tx, b.tz, b.x, b.z, b.r); b.tx = b.x; b.tz = b.z; } else if (b.tx === undefined) { b.tx = b.x; b.tz = b.z; } }
      if (B.jeu === 'triangle' && b.id < 90 && !dedans(b.x, b.z)) sortie(b);
      if (B.jeu === 'parcours' && b.id >= 100 && B.etape[b.id - 100] < 4) { const k = B.etape[b.id - 100], [x, z] = BI.decor.drapeaux[k]; if (k !== 3 && Math.hypot(b.x - x, b.z - z) < .15) avancerEtape(b.id - 100, k); }
    }
    E.pays.envoyer();
    return vif || BI.bouge(M);
  }
  const dedans = (x, z) => { const t = E.pays.tri; let s = 0; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; s += (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 ? 1 : -1; } return Math.abs(s) === 3; };
  function paysApres() {
    const B = E.B;
    if (B.jeu === 'triangle') {
      for (const b of B.M.boules) if (b.compte) b.on = false;
      if (!B.fini && !B.M.boules.some((b) => b.id < 90 && !b.compte)) { const g = B.pts[0] >= B.pts[1] ? 0 : 1; gagner(g, g ? 'La Main gagne !' : 'Gagné !', 'Le triangle est vide : ' + B.pts[0] + ' à ' + B.pts[1] + '.'); }
      if (!B.encore) B.tour = 1 - B.tour; B.encore = false;
    } else B.tour = 1 - B.tour;
    if (E.seulBilles) B.tour = 0;
    E.etat = B.fini ? 'vise' : B.tour ? 'autre' : 'vise'; E.ia = { t: 0 }; hud(); E.J.garder();
  }
  /* la Main songe à son coup (elle le joue dans sa tête), puis le rate un peu */
  function butDe(i) {
    const B = E.B;
    if (B.jeu === 'triangle') { const q = un(B.M.boules.filter((q) => q.on && q.id < 90)) || calot(1 - i); return { x: q.x, z: q.z, juger: (e) => (e.k === 'trou' && e.b.id < 90 ? 3 : 0) }; }
    if (B.jeu === 'poursuite') { const q = calot(1 - i), id = 201; return { x: q.x, z: q.z, passer: .095, juger: (e) => (e.k === 'choc' && e.a.id + e.b.id === id ? 20 : 0) }; }
    const k = Math.min(B.etape[i], 4), d = BI.decor.drapeaux, b = calot(i); let [x, z] = d[k], voie, passer = .13;
    if (k === 1 && b.x > BI.decor.arche.x + .06) x = BI.decor.arche.x - .12;
    if (k === 2) { if (b.x < -.02 && Math.abs(b.z - .2) > .06) { x = -.08; z = .2; passer = .08; } else if (b.x > .6) { x = .7; z = .2; } }
    if (k === 3) { x = BI.decor.tour.x - .13; z = BI.decor.tour.z; voie = 'tour'; if (b.x < .55) { x = .75; z = -.18; } }
    return { x, z, voie, passer, nom: k === 4 ? 'arrivee' : '' };
  }
  function paysPenser(dt) {
    const B = E.B, ia = E.ia, b = calot(1); ia.t += dt;
    if (!ia.coup) { if (ia.t < .4 || !b.on) return; ia.coup = BI.songer(B.M, 101, butDe(1), B.jeu === 'parcours' ? 90 : 50); }
    if (ia.t < 1.3) return;
    const c = ia.coup, a = Math.atan2(c.az, c.ax) + hasard(-.1, .1); ia.coup = null;
    pichenette(b, Math.cos(a), Math.sin(a), c.v * hasard(.86, 1.14)); if (Math.random() < .2) dire(un(['La Main fait craquer son index.', 'La Main plisse… ce qui lui sert d’yeux.']));
  }
  function pichenette(b, ax, az, v) { BI.frapper(E.B.M, b, ax, az, v); b.tx = b.x; b.tz = b.z; E.B.coups[E.B.tour]++; E.B.parti = true; JX.son.bruit({ f: 2200, q: 3, d: .04, v: .3 }); E.etat = 'roule'; }
  /* la tortue, les palmes, l'eau */
  function vivants(dt) {
    let vif = false; const t = E.pays.tortue;
    if (t.eveillee && t.t < 5) { vif = true; t.t += dt; const u = t.t, k = borne(u / 1.1, 0, 1), baille = u > 1.6 && u < 3.2 ? Math.sin((u - 1.6) / 1.6 * Math.PI) : 0; t.poser(k * k * (3 - 2 * k), baille); }
    for (const p of E.pays.palmiers) if (p.secousse > 0) { vif = true; p.secousse = Math.max(0, p.secousse - dt); p.tete.rotation.z = Math.sin(p.secousse * 22) * p.secousse * .22; }
    if (E.B.M.boules.some((b) => b.mouille && (b.vx || b.vz))) vif = true;
    if (vif || E.etat === 'roule') E.pays.temps.value += dt;
    return vif;
  }

  /* ---------- le retournement ---------- */
  function basculer() {
    if (E.bascule || E.etat === 'roule' || E.etat === 'autre' && E.face === 0) return;
    E.fete.finir(); E.ban.hidden = true; E.bascule = { t: 0, de: E.face }; E.face = 1 - E.face; E.queue.visible = false; E.t.faceA.visible = E.t.faceB.visible = true; son.levier();
    dire(E.face ? 'Le plateau se retourne… les boules s’accrochent.' : 'Retour au billard. Les billes tiennent bon.'); hud();
  }
  /* ceux du dessous pendent, au bout de leurs petits bras */
  function pendre(face, M, ang, dessous) {
    for (const b of M.boules) {
      const m = maillage(b, face); if (!m.visible) continue;
      const k = dessous ? Math.max(0, -Math.cos(ang)) : 0;
      if (!k) continue;
      const g = E.v.set(0, -1, 0).applyAxisAngle(E.u, -ang); if (face === E.t.faceB) { g.y *= -1; g.z *= -1; }
      m.position.addScaledVector(g, k * (.035 + Math.sin(E.temps * 11 + b.id * 2) * .012));
    }
  }
  function tournerPlateau(dt) {
    const B = E.bascule; B.t += dt; const k = borne(B.t / 2.4, 0, 1), s = k * k * (3 - 2 * k), rebond = k > .85 ? Math.sin((k - .85) / .15 * Math.PI) * -.035 : 0;
    const a = B.de ? Math.PI * (1 - s) : Math.PI * s; E.t.pivot.rotation.x = a + rebond; E.t.levier.rotation.x = .55 - 1.1 * (E.face ? Math.min(1, B.t * 4) : 1 - Math.min(1, B.t * 4));
    if (k >= 1) { E.bascule = null; E.t.pivot.rotation.x = E.face ? Math.PI : 0; E.t.faceA.visible = !E.face; E.t.faceB.visible = !!E.face; E.etat = (E.face ? E.B.tour : E.mode === 'duel' && E.tour === 1 && !E.fini) ? 'autre' : 'vise'; E.ia = { t: 0 }; JX.son.bruit({ f: 160, d: .25, v: .5, type: 'lowpass' }); if (E.face && !E.B.parti) dire('Le pays des billes. Tire ta bille en arrière, puis lâche.', 4); else if (!E.face) { E.tireur = blanche(); viserAuMieux(); } hud(); E.J.garder(); }
  }

  function remettre() { E.pays.lisser(); E.pays.envoyer(); E.pays.tortue.eveillee = false; E.pays.tortue.t = 9; E.pays.tortue.poser(0); E.fete.finir(); E.ban.hidden = true; }

  /* ---------- les boutons : chaque boule, photographiée ---------- */
  function vignettes() {
    return SPECIALES.map((s) => { const m = BI.mailleBoule(s, 3); m.rotation.set(.12, -.25, 0); const img = E.J.vignette(m, { taille: 112, rayon: s === 'neige' ? 1.12 : s === 'savon' || s === 'gluante' ? 1.3 : s === 'dormeuse' || s === 'bombe' || s === 'panique' ? 1.48 : 1.3, cible: [0, s === 'dormeuse' || s === 'bombe' ? .32 : .08, 0] }); return img; });
  }

  /* ---------- l'habillage ---------- */
  function habiller() {
    const h = E.hud = document.createElement('div'); h.className = 'bi-hud';
    const images = vignettes();
    h.innerHTML = '<div class="bi-modes"><button data-m="duel">Contre la Main</button><button data-m="seul">Seul</button><button data-m="libre">Tape ce que tu veux</button><button data-a="neuf" aria-label="Recommencer">' + NEUF + '</button></div><div class="bi-jeux"><button data-j="triangle">Le triangle</button><button data-j="poursuite">La poursuite</button><button data-j="parcours">Le parcours</button><button data-a="neuf" aria-label="Recommencer">' + NEUF + '</button></div><div class="bi-face"><button data-a="tourner">' + TOURNE + '<span></span></button></div><div class="bi-plateau">' + SPECIALES.map((s, i) => `<button data-s="${s}" aria-label="${BI.CARACTERES[s].nom}"><img src="${images[i]}" alt="" draggable="false"></button>`).join('') + '</div><div class="bi-effet" aria-label="Effet"><i></i></div><div class="bi-dit parti"></div><div class="bi-score"></div><div class="bi-fete" hidden></div>';
    E.J.hote.appendChild(h); E.dit = h.querySelector('.bi-dit'); E.ban = h.querySelector('.bi-fete');
    /* toucher long : le nom de la boule, sans la prendre */
    let long = null, retenu = false;
    h.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('[data-s]'); retenu = false; if (!b) return; clearTimeout(long); long = setTimeout(() => { retenu = true; const c = BI.CARACTERES[b.dataset.s]; dire(c.nom + ' — ' + c.dit, 3.5); }, 420); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) h.addEventListener(t, () => clearTimeout(long), true);
    h.addEventListener('contextmenu', (ev) => ev.preventDefault());
    h.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return; if (retenu) { retenu = false; return; } JX.son.eveiller(); const d = b.dataset;
      if (d.a === 'tourner') basculer();
      else if (E.bascule) return;
      else if (d.m) { E.mode = d.m; E.fete.finir(); E.ban.hidden = true; neuf(); }
      else if (d.j) { E.B = partie(d.j); E.etat = 'vise'; viderMailles('B'); remettre(); dire({ triangle: 'Sors les billes du triangle.', poursuite: 'Touche la bille de la Main avant qu’elle te touche.', parcours: 'Les fanions dans l’ordre, puis le trou d’arrivée.' }[d.j], 4); }
      else if (d.a === 'neuf') { if (E.face) { E.B = partie(E.B.jeu); E.etat = 'vise'; viderMailles('B'); remettre(); } else { E.fete.finir(); E.ban.hidden = true; neuf(); } }
      else if (d.s && E.etat === 'vise' && !E.face) {
        E.special = E.special === d.s ? null : d.s; const w = E.tireur; BI.changer(w, E.special || (w.id ? 'pleine' : 'blanche'));
        if (E.special) { const c = BI.CARACTERES[d.s]; dire(c.nom + ' — ' + c.dit, 3.5); son.tinte(500); E.poussiere.jeter(w.x, w.r * 2, w.z, 16, [1, .85, .5], { v: .35, t: .5 }); }
      }
      hud(); E.J.demander();
    });
    const eff = h.querySelector('.bi-effet'), pt = eff.firstChild;
    const regler = (ev) => { const b = eff.getBoundingClientRect(); let x = (ev.clientX - b.left) / b.width * 2 - 1, y = (ev.clientY - b.top) / b.height * 2 - 1; const d = Math.hypot(x, y); if (d > .75) { x *= .75 / d; y *= .75 / d; } if (d < .18) x = y = 0; E.effet = [x / .75, -y / .75]; pt.style.left = 38 + x * 38 + '%'; pt.style.top = 38 + y * 38 + '%'; };
    eff.addEventListener('pointerdown', (ev) => { eff.setPointerCapture(ev.pointerId); regler(ev); }); eff.addEventListener('pointermove', (ev) => { if (ev.buttons) regler(ev); });
  }
  function hud() {
    const h = E.hud, bas = E.face === 1, q = (s) => h.querySelector(s);
    q('.bi-modes').hidden = bas; q('.bi-jeux').hidden = !bas; q('.bi-plateau').hidden = bas; q('.bi-effet').hidden = bas;
    q('.bi-face span').textContent = bas ? 'Billard' : 'Billes';
    h.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === E.mode));
    h.querySelectorAll('[data-j]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.j === E.B.jeu));
    h.querySelectorAll('[data-s]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.s === E.special); b.disabled = E.mode !== 'libre' && !!E.prises[E.tour][b.dataset.s]; if (b.disabled) b.setAttribute('aria-pressed', 'false'); });
    let s = '';
    if (bas) { const B = E.B; s = NOMS[B.jeu] + '\n' + (B.jeu === 'triangle' ? `Toi ${B.pts[0]} · la Main ${B.pts[1]}` : B.jeu === 'parcours' ? `Toi ${Math.min(B.etape[0], 5)}/5 · la Main ${Math.min(B.etape[1], 5)}/5` : `Pichenettes : ${B.coups[0]}`) + (B.fini ? '' : '\n' + (B.tour ? 'À la Main' : 'À toi')); }
    else if (E.mode === 'libre') s = 'Touche une boule\npour la prendre';
    else { const g = E.groupes[0]; s = (E.mode === 'duel' ? (E.tour ? 'À la Main' : 'À toi') + '\n' : '') + (g ? `Tes ${g} : ${restent(g)}` + (E.mode === 'duel' ? `\nLa Main : ${restent(E.groupes[1])}` : '') : 'Table ouverte'); }
    q('.bi-score').textContent = s;
  }
  function viderMailles(face) { for (const [k, m] of E.mailles) if (!face || k[0] === face) { m.parent.remove(m); E.mailles.delete(k); } }
  function neuf() { E.M = mise(); Object.assign(E, { tour: 0, groupes: [null, null], prises: [{}, {}], special: null, fini: false, etat: 'vise', vols: [], coup: null }); viderMailles('A'); E.tireur = blanche(); E.ax = 1; E.az = 0; dire(E.mode === 'libre' ? 'Tape ce que tu veux. La table ne dira rien.' : 'Vise en glissant sur le tapis, puis tire la queue vers toi.', 4); hud(); }

  /* ---------- le doigt ---------- */
  function bas(p) {
    const R = p.rayon, l = E.v.set(1.72, -.08 + Math.cos(E.t.levier.rotation.x) * .36, .62 + Math.sin(E.t.levier.rotation.x) * .36);
    if (R.distanceToPoint(l) < .13) return basculer();
    if (E.etat !== 'vise' || E.bascule) return;
    if (E.face) {
      const b = calot(0), q = p.plan(b.y + b.r); if (!q || !b.on || E.B.fini) return;
      E.doigt = { q, x0: p.x, y0: p.y, b }; E.fleche.visible = false; return;
    }
    const q = p.plan(BI.P.R); if (!q) return;
    if (E.mode === 'libre') { const o = E.M.boules.find((o) => o.on && Math.hypot(o.x - q.x, o.z - q.z) < o.r * 1.5); if (o && o !== E.tireur) { if (E.special) { BI.changer(E.tireur, E.tireur.id ? 'pleine' : 'blanche'); E.special = null; } E.tireur = o; viserAuMieux(); son.tinte(760); hud(); E.doigt = null; return; } }
    const b = E.tireur, dx = q.x - b.x, dz = q.z - b.z, long = -(dx * E.ax + dz * E.az), travers = Math.abs(dx * E.az - dz * E.ax);
    E.doigt = long > .05 && travers < .2 ? { tire: true, l0: long } : { tire: false };
    if (E.doigt.tire) { E.etat = 'tire'; E.force = 0; } else bouge(p);
  }
  function bouge(p) {
    const d = E.doigt; if (!d) return;
    if (E.face) {
      const q = p.plan(d.b.y + d.b.r); if (!q) return; const dx = d.b.x - q.x, dz = d.b.z - q.z, l = Math.hypot(dx, dz);
      d.tir = l > .06 ? { ax: dx / l, az: dz / l, f: borne((l - .06) / .42, 0, 1) } : null; E.J.demander(); return;
    }
    const q = p.plan(BI.P.R); if (!q) return; const b = E.tireur, dx = q.x - b.x, dz = q.z - b.z;
    if (d.tire) { const f = borne((-(dx * E.ax + dz * E.az) - d.l0) / .5, 0, 1); if (f > .02 && Math.abs(f - E.force) > .12) JX.son.bruit({ f: 600 + f * 900, q: 8, d: .03, v: .08 }); E.force = f; }
    else { const l = Math.hypot(dx, dz); if (l > .06) { E.ax = dx / l; E.az = dz / l; } }
    E.J.demander();
  }
  function haut(p, J, annule) {
    const d = E.doigt; E.doigt = null; if (!d) return;
    if (E.face) { E.fleche.visible = false; if (d.tir && !annule && E.etat === 'vise') { pichenette(d.b, d.tir.ax, d.tir.az, .3 + d.tir.f * 2.5); hud(); } return; }
    if (d.tire) { if (E.force > .04 && !annule) tirer(E.force, E.effet[0], E.effet[1]); else E.etat = 'vise'; E.force = 0; }
  }

  /* ---------- le temps ---------- */
  function pas(dt) {
    let vif = false; E.temps += dt;
    if (E.bascule) { tournerPlateau(dt); vif = true; }
    else if (!E.face) {
      if (E.etat === 'autre') { penser(dt); vif = true; }
      if (E.etat === 'roule') { BI.pas(E.M, dt); evenements(E.M, E.t.faceA); vif = true; const v = vols(dt); if (!v && !BI.bouge(E.M)) apres(); }
      else if (BI.bouge(E.M)) { BI.pas(E.M, dt); evenements(E.M, E.t.faceA); vif = true; }
    } else {
      if (E.etat === 'autre') { paysPenser(dt); vif = true; }
      const m = paysPas(dt); if (vivants(dt)) vif = true; if (m) vif = true; else if (E.etat === 'roule') { paysApres(); vif = true; }
    }
    if (E.frappe > 0) { E.frappe -= dt; vif = true; }
    for (const bo of E.t.bouches) if (bo.mache > 0) { vif = true; bo.mache -= dt; const o = bo.mache > 0 ? Math.abs(Math.sin(bo.mache * 17)) : 0; bo.levres[0].position.y = bo.levres[1].position.y = .012 + o * .035; bo.dents.position.y = o * .028; bo.groupe.scale.setScalar(1 + o * .18); }
    if (E.poussiere.pas(dt)) vif = true;
    if (E.fete.pas(dt)) vif = true;
    return vif;
  }
  function dessiner() {
    const M = E.M;
    suivre(M, E.t.faceA, E.face === 0 || E.bascule ? E.ombresA : null, 1 / 30);
    suivre(E.B.M, E.t.faceB, E.face === 1 || E.bascule ? E.ombresB : null, 1 / 30);
    if (E.bascule) { const a = E.t.pivot.rotation.x; pendre(E.t.faceA, M, a, true); pendre(E.t.faceB, E.B.M, a + Math.PI, true); }
    E.ombresA.maille.visible = !E.bascule; E.ombresB.maille.visible = !E.bascule;
    /* traces au sol */
    let n = 0; for (const z of M.zones) { if (n >= 40) break; E.X.makeScale(z.r, 1, z.r).setPosition(z.x, .0012 + n * 2e-5, z.z); E.zones.setMatrixAt(n, E.X); E.zones.setColorAt(n, E.c.setRGB(...COULS[z.k])); n++; } E.zones.count = n; E.zones.instanceMatrix.needsUpdate = true; if (E.zones.instanceColor) E.zones.instanceColor.needsUpdate = true;
    /* la queue */
    if (!E.face && !E.bascule && (E.etat === 'vise' || E.etat === 'tire') && !E.fini) { placerQueue(E.tireur, E.ax, E.az, .025 + (E.etat === 'tire' ? E.force * .32 : 0)); E.queue.userData.main.visible = false; }
    else if (E.etat === 'roule' && E.frappe > 0 && !E.face) E.queue.translateZ(-.03);
    else if (E.etat !== 'autre' || E.face) E.queue.visible = false;
    tracer();
    /* la flèche de la pichenette */
    const d = E.doigt; E.fleche.visible = !!(E.face && d && d.tir && !E.bascule);
    if (E.fleche.visible) { const b = d.b; E.fleche.position.set(b.x, b.y + b.r * 1.4, b.z); E.fleche.rotation.y = Math.atan2(d.tir.ax, d.tir.az); E.fleche.scale.set(1, 1, .1 + d.tir.f * .45); }
    const k = E.face ? E.B.etape[0] : -1; E.pays.drapeaux.forEach((f, i) => { const moi = E.B.jeu === 'parcours' && i === k; f.parent.visible = E.B.jeu === 'parcours'; f.material.emissive.setHex(moi ? 0x88500a : 0); f.material.color.setHex(i < k ? 0x2a8a4a : moi ? 0xffc040 : 0xb01c28); });
    E.pays.triangle.visible = E.B.jeu === 'triangle';
    for (const f of E.t.franges) f.rotation.x = -E.t.pivot.rotation.x;
  }

  JX.jeu({
    nom: 'billard',
    objet: { dist: 3.02, el: -52, champ: 35.5, cible: [0, -.07, .04] },
    preparer(J) {
      T = r.THREE;
      E = { J, temps: 0, mailles: new Map(), vols: [], face: 0, mode: 'duel', effet: [0, 0], force: 0, frappe: 0, ditT: 0, q: new T.Quaternion(), a: new T.Vector3(), v: new T.Vector3(), u: new T.Vector3(1, 0, 0), X: new T.Matrix4(), c: new T.Color(), ax: 1, az: 0 };
      E.t = BI.table3d(J.objet); E.pays = BI.pays3d(E.t);
      E.ombresA = J.ombres(24, E.t.faceA); E.ombresB = J.ombres(24, E.t.faceB);
      const za = new T.CircleGeometry(1, 20); za.rotateX(-Math.PI / 2); E.zones = new T.InstancedMesh(za, new T.MeshStandardMaterial({ transparent: true, opacity: .55, depthWrite: false, roughness: .4 }), 40); E.zones.setColorAt(0, E.c.setRGB(1, 1, 1)); E.zones.count = 0; E.zones.frustumCulled = false; E.t.faceA.add(E.zones);
      E.queue = queue3d(); J.objet.add(E.queue);
      E.trait = traits();
      const f = new T.Shape(); f.moveTo(-.008, .05); f.lineTo(.008, .05); f.lineTo(.008, .8); f.lineTo(.028, .8); f.lineTo(0, 1); f.lineTo(-.028, .8); f.lineTo(-.008, .8); const fg = new T.ShapeGeometry(f); fg.rotateX(Math.PI / 2); E.fleche = new T.Mesh(fg, new T.MeshBasicMaterial({ color: 0xfff0c0, side: T.DoubleSide, transparent: true, opacity: .9, depthTest: false, toneMapped: false })); E.fleche.renderOrder = 3; E.fleche.visible = false; E.t.faceB.add(E.fleche);
      E.poussiere = poussiere();
      E.fete = fete3d();
      habiller();
      const s = J.lire();
      E.M = mise(); E.B = partie((s && s.billes && s.billes.jeu) || 'triangle');
      Object.assign(E, { tour: 0, groupes: [null, null], prises: [{}, {}], special: null, fini: false, etat: 'vise', coup: null, doigt: null });
      if (s && s.v === 1) {
        E.mode = s.mode; E.groupes = s.groupes; E.prises = s.prises; E.tour = s.tour; E.fini = s.fini;
        for (const [id, x, z, on] of s.boules) { const b = E.M.boules.find((b) => b.id === id); if (b) Object.assign(b, { x, z, on: !!on }); }
        for (const [id, x, z, on, compte] of s.billes.b) { const b = E.B.M.boules.find((b) => b.id === id); if (b) Object.assign(b, { x, z, y: BI.hauteur(x, z), on: !!on || b.id >= 90, compte: !!compte }); }
        if (s.billes.tortue) { E.pays.tortue.eveillee = true; E.pays.tortue.t = 9; E.pays.tortue.poser(1); }
        Object.assign(E.B, { tour: s.billes.tour, pts: s.billes.pts, coups: s.billes.coups, etape: s.billes.etape, fini: s.billes.fini });
        if (s.face) { E.face = 1; E.t.pivot.rotation.x = Math.PI; E.t.levier.rotation.x = -.55; }
        if (E.tour === 1 && E.mode === 'duel' && !E.fini) { E.etat = 'autre'; E.ia = { t: 0 }; }
        if (E.face && E.B.tour) { E.etat = 'autre'; E.ia = { t: 0 }; }
      }
      E.t.faceA.visible = !E.face; E.t.faceB.visible = !!E.face;
      E.tireur = blanche(); viserAuMieux(); hud();
      if (!s) dire('Vise en glissant sur le tapis, puis tire la queue vers toi.', 5);
    },
    reveiller() { E.hud.hidden = false; },
    endormir() { E.doigt = null; },
    fermer() { clearTimeout(E.ditT); clearTimeout(E.banT); E.hud.remove(); E = null; },
    etat() {
      const l = (x) => Math.round(x * 1e4) / 1e4;
      return { v: 1, face: E.face, mode: E.mode, tour: E.tour, groupes: E.groupes, prises: E.prises, fini: E.fini, boules: E.M.boules.map((b) => [b.id, l(b.x), l(b.z), b.on || !b.id ? 1 : 0]),
        billes: { tortue: E.pays.tortue.eveillee, jeu: E.B.jeu, tour: E.B.tour, pts: E.B.pts, coups: E.B.coups, etape: E.B.etape, fini: E.B.fini, b: E.B.M.boules.map((b) => [b.id, l(b.x), l(b.z), b.on ? 1 : 0, b.compte ? 1 : 0]) } };
    },
    pas, dessiner, bas, bouge, haut
  });
  /* pour les essais */
  /* un coup du robot, pour celui dont c'est le tour */
  const robot = () => {
    if (E.bascule || E.etat === 'roule') return false;
    if (E.face) { const B = E.B; if (B.fini) return false; const i = B.tour, b = calot(i); if (!b.on) return false; const c = BI.songer(B.M, b.id, butDe(i), 110); pichenette(b, c.ax, c.az, c.v); E.J.demander(); return true; }
    if (E.fini || E.etat === 'autre') return false; const c = choisir(); E.ax = c.ax; E.az = c.az; E.tireur = blanche(); tirer(borne(Math.pow(Math.max(0, c.v - .25) / 4.95, 1 / 1.35), 0, 1), c.ex, c.ey); E.J.demander(); return true;
  };
  BI.essai = () => ({ get E() { return E; }, robot, tirer: (f, ax, az) => { if (ax !== undefined) { E.ax = ax; E.az = az; } tirer(f, 0, 0); E.J.demander(); }, basculer: () => { basculer(); E.J.demander(); }, avancer: (s) => { for (let i = 0; i < s * 30; i++) pas(1 / 30); dessiner(); E.J.rendu.render(E.J.scene, E.J.cam); } });
})(typeof window !== 'undefined' ? window : globalThis);
