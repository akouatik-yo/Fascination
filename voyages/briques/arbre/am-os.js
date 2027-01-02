/* Arbre-Monde — am-os.js : le pantin. Des CONSIGNES simples (où est le bassin, où va la main, que regarde-t-il, quelle mine fait-il),
   toutes suivies par des ressorts : on peut changer d'avis à tout instant, rien ne saute, rien ne se répète exactement.
   const p = AM.Pantin(corps) ; p.vise({ … }, raideur) ; p.main('p', cible, { u, n, poing, f }) ; p.regarde(point, tete) ; p.pas(dt) → matrices posées.
   Repère de racine : face vers −y quand cap = 0 ; cap > 0 tourne vers +x (la droite de l'image). Côtés : 'p' = +x, 'm' = −x au repos. */
(function () {
  'use strict';
  const AM = window.AM, { V, R, borne, lis, mele } = AM, D = Math.PI / 180;
  // consigne → [repos, fréquence (Hz), amorti]
  const CANAUX = {
    x: [0, 0, 1], y: [0, 0, 1], z: [0, 3, 1], cap: [0, 1.9, .95],
    bx: [0, 1.5, .9], by: [0, 1.5, .9], bz: [-.012, 2.2, .8], bt: [0, 1.8, .85], br: [0, 1.8, .8], bl: [0, 1.8, .9],      // bassin
    dt: [0, 1.7, .8], dr: [0, 1.7, .8], dl: [0, 1.7, .85],                                                                  // dos
    tt: [0, 2.3, .78], tr: [0, 1.9, .7], tl: [0, 2.3, .85], ht: [0, 2.2, .85], hl: [0, 2.2, .85],                            // tête ; h* : part du regard
    yx: [0, 9, 1], yz: [0, 9, 1], paup: [0, 9, .9], paupb: [0, 7, 1], pench: [0, 5, .9], sh: [0, 4.5, .7], sa: [0, 4, .8], sd: [0, 4, .8],   // yeux, paupières, sourcils (haut, angle, dissymétrie)
    mach: [0, 7, .75], mus: [0, 8, .6], oh: [0, 3.2, .42], ol: [0, 3.2, .45], od: [0, 3, .45], ep: [0, 2.4, .8], queue: [0, 1.6, .35], ventre: [0, 2.6, .28],   // oreilles (haut, arrière, différence), épaules, queue, panse
  };
  function Pantin(corps, o = {}) {
    const k = corps.os_plus, I = {}; corps.os.forEach((n, i) => (I[n] = i)); const T = corps.tetes, S = {};
    for (const n in CANAUX) S[n] = { v: CANAUX[n][0], d: 0, c: CANAUX[n][0], f: CANAUX[n][1], z: CANAUX[n][2], f0: CANAUX[n][1] };
    const res = (s, dt) => { if (!s.f) { s.v = s.c; return; } const w = s.f * 6.2832, a = w * w * (s.c - s.v) - 2 * s.z * w * s.d; s.d += a * dt; s.v += s.d * dt; };
    const miroir = (v, e) => [v[0] * e, v[1], v[2]], lon = (a, b) => V.n(V.moins(a, b));
    const p = { S, I, t: 0, corps, W: corps.os.map(() => ({ r: R.id(), p: [0, 0, 0] })), vif: 1, souffle: 0, marche: 0, vitesse: [0, 0], alea: AM.hasard(o.graine || 11), cligne: 2, cible: null, teteP: 1, sacc: [0, 0], saccT: 0, oreilleT: 3, mains: {}, pieds: {}, assis: 0, accel: [0, 0, 0] };
    for (const [c, e] of [['p', 1], ['m', -1]]) {
      const m = (v) => miroir(v, e), ep = m(k.ep), co = m(k.co), po = m(k.po), u = m(k.mu), n = m(k.mn), ha = m(k.ha), ge = m(k.ge), ch = m(k.ch);
      p.mains[c] = { e, ep, co, po, a: lon(ep, co), b: lon(co, po), du: V.unit(V.moins(co, ep)), dv: V.unit(V.moins(po, co)), R0: R.cols(u, n, V.vec(n, u)), cible: null, pos: null, vel: [0, 0, 0], f: 2.1, z: .82, ori: null, Rm: null, poing: .18, poingV: .18, pouce: .1, pole: null };
      p.pieds[c] = { e, ha, ge, ch, a: lon(ha, ge), b: lon(ge, ch), du: V.unit(V.moins(ge, ha)), dv: V.unit(V.moins(ch, ge)), pos: [ch[0], ch[1], 0], cap: 0, pas: null, fixe: null, lev: 0, bas: 0 };
    }
    const base = (d, h) => { const q = V.unit(d), b = V.unit(V.moins(h, V.fois(q, V.pt(h, q)))); return R.cols(q, b, V.vec(q, b)); };
    p.vise = (o, f) => { for (const n in o) { S[n].c = o[n]; S[n].f = f === undefined || !S[n].f0 ? S[n].f0 : f; } return p; };
    p.saute = (o) => { for (const n in o) { S[n].v = S[n].c = o[n]; S[n].d = 0; } return p; };
    p.coup = (n, d) => { S[n].d += d; return p; };
    p.main = (c, cible, o = {}) => { const m = p.mains[c]; m.cible = cible; m.f = o.f || 2.1; m.z = o.z || .82; m.ori = o.u ? { u: o.u, n: o.n } : null; if (o.poing !== undefined) m.poing = o.poing; else if (!cible) m.poing = .18; m.pouce = o.pouce === undefined ? .1 : o.pouce; m.pole = o.pole || null; return p; };
    p.regarde = (cible, tete = .8) => { p.cible = cible; p.teteP = tete; return p; };
    // point / direction du repère de racine au monde
    p.local = (v) => { const r = R.z(S.cap.v), q = R.v(r, v); return [q[0] + S.x.v, q[1] + S.y.v, q[2] + S.z.v]; };
    p.buste = (v) => { const w = p.os('torse'); return V.plus(w.p, R.v(w.r, V.moins(v, T[I.torse]))); };   // un point près du buste : il suit le buste, assis ou penché
    p.dirLocal = (v) => R.v(R.z(S.cap.v), v);
    p.os = (n) => p.W[I[n]]; p.point = (n, v) => { const w = p.W[I[n]], h = T[I[n]]; return V.plus(w.p, R.v(w.r, V.moins(v, h))); };   // un point du corps au repos, où est-il maintenant ?
    const pose = (n, l, dec) => { const i = I[n], q = corps.parents[i], w = p.W[i]; if (q < 0) return w; const P = p.W[q]; w.p = V.plus(P.p, R.v(P.r, dec ? V.plus(V.moins(T[i], T[q]), dec) : V.moins(T[i], T[q]))); w.r = l ? R.fois(P.r, l) : P.r; return w; };
    // membre à deux os : rend le coude ; `pole` = direction où va l'articulation
    const deux = (A, C, a, b, pole) => { let d = V.moins(C, A), n = V.n(d); const M = (a + b) * .998; if (n > M) { d = V.fois(d, M / n); n = M; } const mi = Math.abs(a - b) + .01; if (n < mi) { d = V.fois(V.unit(n > 1e-4 ? d : pole), mi); n = mi; } const u = V.unit(d), x = (a * a - b * b + n * n) / (2 * n), h = Math.sqrt(Math.max(0, a * a - x * x)); const q = V.unit(V.moins(pole, V.fois(u, V.pt(pole, u)))); return { j: V.plus(A, V.plus(V.fois(u, x), V.fois(q, h))), bout: V.plus(A, d), q }; };
    p.pas = (dt) => {
      dt = Math.min(dt, .05); p.t += dt; const t = p.t, al = p.alea, sous = dt > .02 ? 3 : dt > .01 ? 2 : 1;
      // ---- micro-vie
      p.souffle += dt * (p.assis ? .23 : .27) * mele(.8, 2.2, lis(0, 1, p.effort || 0)) * Math.PI * 2; const so = Math.sin(p.souffle);
      p.cligne -= dt; if (p.cligne < 0) { p.cligT = .15; p.cligne = al() < .18 ? .22 : 1.6 + al() * 4.2; } if (p.cligT > 0) p.cligT -= dt;
      p.oreilleT -= dt; if (p.oreilleT < 0) { p.oreilleT = 2 + al() * 7; p.coup(al() < .5 ? 'od' : 'ol', (al() - .5) * 26 * p.vif); }
      p.saccT -= dt; if (p.saccT < 0) { p.saccT = .35 + al() * 1.7; p.sacc = [(al() - .5) * .13, (al() - .5) * .08]; }
      // ---- regard : en repère de racine
      let rl = 0, rt = 0; if (p.cible) { const c = typeof p.cible === 'function' ? p.cible() : p.cible; if (c) { const w = p.os('tete'), d = V.moins(c, V.plus(w.p, [0, 0, .08])), q = R.v(R.t(R.z(S.cap.v)), d); rl = Math.atan2(q[0], -q[1]); rt = -Math.atan2(q[2], Math.hypot(q[0], q[1])); } }
      const maxl = 74 * D; const rlb = borne(rl, -maxl, maxl); S.hl.c = rlb * p.teteP; S.ht.c = borne(rt, -36 * D, 40 * D) * p.teteP * .85;
      S.yx.c = borne(rlb - S.hl.v - S.dl.v - S.bl.v - S.tl.v + p.sacc[0], -.50, .50); S.yz.c = borne(-(rt - S.ht.v - (S.dt.v + S.bt.v + S.tt.v)) + p.sacc[1], -.38, .38); if (!p.cible) { S.yx.c = p.sacc[0]; S.yz.c = p.sacc[1]; }
      for (let i = 0; i < sous; i++) for (const n in S) res(S[n], dt / sous);
      // ---- marche
      const sx = S.x.v, sy = S.y.v, cap = S.cap.v, Rz = R.z(cap), vit = p.vitesse, nv = Math.hypot(vit[0], vit[1]), bouge = nv > .02; p.marche = mele(p.marche, bouge ? 1 : 0, 1 - Math.exp(-dt * 9)); let roule = 0, haut = 0;
      const PA = [p.pieds.p, p.pieds.m]; if (!p.assis) for (let i = 0; i < 2; i++) {
        const f = PA[i], g = PA[1 - i], Ts = p.dureePas || .25, off = R.v(Rz, [f.ch[0] * .96, f.ch[1] - .005, 0]), ici = [sx + off[0], sy + off[1]];
        if (!f.pas && !(g.pas && g.pas.u < .62)) { const e = Math.hypot(f.pos[0] - ici[0], f.pos[1] - ici[1]), der = bouge ? V.pt([f.pos[0] - ici[0], f.pos[1] - ici[1], 0], [vit[0] / nv, vit[1] / nv, 0]) : 0, dc = Math.abs(Math.atan2(Math.sin(f.cap - cap), Math.cos(f.cap - cap))); const ge = bouge ? V.pt([g.pos[0] - sx, g.pos[1] - sy, 0], [vit[0] / nv, vit[1] / nv, 0]) : 0; if ((bouge && der < -.02 && ge > -.5) || (!bouge && (e > .028 || dc > .25))) { const av = bouge ? Ts * 1.45 : 0; f.pas = { u: 0, T: bouge ? Ts : .2, de: [...f.pos], a: [ici[0] + vit[0] * av, ici[1] + vit[1] * av, 0], dc: f.cap, h: bouge ? .035 + nv * .05 : .022 }; } }
        if (f.pas) { const q = f.pas; q.u += dt / q.T; const u = Math.min(1, q.u), s = u * u * (3 - 2 * u); f.pos = [mele(q.de[0], q.a[0], s), mele(q.de[1], q.a[1], s), 0]; f.lev = Math.sin(u * Math.PI) * q.h; f.bas = Math.sin(u * Math.PI * 1.0) * .35 - (1 - u) * .1; let d = Math.atan2(Math.sin(cap - q.dc), Math.cos(cap - q.dc)); f.cap = q.dc + d * s; roule += f.e * Math.sin(u * Math.PI); haut += Math.sin(u * Math.PI); if (q.u >= 1) { f.pas = null; f.lev = f.bas = 0; if (p.surPas) p.surPas(f.e, nv); } }
      }
      // ---- racine, bassin, dos
      const W = p.W, lent = Math.sin(t * .61) * .6 + Math.sin(t * .37 + 1) * .4, w0 = W[I.racine]; w0.p = [sx, sy, S.z.v]; w0.r = Rz; const m1 = p.marche;
      const bassin = pose('bassin', R.de(R.z(S.bl.v - roule * .07 * m1), R.x(S.bt.v), R.y(S.br.v - roule * .085 * m1 + lent * .010 * (1 - m1))), [S.bx.v + lent * .006 * (1 - m1) - roule * .020 * m1, S.by.v, S.bz.v + haut * .014 * m1 + so * .0012]);
      const g1 = 1 + so * .011 + S.ventre.v * .05, v = pose('ventre', R.de(R.z(S.dl.v * .45 + roule * .05 * m1), R.x(S.dt.v * .42), R.y(S.dr.v * .45 + roule * .045 * m1))); v.r = R.fois(v.r, [g1, 0, 0, 0, g1, 0, 0, 0, 1 + S.ventre.v * .02]);
      const tr = pose('torse', R.de(R.z(S.dl.v * .55 + roule * .05 * m1), R.x(S.dt.v * .58 - so * .010), R.y(S.dr.v * .55 + roule * .05 * m1)), [0, -so * .0015, so * .0015]); tr.r = R.fois(tr.r, [1 / g1, 0, 0, 0, 1 / g1, 0, 0, 0, 1]);
      pose('cou', R.de(R.z((S.hl.v + S.tl.v) * .32), R.x((S.ht.v + S.tt.v) * .30), R.y(S.tr.v * .35)));
      // la tête rattrape une partie de ce que fait le dos : elle reste d'aplomb
      const te = pose('tete', R.de(R.z((S.hl.v + S.tl.v) * .68), R.x((S.ht.v + S.tt.v) * .70 - (S.dt.v + S.bt.v) * .45 + Math.sin(t * .83) * .010), R.y(S.tr.v * .65 - (S.br.v + S.dr.v) * .5 - roule * .03 * m1 + Math.sin(t * .47) * .012)), [0, 0, S.ep.v * -.006]);
      pose('machoire', R.x(S.mach.v * .42 + .0)); pose('museau', R.de(R.x(S.mus.v * .16), R.z(S.mus.v * .05 * Math.sin(t * 23))), [0, 0, S.mus.v * .004]);
      // ---- visage
      const cl = p.cligT > 0 ? Math.sin(Math.min(1, (.15 - p.cligT) / .15) * Math.PI) ** .6 : 0, ferme = Math.max(borne(S.paup.v, 0, 1), cl);
      for (const [c, e] of [['p', 1], ['m', -1]]) {
        const ax = Math.atan2(.42 * e, 1), Rl = R.z(ax), Rli = R.z(-ax), yx = S.yx.v, yz = S.yz.v;
        pose('oeil' + c, R.de(R.z(yx * .9), R.x(-yz)));
        const ouv = (1 - ferme) * (50 - Math.max(0, S.paupb.v) * 6) * D + yz * .45 * (1 - ferme), incl = (S.pench.v) * e;
        pose('pauph' + c, R.de(Rl, R.y(incl * .55 * (1 - ferme)), R.x(-Math.max(0, ouv) - (ferme > .9 ? 0 : 0)), Rli)); pose('paupb' + c, R.de(Rl, R.x(mele(34 * D, 3 * D, Math.max(ferme * .6, borne(S.paupb.v, 0, 1)))), Rli));
        const ds = S.sd.v * e; pose('sourcil' + c, R.de(R.y((S.sa.v) * e * .5), R.x(-S.sh.v * .2)), [-.0015 * e * S.sa.v, -.001, S.sh.v * .0125 + ds * .010 - ferme * .0035]);
        pose('oreille' + c, R.de(R.y(-e * (.10 * S.oh.v - .55 * Math.max(0, -S.oh.v)) ), R.x(.42 * S.ol.v + e * S.od.v * .25 - .18 * Math.max(0, S.oh.v)), R.z(e * (.35 * Math.max(0, -S.oh.v) + S.od.v * .2))));
      }
      // ---- bras
      const Rt = tr.r; for (const c of ['p', 'm']) {
        const m = p.mains[c], e = m.e, i = I['bras' + c]; pose('bras' + c); let Sh = W[i].p; Sh = V.plus(Sh, R.v(Rt, [0, 0, S.ep.v * .022 + so * .0012]));
        const repos = () => V.plus(tr.p, R.v(Rt, V.moins([e * .232, -.045 + Math.sin(t * .7 + e) * .004 - roule * e * .05 * m1, .375], T[I.torse])));
        let C = m.cible ? (typeof m.cible === 'function' ? m.cible() : m.cible) : repos(); const L = (v) => R.v(R.t(Rz), V.moins(v, [sx, sy, 0])), G = (v) => V.plus(R.v(Rz, v), [sx, sy, 0]); const cl = L(C);
        if (!m.pos) { m.pos = cl; } for (let q = 0; q < sous; q++) { const h = dt / sous, w = m.f * 6.2832; for (let j = 0; j < 3; j++) { m.vel[j] += (w * w * (cl[j] - m.pos[j]) - 2 * m.z * w * m.vel[j]) * h; m.pos[j] += m.vel[j] * h; } }
        // la main ne traverse pas la panse
        { const q = m.pos, bz = S.bz.v, dz = (q[2] - bz - .44) / .20, r = .245 * Math.sqrt(Math.max(0, 1 - Math.min(1, dz * dz))) + .02, by = -.01 + S.by.v, d = Math.hypot(q[0] - S.bx.v, q[1] - by); if (d < r && d > 1e-3) { q[0] = S.bx.v + (q[0] - S.bx.v) / d * r; q[1] = by + (q[1] - by) / d * r; } }
        const but = G(m.pos), dist = V.n(V.moins(but, Sh)), ex = borne(dist - (m.a + m.b) * .97, 0, .045); if (ex > 0) Sh = V.plus(Sh, V.fois(V.unit(V.moins(but, Sh)), ex));
        const pole = m.pole ? R.v(Rt, [m.pole[0] * e, m.pole[1], m.pole[2]]) : R.v(Rt, [e * .75, .55, -.55]), K = deux(Sh, but, m.a, m.b, pole);
        W[i].p = Sh; W[i].r = R.fois(base(V.moins(K.j, Sh), K.q), R.t(base(m.du, [0, 1, 0]))); const av = W[I['avant' + c]]; av.p = K.j; av.r = R.fois(base(V.moins(K.bout, K.j), K.q), R.t(base(m.dv, [0, 1, 0])));
        const ma = W[I['main' + c]]; let Rc; if (m.ori) { const u = V.unit(R.v(Rz, m.ori.u)), n0 = R.v(Rz, m.ori.n), n = V.unit(V.moins(n0, V.fois(u, V.pt(n0, u)))); Rc = R.fois(R.cols(u, n, V.vec(n, u)), R.t(m.R0)); } else Rc = av.r;
        const Rloc = R.fois(R.t(Rz), Rc); m.Rm = m.Rm ? R.mele(m.Rm, Rloc, 1 - Math.exp(-dt * 13)) : Rloc; ma.r = R.fois(Rz, m.Rm); ma.p = K.bout;
        m.poingV = mele(m.poingV, m.poing, 1 - Math.exp(-dt * 14)); const mt = V.vec([m.R0[1], m.R0[4], m.R0[7]], [m.R0[0], m.R0[3], m.R0[6]]), fl = m.poingV * 1.75 + Math.sin(t * 1.3 + e) * .02; pose('doigts' + c, R.axe(V.fois(mt, 1), -fl)); pose('pouce' + c, R.axe([m.R0[0], m.R0[3], m.R0[6]], e * 0 + (m.pouce - .1) * .9 * 1));
      }
      // ---- jambes
      for (const c of ['p', 'm']) {
        const f = p.pieds[c], i = I['cuisse' + c]; pose('cuisse' + c); const H = W[i].p; let C, Rp, pole;
        if (p.assis) { const ball = Math.sin(t * 1.9 * (p.balance || 1) + f.e * .9) * .5 * (p.balance === undefined ? 1 : p.balance); C = f.fixe ? f.fixe(f) : V.plus(H, R.v(Rz, [f.e * .012, -.135 - ball * .02, -.155 + Math.abs(ball) * .008])); Rp = R.fois(Rz, R.x(-.10 - ball * .22)); pole = R.v(Rz, [f.e * .25, -1, .9]); f.pos = [C[0], C[1], 0]; f.cap = cap; } else { C = [f.pos[0], f.pos[1], f.ch[2] + f.lev]; Rp = R.fois(R.z(f.cap), R.x(f.bas)); pole = R.v(R.z(f.cap), [f.e * .25, -1, 0]); }
        const K = deux(H, C, f.a, f.b, pole); W[i].r = R.fois(base(V.moins(K.j, H), K.q), R.t(base(f.du, [0, -1, 0]))); const ti = W[I['tibia' + c]]; ti.p = K.j; ti.r = R.fois(base(V.moins(K.bout, K.j), K.q), R.t(base(f.dv, [0, -1, 0]))); const pi = W[I['pied' + c]]; pi.p = K.bout; pi.r = Rp;
      }
      pose('queue', R.de(R.z(S.queue.v * .6 + Math.sin(t * 1.1) * .04), R.x(-Math.abs(S.queue.v) * .15))); if (I.queue2 !== undefined) pose('queue2', R.de(R.z(S.queue.v * .9 + Math.sin(t * 1.1 - .9) * .07), R.x(Math.sin(t * .7) * .03)));
      const ax = (S.x.v - (p.px === undefined ? S.x.v : p.px)) / Math.max(dt, 1e-3); p.px = S.x.v; corps.vent = [borne(-ax * .5, -.4, .4), 0, 0];
      corps.poser(W);
    };
    return p;
  }
  AM.Pantin = Pantin;
})();
