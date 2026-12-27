/* La murmuration : voler avec eux, et le passage au-dessus de la rive.
   En vol, la caméra suit un oiseau de la nuée (jamais de coupe : l'oiseau suivi change par fondu), et une escorte de
   beaux étourneaux (mu-etourneau.js, plumage d'automne) vole avec elle. Lacet borné, roulis de 12° au plus. */
(function () {
  'use strict';
  const MU = window.MU, ET = window.MUEtourneau;
  if (!MU || !ET) return;
  const N_ESC = 24, PI = Math.PI, SOLEIL = Math.atan2(0.315, -0.947), H = MU.hasard(2311);
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
  const doux = (k) => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); };
  const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const vers = (dt, tau) => 1 - Math.exp(-dt / tau);
  const entre = (a, b) => a + H() * (b - a);

  /* ────────── l'escorte ────────── */
  let troupe = null;
  const esc = [];
  const planche = MU.image('images/etourneau.webp').then((im) => {
    const T = MU.T, tex = new T.Texture(im);
    tex.flipY = false; tex.anisotropy = 4; tex.needsUpdate = true;
    troupe = ET.creer(T, tex, N_ESC);
    const u = troupe.uniforms;
    u.soleil.value.set(0.315, 0.22, -0.92); u.ciel.value.set(0.5, 0.42, 0.66); u.lumiere.value.set(0.27, 0.22, 0.28);
    u.brume.value.set(0.5, 0.3, 0.3); u.lisere.value = 0.16;
    for (const m of troupe.maillages) { m.visible = false; m.renderOrder = 2; MU.scene.add(m); }
    /* nuanceur et planche prêts avant le premier « Voler avec eux » (envoyée avec les autres textures, avant la première image) */
    MU.attendues.push(tex);
  });
  MU.attendues.push({ pret: planche.catch(() => {}) });
  /* places dans le repère du vol : z devant, x à droite, y en haut (mètres) */
  for (let i = 0; i < N_ESC; i++) {
    const z = i < 8 ? entre(2.3, 3.8) : entre(3, 9), cote = i % 2 ? 1 : -1;
    const x = cote * (i < 8 ? entre(0.8, 1.7) : entre(0.6, 0.42 * z + 1.2));
    const y = i < 8 ? entre(-0.55, 0.25) : entre(-0.3 * z - 0.2, 0.22 * z);
    esc.push({ x, y, z, g: H(), f: entre(0, 6.3), v: entre(36, 48), a: entre(0.25, 0.6), o: { var: 2 }, ph: H() * 6 });
  }

  /* ────────── l'état du vol ────────── */
  let V = null, roulis = 0, horizonStable = false;
  const doigt = { x: 0, y: 0, px: 0, py: 0, id: null };
  const lire = (i, o) => {
    const N = MU.nuee(), d = MU.temps - N.t;
    o.x = N.x[i] + N.u[i] * d; o.y = N.y[i] + N.v[i] * d; o.z = N.z[i] + N.w[i] * d;
    o.u = N.u[i]; o.w = N.w[i];
    return o;
  };
  const A = {}, B = {};
  /* un oiseau du cœur, de préférence à quelque distance devant */
  function choisir(depuis, cap) {
    const N = MU.nuee(), c = N.center;
    let mieux = -1, note = 1e18;
    for (let k = 0; k < 500; k++) {
      const i = Math.floor(H() * N.n);
      if (N.rest[i]) continue;
      let s = (N.x[i] - c[0]) ** 2 + 2 * (N.y[i] - c[1]) ** 2 + (N.z[i] - c[2]) ** 2;
      if (depuis) {
        const dx = N.x[i] - depuis.x, dz = N.z[i] - depuis.z, d = Math.hypot(dx, dz);
        s = s * 0.15 + (d - 14) ** 2 * 4 + (1 - Math.cos(Math.atan2(dx, dz) - cap)) * 220 + (N.y[i] - depuis.y) ** 2 * 3;
      }
      if (s < note) { note = s; mieux = i; }
    }
    return mieux;
  }

  function bouton(id, texte, ou, f) {
    const b = document.createElement('button');
    b.id = id; b.textContent = texte; b.onclick = f; ou.append(b);
    return b;
  }
  const style = document.createElement('style');
  style.textContent = `#volbarre{position:fixed;left:0;right:0;bottom:max(16px,env(safe-area-inset-bottom));display:none;justify-content:center;gap:10px;z-index:6}
   body.vol #volbarre{display:flex} body.vol #ui,body.vol footer,body.vol #hud + #restore{visibility:hidden}
   #voler,#journee{background:#4a2233d9;border-color:#ffd9a066} body.ailleurs #voler,body.coast #voler{display:none}`;
  document.head.append(style);
  const barre = document.createElement('div');
  barre.id = 'volbarre';
  document.body.append(barre);
  bouton('vol-rive', 'Rive', barre, () => sortir());
  const bStable = bouton('vol-stable', 'Horizon stable', barre, () => { horizonStable = !horizonStable; bStable.classList.toggle('on', horizonStable); });
  const live = document.getElementById('live');
  const bVoler = bouton('voler', 'Voler avec eux', live, () => entrer());

  function entrer(opt) {
    if (V || !troupe || document.body.classList.contains('review')) return false;
    if (MU.lieu !== 'marais') MU.aller('marais');
    const N = MU.nuee();
    if (MU.lieu !== 'marais' || N.air < 200) return false;
    MU.suivre(-1);
    finSurvol(false);
    const h = choisir(null, 0);
    if (h < 0) return false;
    lire(h, A);
    const cam = MU.camera, cible = MU.cible(), cap = Math.atan2(A.u, A.w);
    V = { h, ancien: -1, fondu: 1, t: 0, prochain: 24, plonge: 26, cap, capFin: cap, tang: -0.05, vx: A.u, vz: A.w,
      p: { x: A.x, y: A.y, z: A.z }, de: [cam.position.x, cam.position.y, cam.position.z], vise: [cible.x, cible.y, cible.z],
      cam: [0, 0, 0], regard: [0, 0, 0], avant: null, vy: 0, montre: !!(opt && opt.montre) };
    doigt.x = doigt.y = 0; doigt.id = null;
    MU.tropPres = 3.2;
    if (!V.montre) document.body.classList.add('vol');
    return true;
  }
  function sortir() {
    if (!V) return;
    V = null;
    MU.tropPres = 0;
    MU.suivi >= 0 && MU.suivre(-1);
    MU.vue();
    document.body.classList.remove('vol');
    if (troupe) { troupe.debut(); troupe.fin(); }
  }

  function voler(dt) {
    const N = MU.nuee();
    V.t += dt;
    if (N.rest[V.h] || V.h >= N.n || V.t > V.prochain) {
      const h = choisir(V.p, V.cap);
      if (h < 0 || N.air < 200) return sortir();
      V.ancien = N.rest[V.h] ? -1 : V.h; V.h = h; V.fondu = V.ancien < 0 ? 1 : 0; V.prochain = V.t + entre(20, 30);
    }
    lire(V.h, A);
    if (V.fondu < 1) {
      V.fondu = Math.min(1, V.fondu + dt / 7);
      lire(V.ancien, B);
      const k = doux(V.fondu);
      for (const c of ['x', 'y', 'z', 'u', 'w']) A[c] = lerp(B[c], A[c], k);
    }
    /* la vitesse très lissée, puis la place : on suit sans secousse */
    V.vx += (A.u - V.vx) * vers(dt, 1.4); V.vz += (A.w - V.vz) * vers(dt, 1.4);
    const p = V.p, k = vers(dt, 1.6);
    let dx = V.vx * dt + (A.x - p.x) * k, dz = V.vz * dt + (A.z - p.z) * k;
    const d = Math.hypot(dx, dz), max = 16 * dt;
    if (d > max) { dx *= max / d; dz *= max / d; }
    p.x += dx; p.z += dz; p.y += borne((A.y - p.y) * k, -7 * dt, 7 * dt);
    /* le plongeon : descente au ras de l'eau, puis remontée face au soleil, toutes les 70 s */
    const q = (V.t - V.plonge) / 19;
    if (q > 1) V.plonge = V.t + 52;
    const creux = q > 0 && q < 1 ? doux(q / 0.42) * (1 - doux((q - 0.55) / 0.45)) : 0;
    const monte = q > 0.45 && q < 1.15 ? Math.sin(PI * (q - 0.45) / 0.7) : 0;
    const haut = lerp(Math.max(5, p.y), 3, creux);
    let but = Math.hypot(V.vx, V.vz) > 1.5 ? Math.atan2(V.vx, V.vz) : V.cap;
    but += tour(SOLEIL - but) * doux(monte * 1.3);
    but += 0.28 * Math.sin(V.t * 0.21) + 0.14 * Math.sin(V.t * 0.083 + 2);
    V.capFin += borne(tour(but - V.capFin), -0.5 * dt, 0.5 * dt);
    const av = V.cap;
    V.cap += tour(V.capFin - V.cap) * vers(dt, 0.9);
    const lacet = dt > 0 ? tour(V.cap - av) / dt : 0;
    const vy = dt > 0 && V.avant != null ? borne((haut - V.avant) / dt, -9, 9) : 0;
    V.avant = haut;
    V.vy += (vy - V.vy) * vers(dt, 0.7);
    let tang = -0.07 + 0.05 * Math.sin(V.t * 0.13) + borne(V.vy * 0.028, -0.14, 0.16) + 0.1 * monte - 0.05 * creux;
    V.tang += (borne(tang, -0.08, 0.24) - V.tang) * vers(dt, 1);
    if (doigt.id == null) { doigt.x *= Math.exp(-dt / 3); doigt.y *= Math.exp(-dt / 3); }
    doigt.px += (doigt.x - doigt.px) * vers(dt, 0.5); doigt.py += (doigt.y - doigt.py) * vers(dt, 0.5);
    roulis += ((horizonStable ? 0 : borne(lacet * 0.55, -0.2, 0.2)) - roulis) * vers(dt, 0.6);
    /* la caméra, et l'entrée en douceur depuis la rive */
    const e = doux(V.t / 4.5), a = V.cap + doigt.px, t = borne(V.tang + doigt.py, -0.1, 0.35);
    const pos = [p.x, haut, p.z];
    const reg = [p.x + Math.sin(a) * Math.cos(t) * 30, haut + Math.sin(t) * 30, p.z + Math.cos(a) * Math.cos(t) * 30];
    for (let i = 0; i < 3; i++) { V.cam[i] = lerp(V.de[i], pos[i], e); V.regard[i] = lerp(V.vise[i], reg[i], doux(V.t / 3)); }
    MU.vue(V.cam, V.regard, 1);
    escorter(dt, lacet);
  }

  function escorter(dt, lacet) {
    const c = V.cap, fx = Math.sin(c), fz = Math.cos(c), rx = -fz, rz = fx, t = V.t;
    troupe.debut();
    for (let i = 0; i < N_ESC; i++) {
      const b = esc[i], o = b.o;
      /* chacun arrive de plus loin, puis flotte autour de sa place */
      const arrive = 1 - doux((t - 0.8 - b.g * 2.2) / 3);
      const x = b.x + Math.sin(t * b.a + b.f) * 0.35 + Math.sin(t * b.a * 2.3 + b.g * 9) * 0.12 + arrive * b.x * 5;
      const y = b.y + Math.sin(t * b.a * 1.4 + b.f * 2) * 0.22 + arrive * (b.y * 4 + 2);
      const z = b.z + Math.sin(t * b.a * 0.7 + b.f * 3) * 0.7 + arrive * 14 - lacet * x * 0.5;
      ET.poser(o, 'vol', t + b.g * 7, b.g);
      /* battements accordés à ceux du moteur, coupés de courtes glissades */
      b.ph += dt * b.v;
      const w = b.ph, g = doux((Math.sin(t * 1.9 + b.g * 31) - 0.75) / 0.2);
      o.bat = lerp(0.8 * Math.cos(w), 0.08, g); o.lag = 0.38 * Math.sin(w) * (1 - g); o.aile = 1 - 0.4 * Math.max(0, -Math.sin(w)) * (1 - g);
      const cap = c + 0.09 * Math.sin(t * b.a * 1.7 + b.f) + lacet * 0.25;
      o.x = V.cam[0] + fx * z + rx * x; o.y = Math.max(0.5, V.cam[1] + y + z * Math.tan(V.tang) * 0.5); o.z = V.cam[2] + fz * z + rz * x;
      o.lacet = Math.atan2(-Math.cos(cap), Math.sin(cap));
      o.tangage = borne(V.vy * 0.06, -0.35, 0.4) + 0.05 * Math.sin(t * 2 + b.f);
      o.roulis = borne(lacet * 1.4 + 0.3 * Math.sin(t * b.a * 1.9 + b.f * 4), -0.7, 0.7);
      o.taille = 0.1; o.sombre = 0.9; /* à contre-jour */
      troupe.ecrire(o, z > 5.5);
    }
    troupe.fin();
  }

  /* ────────── le passage au-dessus de la rive : la nuée vient, emplit le haut du ciel, repart ──────────
     Le paysage est à l'infini : avancer sous elle se voit comme elle qui arrive sur nous. */
  let S = null, attente = 55;
  function survol() {
    const N = MU.nuee();
    if (V || S || MU.lieu !== 'marais' || N.air < 1500) return false;
    MU.suivre(-1);
    const c = MU.camera.position, q = MU.cible(), ct = N.center;
    let dx = c.x - ct[0], dz = c.z - ct[2];
    const d = Math.hypot(dx, dz) || 1;
    S = { t: 0, de: [c.x, c.y, c.z], vise: [q.x, q.y, q.z], dx: dx / d, dz: dz / d, x: ct[0], y: ct[1], z: ct[2], dit: false, p: [0, 0, 0], r: [0, 0, 0] };
    return true;
  }
  function finSurvol(rendre = true) {
    if (!S) return;
    S = null; attente = entre(70, 110);
    rendre && MU.vue();
  }
  function passer(dt) {
    const N = MU.nuee(), ct = N.center;
    S.t += dt;
    S.x += (ct[0] - S.x) * vers(dt, 2.5); S.y += (ct[1] - S.y) * vers(dt, 2.5); S.z += (ct[2] - S.z) * vers(dt, 2.5);
    const k = doux(S.t / 10) * (1 - doux((S.t - 13) / 10));
    const sous = [S.x + S.dx * 66, 2, S.z + S.dz * 66];
    for (let i = 0; i < 3; i++) S.p[i] = lerp(S.de[i], sous[i], k);
    /* on lève les yeux sans perdre tout à fait l'horizon */
    const el = lerp(Math.atan2(S.vise[1] - S.de[1], Math.hypot(S.vise[0] - S.de[0], S.vise[2] - S.de[2])), borne(Math.atan2(S.y - 2, 66) - 0.2, 0.16, 0.33), k);
    S.r[0] = lerp(S.vise[0], S.x, k); S.r[2] = lerp(S.vise[2], S.z, k);
    S.r[1] = S.p[1] + Math.tan(el) * Math.hypot(S.r[0] - S.p[0], S.r[2] - S.p[2]);
    MU.vue(S.p, S.r, lerp(1, 0.8, k));
    if (!S.dit && S.t > 7) { S.dit = true; MU.dire('survol', {}); }
    if (S.t > 23.5) finSurvol();
  }

  MU.apresPas((dt) => {
    dt = Math.min(0.05, dt);
    bVoler.style.display = MU.lieu === 'marais' ? '' : 'none';
    if (V) { if (MU.lieu !== 'marais') sortir(); else voler(dt); }
    else if (roulis) { roulis *= Math.exp(-dt / 0.4); if (Math.abs(roulis) < 0.002) roulis = 0; }
    MU.roulis = roulis;
    if (S) { if (MU.lieu !== 'marais') finSurvol(); else passer(dt); }
    else if (!V && MU.lieu === 'marais' && MU.suivi < 0 && !document.body.classList.contains('spectacle') && MU.nuee().dusk < 0 && document.getElementById('film').hidden && document.getElementById('lab').hidden && document.getElementById('stage').hidden) {
      if ((attente -= dt) < 0) { attente = 20; survol(); }
    }
  });
  MU.ecouter('lieu', () => { sortir(); finSurvol(); });

  /* le doigt oriente doucement ; le moteur le reçoit aussi (la troupe s'écarte un peu). Un toucher interrompt le survol. */
  addEventListener('pointerdown', (e) => {
    if (e.target.tagName !== 'CANVAS' && V) return;
    finSurvol(); attente = Math.max(attente, 30);
    if (V && !V.montre) { doigt.id = e.pointerId; doigt.ox = e.clientX - doigt.x * innerWidth / 0.9; doigt.oy = e.clientY - doigt.y * innerHeight / 0.45; }
  }, true);
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== doigt.id) return;
    doigt.x = borne((e.clientX - doigt.ox) / innerWidth * 0.9, -0.55, 0.55);
    doigt.y = borne((e.clientY - doigt.oy) / innerHeight * 0.45, -0.2, 0.22);
  }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerId === doigt.id) doigt.id = null; }, true);

  window.MUVol = { entrer, sortir, survol, finSurvol, get actif() { return !!V; }, etat: () => ({ V, S, roulis }) };
})();
