/* pi-monde.js : la physique et le jeu d'acteur, sans dessin (se joue aussi sous node).
   Chaque peluche : quelques boules (Verlet) tenues à leur forme par « shape matching » : elle s'écrase, revient, pend.
   La pince : un chariot, un câble qui balance vraiment, trois doigts doux. Les pattes s'accrochent. Rien n'est tiré au sort
   contre le joueur : ce que la pince touche vient ; ce qui suit tient par les pattes. */
(function (r) {
  'use strict';
  const PI = r.PI = r.PI || {};
  /* la fosse (repère de la machine : origine au centre de la vitre) */
  const F = PI.FOSSE = { x: .53, z: .43, sol: -.575, haut: .575, trou: { x: .17, z: .05, mur: .17 }, marches: [[-.08, .13], [-.25, .27]] };   /* cotes de la machine de la pièce ; la trappe devant, à droite */
  F.hauteur = (z) => F.sol + (z < F.marches[1][0] ? F.marches[1][1] : z < F.marches[0][0] ? F.marches[0][1] : 0);
  const G = 5.2, borne = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ── quaternions, juste ce qu'il faut ── */
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qn = (q) => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
  const qr = PI.qr = (q, x, y, z) => { const [a, b, c, d] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + d * tx + b * tz - c * ty, y + d * ty + c * tx - a * tz, z + d * tz + a * ty - b * tx]; };

  function creer(def, x, y, z, cap) {
    const q = [0, Math.sin(cap / 2), 0, Math.cos(cap / 2)];
    let mt = 0; const o = [0, 0, 0];
    for (const p of def.pts) { const m = p[3] ** 3; mt += m; for (let i = 0; i < 3; i++) o[i] += p[i] * m; }
    for (let i = 0; i < 3; i++) o[i] /= mt;
    const P = { def, id: def.id, q, o, c: [x, y, z], mou: 0, tete: [0, 0], teteC: [0, 0], cli: 0, cliC: 0, tCli: 1 + Math.random() * 4, dehors: false, pts: [] };
    for (const p of def.pts) {
      const rest = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], w = qr(q, ...rest);
      P.pts.push({ x: x + w[0], y: y + w[1], z: z + w[2], px: x + w[0], py: y + w[1], pz: z + w[2], r: p[3], m: p[3] ** 3, k: p[4], acc: !!p[5], rest });
    }
    return P;
  }

  /* la forme : le centre, la rotation au plus près, puis chaque boule rappelée vers sa place */
  function former(P, dur) {
    const L = P.pts; let mt = 0, cx = 0, cy = 0, cz = 0;
    for (const p of L) { mt += p.m; cx += p.x * p.m; cy += p.y * p.m; cz += p.z * p.m; }
    cx /= mt; cy /= mt; cz /= mt; P.c = [cx, cy, cz];
    const a = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const p of L) { const d = [p.x - cx, p.y - cy, p.z - cz]; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) a[j * 3 + i] += p.m * d[i] * p.rest[j]; }
    let q = P.q;
    for (let it = 0; it < 4; it++) {
      const R = [qr(q, 1, 0, 0), qr(q, 0, 1, 0), qr(q, 0, 0, 1)]; let wx = 0, wy = 0, wz = 0, den = 1e-12;
      for (let j = 0; j < 3; j++) { const u = R[j], vx = a[j * 3], vy = a[j * 3 + 1], vz = a[j * 3 + 2]; wx += u[1] * vz - u[2] * vy; wy += u[2] * vx - u[0] * vz; wz += u[0] * vy - u[1] * vx; den += u[0] * vx + u[1] * vy + u[2] * vz; }
      const k = 1 / Math.abs(den); wx *= k; wy *= k; wz *= k; const w = Math.hypot(wx, wy, wz); if (w < 1e-6) break;
      const s = Math.sin(w / 2) / w; q = qn(qm([wx * s, wy * s, wz * s, Math.cos(w / 2)], q));
    }
    P.q = q;
    for (const p of L) { const g = qr(q, ...p.rest), k = p.k * dur * (1 - .93 * P.mou); p.x += (cx + g[0] - p.x) * k; p.y += (cy + g[1] - p.y) * k; p.z += (cz + g[2] - p.z) * k; }
  }

  function parois(p) {
    const T = F.trou, sur = !F.ferme && p.x > T.x && p.z > T.z;
    if (p.x - p.r < -F.x) { p.x = -F.x + p.r; } if (p.x + p.r > F.x) { p.x = F.x - p.r; }
    if (p.z - p.r < -F.z) { p.z = -F.z + p.r; } if (p.z + p.r * .7 > F.z) { p.z = F.z - p.r * .7; }   /* le museau peut s'écraser sur la vitre */
    /* les deux gradins du fond */
    for (const [zm, hm] of F.marches) { const haut = F.sol + hm, dh = haut - (p.y - p.r), dz = zm - (p.z - p.r); if (dh > 0 && dz > 0 && p.y > F.sol - .05) { if (dh < dz || p.z < zm) { p.y = haut + p.r; p.px += (p.x - p.px) * .45; p.pz += (p.z - p.pz) * .45; } else p.z += dz; } }
    /* la margelle du trou */
    const bord = F.sol + T.mur;
    if (p.y < bord + p.r) {
      for (const [ax, az, bx, bz] of [[T.x, T.z, T.x, F.z], [T.x, T.z, F.x, T.z]]) {
        const ex = bx - ax, ez = bz - az, t = borne(((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez), 0, 1);
        const qx = ax + ex * t, qz = az + ez * t, qy = Math.min(p.y, bord), dx = p.x - qx, dy = p.y - qy, dz = p.z - qz, d = Math.hypot(dx, dy, dz), m = p.r + .008;
        if (d < m && d > 1e-5 && p.y > F.sol - .02) { const k = (m - d) / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; }
      }
    }
    if (!sur && p.y - p.r < F.sol && p.y > F.sol - .09) { p.y = F.sol + p.r; p.px += (p.x - p.px) * .45; p.pz += (p.z - p.pz) * .45; }
  }

  const PIED = .15;    // du bas du câble au creux des doigts
  PI.monde = function (o = {}) {
    let graine = o.graine || (Date.now() % 100000) + 7;
    const al = () => (graine = (graine * 16807) % 2147483647) / 2147483647, h = (a, b) => a + (b - a) * al();
    const M = { P: [], H: [], ev: [], t: 0, parties: 0, ignore: 0, calme: 0,
      pince: { etat: 'libre', X: 0, Z: 0, vX: 0, vZ: 0, tx: 0, tz: 0, ox: 0, oz: 0, vx: 0, vz: 0, L: .17, ouvert: 1, t: 9, pris: [], x: 0, y: F.haut - .17, z: 0, immobile: 0 } };
    const dit = (k, P, x) => M.ev.push({ k, P, x });
    const C = M.pince;

    M.remplir = (ids, places) => {
      const defs = PI.PELUCHES.filter((d) => ids.includes(d.id)); const reste = [...defs].sort(() => al() - .5); reste.sort((a, b) => (a.id === 'nouk') - (b.id === 'nouk') || (a.id === 'machin') - (b.id === 'machin'));   /* le nouk et le Machin arrivent en dernier : sur le dessus */
      let n = 0, posees = 0;
      for (const d of reste) {
        const s = places && places[d.id];
        if (s) { const P = creer(d, s[0], s[1], s[2], 0); P.q = qn([s[3], s[4], s[5], s[6]]); for (const p of P.pts) { const w = qr(P.q, ...p.rest); p.x = p.px = s[0] + w[0]; p.y = p.py = s[1] + w[1]; p.z = p.pz = s[2] + w[2]; } M.P.push(P); posees++; continue; }
        const col = n % 4, rang = Math.floor(n / 4) % 3, et = Math.floor(n / 12); let x = -.39 + col * .25 + h(-.03, .03) + et * .06, z = -.33 + rang * .27 + h(-.02, .02);
        if (x > F.trou.x - .1 && z > F.trou.z - .1) { x = .02 + h(-.03, .03); z = .16; }
        if (d.id === 'nouk') { x = -.06; z = .24; } if (d.id === 'machin') { x = -.36; z = .3; }
        M.P.push(creer(d, x, F.hauteur(z) + .13 + et * .24 + h(0, .04), z, h(-.5, .5) - x * .4)); n++;
      }
      for (let i = 0; i < (posees === M.P.length ? 20 : 150); i++) M.pas(1 / 30);
      M.H = []; accrocher(); M.ev = [];
    };

    /* les pattes qui se trouvent */
    function accrocher() {
      const libre = (P, i) => !M.H.some((k) => (k.a === P && k.i === i) || (k.b === P && k.j === i));
      for (let a = 0; a < M.P.length; a++) for (let b = a + 1; b < M.P.length; b++) {
        const A = M.P[a], B = M.P[b]; if (M.H.some((k) => (k.a === A && k.b === B) || (k.a === B && k.b === A))) continue;
        let best = null, d0 = .045;
        A.pts.forEach((p, i) => B.pts.forEach((q, j) => { if (!(p.acc || q.acc) || !i || !j || !libre(A, i) || !libre(B, j)) return; const d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - p.r - q.r; if (d < d0) { d0 = d; best = [i, j, d + p.r + q.r]; } }));
        if (best && al() < .34 && M.H.length < 8) M.H.push({ a: A, i: best[0], b: B, j: best[1], L: best[2] + .01, tient: h(.045, .12) });
      }
    }

    function contacts() {
      const L = M.P;
      for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
        const A = L[a], B = L[b]; if (Math.abs(A.c[0] - B.c[0]) > .36 || Math.abs(A.c[1] - B.c[1]) > .36 || Math.abs(A.c[2] - B.c[2]) > .36) continue;
        for (const p of A.pts) for (const q of B.pts) {
          const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, m = (p.r + q.r) * .94, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= m * m || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), k = (m - d) / d * .55, wa = q.m / (p.m + q.m), wb = 1 - wa;
          p.x -= dx * k * wa; p.y -= dy * k * wa; p.z -= dz * k * wa; q.x += dx * k * wb; q.y += dy * k * wb; q.z += dz * k * wb;
        }
      }
    }

    function pincer(dt) {
      C.t += dt;
      let tx = C.tx, tz = C.tz, vmax = .55;
      if (C.etat === 'porte') { tx = .35; tz = .245; vmax = .3; } else if (C.etat !== 'libre') { tx = C.X; tz = C.Z; }
      const av = [C.vX, C.vZ];
      const va = (x, but, v) => { const veut = borne((but - x) * 5, -vmax, vmax); return v + borne(veut - v, -1.7 * dt, 1.7 * dt); };
      C.vX = va(C.X, tx, C.vX); C.vZ = va(C.Z, tz, C.vZ); C.X += C.vX * dt; C.Z += C.vZ * dt;
      /* le pendule */
      const w2 = G / Math.max(C.L, .12), am = C.etat === 'descend' || C.etat === 'serre' ? 4.5 : 2.2;
      C.vx += (-w2 * C.ox - am * C.vx) * dt - (C.vX - av[0]) * .65; C.vz += (-w2 * C.oz - am * C.vz) * dt - (C.vZ - av[1]) * .65;
      C.ox = borne(C.ox + C.vx * dt, -.16, .16); C.oz = borne(C.oz + C.vz * dt, -.16, .16);
      C.x = borne(C.X + C.ox, -F.x + .03, F.x - .03); C.z = borne(C.Z + C.oz, -F.z + .03, F.z - .03);
      C.y = F.haut - Math.sqrt(Math.max(.01, C.L * C.L - C.ox * C.ox - C.oz * C.oz));
      C.immobile = Math.hypot(C.vX, C.vZ) < .03 && C.etat === 'libre' ? C.immobile + dt : 0;

      if (C.etat === 'descend') {
        C.L += .36 * dt; let stop = C.y - PIED < F.hauteur(C.z) + .065;
        for (const P of M.P) for (const p of P.pts) if (Math.hypot(p.x - C.x, p.z - C.z) < p.r * .8 + .012 && C.y - PIED < p.y + p.r * .15) stop = true;
        if (stop) { C.etat = 'serre'; C.t = 0; dit('serre'); }
      } else if (C.etat === 'serre') {
        C.ouvert = Math.max(0, 1 - C.t / .55);
        if (C.t > .6) { saisir(); C.etat = 'monte'; C.t = 0; }
      } else if (C.etat === 'monte') {
        C.L = Math.max(.17, C.L - .27 * dt); if (C.L <= .17 && C.t > .3) { C.etat = 'porte'; C.t = 0; }
      } else if (C.etat === 'porte') {
        if (Math.hypot(C.X - .35, C.Z - .245) < .015 && Math.hypot(C.ox, C.oz) < .03 && C.t > .3) { C.etat = 'baisse'; C.t = 0; }
      } else if (C.etat === 'baisse') {
        C.L = Math.min(.5, C.L + .3 * dt); if (C.L >= .5) { C.etat = 'lache'; C.t = 0; C.pris = []; dit('lache'); }
      } else if (C.etat === 'lache') {
        C.ouvert = Math.min(1, C.t / .3); if (C.t > 1.5) { C.etat = 'remonte'; C.t = 0; }
      } else if (C.etat === 'remonte') {
        C.L = Math.max(.17, C.L - .4 * dt); if (C.L <= .17) { C.etat = 'libre'; C.tx = C.X; C.tz = C.Z; fin(); }
      }
    }

    function saisir() {
      C.pris = []; const gx = C.x, gy = C.y - PIED, gz = C.z, pres = [];
      for (const P of M.P) { let d0 = 9; for (const p of P.pts) d0 = Math.min(d0, Math.hypot(p.x - gx, (p.y - gy) * .6, p.z - gz) - p.r); if (d0 < .075) pres.push([d0, P]); }
      pres.sort((a, b) => a[0] - b[0]);
      pres.slice(0, 2).forEach(([d, P], n) => {
        if (n && d > -.03) return;
        const L = P.pts.map((p, i) => [Math.hypot(p.x - gx, p.y - gy, p.z - gz), i]).sort((a, b) => a[0] - b[0]).slice(0, n ? 1 : 2);
        for (const [, i] of L) { const p = P.pts[i]; C.pris.push({ P, i, off: [(p.x - gx) * .45, Math.min(0, p.y - gy) * .35 + (p.y - P.c[1]) * .15, (p.z - gz) * .45] }); }
        dit('pris', P);
      });
      if (!C.pris.length) dit('vide');
    }
    function fin() {
      M.parties++;
      const m = M.P.find((P) => P.id === 'machin'); if (m) M.ignore++;
      accrocher(); dit('fin');
    }

    M.viser = (x, z) => { if (C.etat !== 'libre') return false; C.tx = borne(x, -F.x + .05, F.x - .05); C.tz = borne(z, -F.z + .05, F.z - .05); return true; };
    M.descendre = () => { if (C.etat !== 'libre') return false; C.etat = 'descend'; C.t = 0; C.vX *= .4; C.vZ *= .4; dit('descend'); return true; };
    M.agit = () => C.etat !== 'libre' || M.calme < 1.2;

    /* le jeu d'acteur */
    function jouer(dt) {
      const actif = C.etat === 'descend' || C.etat === 'serre';
      for (const P of M.P) {
        const d = Math.hypot(C.x - P.c[0], C.z - P.c[2]), role = P.def.role, tenu = C.pris.some((k) => k.P === P);
        P.tCli -= dt; if (P.tCli < 0) P.tCli = 2 + al() * 5;
        let cli = P.tCli < .14 ? 1 : 0, but = [0, 0];
        if (actif || (C.etat === 'libre' && d < .3 && C.immobile > .2)) {      /* toutes lèvent la tête */
          const l = qr([-P.q[0], -P.q[1], -P.q[2], P.q[3]], C.x - P.c[0], C.y - .05 - P.c[1], C.z - P.c[2]);
          but = [borne(Math.atan2(l[0], Math.max(l[2], .08)), -.65, .65), borne(Math.atan2(l[1], Math.hypot(l[0], l[2]) + .12), -.2, .7)];
        } else if (role === 'rate' && M.ignore > 1) but = [0, .28];
        else but = [Math.sin(M.t * .23 + P.def.voix) * .12, 0];
        P.mou = Math.max(0, P.mou - dt * 2);
        if (role === 'morte') {
          const morte = !tenu && d < .2 && C.etat !== 'porte' && C.etat !== 'remonte';
          if (morte) { if (P.mou < .1) dit('morte', P); P.mou = .85; cli = 1; but = [.6, -.5]; }
        } else if (role === 'dort') { if (!(d < .24 && (actif || C.immobile > .5)) && !tenu) { cli = 1; but = [0, -.16]; } }
        else if (role === 'cache' && actif && d < .3 && !tenu) {
          const t = P.pts[1]; cli = 1; but = [0, -.25];
          /* les pattes montent aux yeux sans faire avancer la bête : ce qu'on leur donne, on le reprend à tout le corps */
          const d3 = [0, 0, 0]; let mt = 0; for (const p of P.pts) mt += p.m;
          [2, 3].forEach((i) => { const p = P.pts[i], g = qr(P.q, i === 2 ? -.037 : .037, .01, .077); [['x', 'px', 0], ['y', 'py', 1], ['z', 'pz', 2]].forEach(([x, px, j]) => { const e = (t[x] + g[j] - p[x]) * .13; p[x] += e; p[px] += e; d3[j] += e * p.m / mt; }); });
          for (const p of P.pts) { p.x -= d3[0]; p.px -= d3[0]; p.y -= d3[1]; p.py -= d3[1]; p.z -= d3[2]; p.pz -= d3[2]; }
        }
        if (P.id.startsWith('mouton')) cli = tenu ? 1 : 0;        /* elle ne dort jamais, sauf dans les bras */
        /* le nouk n'a que son corps : il respire, se tasse, s'étire, penche */
        if (role === 'pousse') {
          let forme = 1 + .035 * Math.sin(M.t * 2.3 + P.def.voix), penche = .05 * Math.sin(M.t * .7 + P.def.voix);
          if (actif && d < .36 && !tenu) forme = .62 + .02 * Math.sin(M.t * 26);                   /* tout plat sous la pince */
          else if (tenu) { forme = 1.16; }
          else if (C.etat === 'libre' && C.immobile > .3 && d < .34) { forme = 1.18; penche = Math.max(-.3, Math.min(.3, (C.x - P.c[0]) * 1.4)); }   /* il se dresse vers elle */
          if (M.t - (P.pousse || -9) < .8) penche = P.sens * .34;
          P.forme = (P.forme || 1) + (forme - (P.forme || 1)) * Math.min(1, dt * 9); P.penche = (P.penche || 0) + (penche - (P.penche || 0)) * Math.min(1, dt * 7);
        }
        P.teteC = but; P.cliC = cli;
        for (let i = 0; i < 2; i++) P.tete[i] += (P.teteC[i] - P.tete[i]) * Math.min(1, dt * 6);
        P.cli += (P.cliC - P.cli) * Math.min(1, dt * 14);
      }
      /* l'une pousse sa voisine vers la pince */
      const N = M.P.find((P) => P.def.role === 'pousse');
      M.tPousse = (M.tPousse || 0) - dt;
      if (N && M.tPousse < 0 && C.immobile > 1) {
        let V = null, dv = .3; for (const P of M.P) { if (P === N) continue; const d = Math.hypot(P.c[0] - N.c[0], P.c[2] - N.c[2]); if (d < dv) { dv = d; V = P; } }
        const dx = V ? C.x - V.c[0] : 0, dz = V ? C.z - V.c[2] : 0, d = Math.hypot(dx, dz);
        if (V && d > .06 && d < .35) { M.tPousse = 5; M.calme = 0; dit('pousse', N); N.pousse = M.t; N.sens = Math.sign(dx) || 1;
          for (const p of V.pts) { p.px -= dx / d * .007; p.pz -= dz / d * .007; p.py -= .004; } for (const p of N.pts) { p.px -= dx / d * .004; p.py -= .008; } }
      }
    }

    M.pas = (dt) => {
      M.t += dt; const n = 3, s = dt / n;
      /* la trappe ne s'ouvre que lorsque la pince apporte quelque chose */
      F.ferme = !(C.etat === 'porte' || C.etat === 'baisse' || C.etat === 'lache' || C.etat === 'remonte' || (C.etat === 'libre' && C.t < 3));
      for (let k = 0; k < n; k++) {
        pincer(s);
        for (const P of M.P) for (const p of P.pts) {
          const vx = (p.x - p.px) * .985, vy = (p.y - p.py) * .99, vz = (p.z - p.pz) * .985; p.px = p.x; p.py = p.y; p.pz = p.z;
          p.x += borne(vx, -.02, .02); p.y += borne(vy, -.025, .02) - G * s * s; p.z += borne(vz, -.02, .02);
        }
        for (let it = 0; it < 2; it++) {
          contacts();
          for (let i = M.H.length - 1; i >= 0; i--) {
            const H = M.H[i], p = H.a.pts[H.i], q = H.b.pts[H.j], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz);
            if (d > H.L + H.tient) { M.H.splice(i, 1); dit('decroche', H.b); continue; }
            if (d > H.L) { const f = (d - H.L) / d * .75, wa = q.m / (p.m + q.m), wb = 1 - wa; p.x += dx * f * wa; p.y += dy * f * wa; p.z += dz * f * wa; q.x -= dx * f * wb; q.y -= dy * f * wb; q.z -= dz * f * wb; }
          }
          for (const k of C.pris) { const p = k.P.pts[k.i], f = it ? .8 : .5; p.x += (C.x + k.off[0] - p.x) * f; p.y += (C.y - PIED + k.off[1] - p.y) * f; p.z += (C.z + k.off[2] - p.z) * f; }
          for (const P of M.P) { former(P, .5); for (const p of P.pts) {
            /* le corps de la pince écarte ce qu'il touche */
            if (C.ouvert > .5 && C.etat !== 'lache') { const dx = p.x - C.x, dy = p.y - (C.y - .055), dz = p.z - C.z, d = Math.hypot(dx, dy, dz), m = p.r + .044; if (d < m && d > 1e-5) { const f = (m - d) / d * .5; p.x += dx * f; p.y += dy * f; p.z += dz * f; } }
            parois(p); } }
        }
      }
      for (let i = M.P.length - 1; i >= 0; i--) {
        const P = M.P[i];
        if (P.c[1] < F.sol - .09) { M.P.splice(i, 1); M.H = M.H.filter((H) => H.a !== P && H.b !== P); C.pris = C.pris.filter((k) => k.P !== P); dit('gagne', P); }
      }
      jouer(dt);
      let v = 0; for (const P of M.P) for (const p of P.pts) v = Math.max(v, Math.abs(p.x - p.px) + Math.abs(p.y - p.py) + Math.abs(p.z - p.pz));
      M.calme = v < .0009 && Math.hypot(C.vX, C.vZ, C.vx, C.vz) < .02 ? M.calme + dt : 0;
    };
    M.places = () => Object.fromEntries(M.P.map((P) => [P.id, [...P.c, ...P.q].map((v) => +v.toFixed(3))]));
    return M;
  };
})(typeof window !== 'undefined' ? window : globalThis);
