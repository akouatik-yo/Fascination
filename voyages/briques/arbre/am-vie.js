/* Arbre-Monde — am-vie.js : ce que partagent tous les habitants qui marchent.
   Un habitant vit par SCÉNARIOS : des fonctions génératrices qui donnent des consignes au pantin et attendent (`yield* attend(1)`).
   const A = AM.Acteur(scene, corps, son, { graine, chemin(de, vers) → points, voix }) ; A.fil(générateur) ; A.coupe(générateur) (interrompt puis reprend) ; A.pas(dt) */
(function () {
  'use strict';
  const AM = window.AM, { V, R, borne, lis, mele } = AM;
  // La journée commune à tout l'arbre : dix minutes, quatre moments. Chaque logis la suit à sa façon (vie.moment(k, heure)).
  // Pendant un moment, le temps va doucement ; d'un moment à l'autre, toutes les aiguilles filent. Absente (essais) : chacun vit à son heure.
  AM.Journee = () => { const H = [8 * 60 + 5, 16 * 60 + 49, 18 * 60 + 2, 21 * 60 + 40], D = [150, 175, 175, 60], J = { k: 1, t: 0, H, vies: [], jour: 1, lum: 1.2 }; J.nuit = () => J.k === 3; J.heure = () => H[J.k];
    J.suivant = () => { J.k = (J.k + 1) % 4; J.t = 0; if (J.k === 0) J.jour++; for (const v of J.vies) v.moment(J.k, H[J.k]); if (J.sur) J.sur(J.k); }; J.pas = (dt) => { J.t += dt; J.lum = mele(J.lum, [1.75, 1.2, 1, .62][J.k], 1 - Math.exp(-dt * .5)); if (J.t > D[J.k]) J.suivant(); }; J.ajoute = (v) => { J.vies.push(v); v.moment(J.k, H[J.k], 1); }; return J; };
  // l'écart d'aiguilles à rattraper quand l'heure change d'un coup (au plus court, sur douze heures, vers l'avant)
  AM.file = (de, a) => -((((a - de) % 720) + 720) % 720);
  AM.Acteur = (scene, corps, son, o = {}) => {
    const P = AM.Pantin(corps, { graine: o.graine || 21 }), S = P.S, al = AM.hasard((Date.now() & 0xffff) + (o.graine || 0)), h = (a, b) => a + (b - a) * al(), voix = o.voix || {};
    const A = { P, S, al, h, corps, saut: 0, oeil: () => scene.o || scene.F.oeil.p };
    A.dit = (n) => son.voix(n, S.x.v, 0, voix); A.bruit = (n, q) => son.jouer(n, { x: S.x.v, ...q });
    const angle = (A.angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)));
    const tourneVers = (A.tourneVers = (c, f) => { S.cap.c = S.cap.v + angle(c - S.cap.v); S.cap.f = f || S.cap.f0; });
    function* attend(s) { let t = 0; while (t < s) { t += yield; } } A.attend = attend;
    function* jusque(f, max = 6) { let t = 0; while (!f() && t < max) { t += yield; } } A.jusque = jusque;
    // marcher jusqu'à (x, y), puis se tourner vers `cap`
    A.va = function* (x, y, cap, q0 = {}) { S.x.f = S.y.f = 0; S.x.c = S.x.v; S.y.c = S.y.v; const L = o.chemin ? o.chemin([S.x.v, S.y.v], [x, y]) : [[x, y]], vm = (q0.v || .40) * mele(.92, 1.08, al()); let i = 0, vit = 0; P.dureePas = q0.v > .5 ? .20 : .25; while (i < L.length) { const dt = yield, q = L[i], dx = q[0] - S.x.v, dy = q[1] - S.y.v, d = Math.hypot(dx, dy), fin = i === L.length - 1; if (d < (fin ? .012 : .14)) { i++; continue; } const c = Math.atan2(dx, -dy), e = Math.abs(angle(c - S.cap.v)); if (!(fin && d < .10)) tourneVers(c, 2.4); let vc = e > 1.2 && vit < .1 && !(fin && d < .12) ? 0 : vm * mele(1, .35, borne(e / 1.6, 0, 1)); if (fin) vc = Math.min(vc, .05 + d * 2.4); vit = mele(vit, vc, 1 - Math.exp(-dt * 7)); const pas = Math.min(d, vit * dt); S.x.v += dx / d * pas; S.y.v += dy / d * pas; S.x.c = S.x.v; S.y.c = S.y.v; P.vitesse = [dx / d * vit, dy / d * vit]; } P.vitesse = [0, 0]; if (cap !== undefined) { tourneVers(cap); yield* jusque(() => Math.abs(angle(S.cap.v - cap)) < .12, 1.6); } };
    const mine = (A.mine = (m, f) => P.vise({ sh: 0, sa: 0, sd: 0, paup: 0, pench: 0, oh: 0, ol: 0, mach: 0, tr: 0, tt: 0, tl: 0, ...m }, f));
    A.neutre = () => { mine({}); P.vise({ dt: 0, dr: 0, dl: 0, bt: 0, br: 0, bl: 0, bx: 0, by: 0, bz: P.assis ? P.hautAssis : -.012, ep: 0 }); P.main('p', null); P.main('m', null); };
    // viser un point du monde avec le bout des doigts (a = .13) ou le creux de la main (a = .07, c = .035)
    const tend = (A.tend = (c, pt, u, n, q0 = {}) => { const a = q0.a === undefined ? .13 : q0.a, e = q0.c === undefined ? .008 : q0.c; P.main(c, () => { const q = typeof pt === 'function' ? pt() : pt; return V.moins(q, P.dirLocal(V.plus(V.fois(V.unit(u), a), V.fois(V.unit(n), e)))); }, { u, n, f: 2.4, poing: .12, ...q0 }); });
    A.prend = (c, pt, u, n, q0 = {}) => tend(c, pt, u, n, { a: .072, c: .040, poing: .55, pouce: .8, ...q0 });
    // un point du monde dans le creux (ou au bout) de la main
    A.creux = (c, q = .040, a = .072) => { const m = P.mains[c], r = [0, 1, 2].map((i) => m.po[i] + m.R0[i * 3] * a + m.R0[i * 3 + 1] * q); return P.point('main' + c, r); };
    A.baseMain = (c) => R.fois(P.os('main' + c).r, P.mains[c].R0);     // colonnes : doigts, paume, travers
    // s'asseoir à la hauteur z (coussin, rondin…) ; au sol, les jambes s'allongent devant
    A.assieds = function* (x, y, z, cap, sol) { P.regarde([x, y, z], .7); P.vise({ bz: -.05, bt: .2, dt: .1 }); yield* attend(.28); P.assis = 1; P.balance = sol ? .25 : 1; P.hautAssis = z - .235; const pf = (f) => { const H = P.os('cuisse' + (f.e > 0 ? 'p' : 'm')).p; return V.plus([H[0], H[1], Math.max(.055, z - .10)], P.dirLocal([f.e * .045, -.205, 0])); }; for (const c of ['p', 'm']) P.pieds[c].fixe = sol ? pf : null; S.x.f = S.y.f = 2.2; S.x.c = x; S.y.c = y; tourneVers(cap); P.vise({ bz: P.hautAssis + (sol ? .02 : .075), bt: 0, dt: 0 }, 3); yield* attend(.26); P.vise({ bz: P.hautAssis }, 3); yield* attend(.3); P.coup('ventre', 5); A.bruit('pas'); S.x.f = S.y.f = 0; S.x.v = S.x.c; S.y.v = S.y.c; yield* attend(.25); };
    A.releve = function* (x, y, cap) { P.regarde([x, y, 0], .6); P.vise({ bz: P.hautAssis + .07, bt: .1 }, 3); S.x.f = S.y.f = 2.4; S.x.c = x; S.y.c = y; if (cap !== undefined) tourneVers(cap); yield* attend(.22); P.assis = 0; for (const c of ['p', 'm']) { const f = P.pieds[c]; f.fixe = null; f.pos = [x + f.e * .11, y, 0]; f.pas = null; } P.vise({ bz: -.06 }, 3.2); yield* attend(.25); A.bruit('hop', { v: .6 }); P.coup('ventre', 6); P.vise({ bz: -.012, bt: 0 }); S.x.f = S.y.f = 0; yield* attend(.35); };
    A.sursaute = (dx = 0, dy = 0, force = 1.15) => { S.z.d = force; S.z.f = 0; A.saut = 1; P.coup('ventre', 8); S.x.f = S.y.f = 3; S.x.c = S.x.v + dx; S.y.c = S.y.v + dy; };
    A.place = (x, y, cap) => { P.saute({ x, y, cap, bz: -.012 }); for (const c of ['p', 'm']) { const f = P.pieds[c], r = R.v(R.z(cap), [f.e * .11, 0, 0]); f.pos = [x + r[0], y + r[1], 0]; f.cap = cap; f.pas = null; } };
    // ---- le fil et les interruptions
    let G = null, Re = null, garde = null, suite = null; const fige = () => ({ cible: P.cible, teteP: P.teteP, c: Object.fromEntries(Object.entries(S).map(([n, s]) => [n, [s.c, s.f]])), m: ['p', 'm'].map((c) => { const m = P.mains[c]; return { cible: m.cible, f: m.f, z: m.z, ori: m.ori, poing: m.poing, pouce: m.pouce, pole: m.pole }; }) });
    const rend = (g) => { P.cible = g.cible; P.teteP = g.teteP; for (const n in g.c) if (!'x y z'.split(' ').includes(n)) { S[n].c = n === 'cap' ? S.cap.v + angle(g.c.cap[0] - S.cap.v) : g.c[n][0]; S[n].f = g.c[n][1]; } ['p', 'm'].forEach((c, i) => Object.assign(P.mains[c], g.m[i])); };
    A.fil = (g) => { G = g; Re = null; G.next(); }; A.occupe = () => !!Re; A.coupe = (g, apres) => { if (Re) return false; garde = fige(); suite = apres || null; Re = g; P.vitesse = [0, 0]; Re.next(); return true; };
    A.avancer = (dt) => { if (Re) { if (Re.next(dt).done) { Re = null; const g = suite && suite(); if (g) A.fil(g); else rend(garde); } } else if (G && G.next(dt).done) { A.morts = (A.morts || 0) + 1; G = null; if (A.surFin) A.surFin(); } };
    A.corpsPas = (dt) => { if (A.saut) { S.z.v += S.z.d * dt; S.z.d -= 7.2 * dt; S.z.c = S.z.v; if (S.z.v <= 0 && S.z.d < 0) { S.z.v = S.z.c = 0; S.z.d = 0; A.saut = 0; S.z.f = 3; P.coup('bz', -.5); P.coup('ventre', 7); } } P.pas(dt); };
    A.pas = (dt) => { A.avancer(dt); A.corpsPas(dt); };
    P.surPas = (e, nv) => { if (nv > .03) A.bruit('pas', { v: .5 + nv }); };
    A.occ = () => { const t = P.os('tete').p, r = P.os('torse').p, b = P.os('bassin').p, q = [[...b, .20], [...r, .17], [t[0], t[1], t[2] + .07, .15]]; for (const c of ['p', 'm']) { const f = P.pieds[c]; q.push(P.assis ? [...P.os('pied' + c).p, .07] : [f.pos[0], f.pos[1] - .03, .015 + f.lev, .088]); } return q; };
    A.centre = () => { const b = P.os('torse').p; return [b[0], b[1], b[2] + .03]; };
    return A;
  };
})();
