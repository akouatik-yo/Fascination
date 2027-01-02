/* cabine · le convoi : on emprunte un instant le train du joueur pour le mener là où l'on veut (sous nos pieds entre les rails,
   dans la malle et retour). Le monde du grenier n'est pas touché : le train est mis en pause, puis reprend exactement où il était.
   Et la bretelle de la malle : des rails posés à la main, du réseau jusqu'à la voûte de pierre. */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, GR = R.GR, PI = Math.PI;
  const C = CB.convoi = { actif: null, bretelle: null };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), long = (a) => Math.hypot(a[0], a[1], a[2]), unite = (a) => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* un chemin : des points, et l'abscisse de chacun */
  C.chemin = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + long(sub(pts[i], pts[i - 1]))); return { pts, s, L: s[s.length - 1] }; };
  C.en = (ch, u) => {
    const p = ch.pts, s = ch.s; let i = 1; if (u <= 0) i = 1; else if (u >= ch.L) i = p.length - 1; else { let a = 0, b = p.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= u) a = m; else b = m; } i = b; }
    const t = unite(sub(p[i], p[i - 1])); return { p: add(p[i - 1], t, u - s[i - 1]), t };
  };

  /* la bretelle : du point de la voie le mieux placé jusqu'au fond de la malle, par une courbe douce qui ne traverse rien */
  C.raccorder = (D, porte, boite) => {
    const m = [porte.x + 3, porte.y + .8, porte.z], fond = [porte.x - 110, porte.y + .8, porte.z], cand = [];
    for (const v of D.voies) for (let i = 2; i < v.pts.length - 2; i++) {
      const j = v.pts[i], t = unite(sub(v.pts[i + 2], v.pts[i - 2])), s = t[0] > 0 ? -1 : 1, but = [t[0] * s, t[1] * s, t[2] * s], d = long(sub(j, m));
      if (j[0] < m[0] + 10 || d > 200 || Math.abs(j[1] - m[1]) > 6) continue;
      cand.push({ v, i, j, sens: s, but, note: d + (1 + but[0]) * 30 + Math.abs(j[2] - m[2]) * .3 });
    }
    cand.sort((a, b) => a.note - b.note);
    const courbe = (a, ta, b, tb) => { const k = long(sub(b, a)) * .42, c1 = add(a, ta, k), c2 = add(b, tb, -k), pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40, v = 1 - u, q = [0, 1, 2].map((n) => v * v * v * a[n] + 3 * v * v * u * c1[n] + 3 * v * u * u * c2[n] + u * u * u * b[n]); pts.push(q); } return pts; };
    const encombre = (pts) => pts.reduce((n, p, i) => n + (i > 4 && D.objets.some((o) => !/tunnel|portail|treteau|arche/.test(o.modele) && p[0] > o.boite.min[0] - 2 && p[0] < o.boite.max[0] + 2 && p[2] > o.boite.min[2] - 2 && p[2] < o.boite.max[2] + 2 && o.boite.max[1] - o.boite.min[1] > 2) ? 1 : 0) + (D.sol(p[0], p[2]) > p[1] + 1.2 ? 1 : 0), 0);
    let mieux = null, n = 1e9;
    for (const c of cand.slice(0, 60)) { const pts = courbe(c.j, c.but, m, [-1, 0, 0]), e = encombre(pts); if (e < n) { n = e; mieux = Object.assign(c, { pts }); } if (!e) break; }
    /* pas de voie à portée : une petite voie d'attente devant la malle */
    if (!mieux) mieux = { pts: [[m[0] + 40, m[1], m[2]], [m[0] + 20, m[1], m[2]], m], seule: true };
    const avant = [];
    if (!mieux.seule) { const p = mieux.v.pts; let l = 0; for (let i = mieux.i - mieux.sens; i >= 0 && i < p.length && l < 110; i -= mieux.sens) { l += long(sub(p[i], avant[0] || mieux.j)); avant.unshift(p[i]); } }
    else avant.push([m[0] + 150, m[1], m[2]]);
    const chemin = C.chemin([...avant, ...mieux.pts, fond]);
    C.bretelle = { chemin, jonction: C.chemin([...avant, mieux.pts[0]]).L, bouche: C.chemin([...avant, ...mieux.pts]).L, pts: mieux.pts, seule: !!mieux.seule, encombre: n };
    return C.bretelle;
  };
  /* les rails de la bretelle : laiton sur allumettes, posés à la main (pas tout à fait droits) */
  C.rails = () => {
    const b = C.bretelle, f = GR.forme(), h = GR.hasard(5), ch = C.chemin(b.pts.concat([[b.pts[b.pts.length - 1][0] - 7, b.pts[b.pts.length - 1][1], b.pts[b.pts.length - 1][2]]]));
    const cote = [[], []];
    for (let u = 0; u <= ch.L; u += 2.2) {
      const q = C.en(ch, u), nx = -q.t[2], nz = q.t[0], j = (h() - .5) * .5, y = q.p[1] - .9;
      f.barre([q.p[0] - nx * (2.4 + j), y, q.p[2] - nz * (2.4 + j)], [q.p[0] + nx * (2.4 - j), y, q.p[2] + nz * (2.4 - j)], .34, { cotes: 4, couleur: h() < .5 ? '#e2c08a' : '#cda472', trait: false });
      if (h() < .16) f.sphere(.52, { x: q.p[0] + nx * (2.5 - j), y: y + .05, z: q.p[2] + nz * (2.5 - j), couleur: '#b8342a' });
      for (const [k, s] of [[0, -1.2], [1, 1.2]]) cote[k].push([q.p[0] + nx * s, q.p[1] - .32, q.p[2] + nz * s]);
    }
    for (const c of cote) if (c.length > 1) f.tube(c, .26, { cotes: 6, couleur: '#e0b354', brille: .9 });
    return f.fin();
  };

  /* lancer : { id, chemin, phases:[{de, a, v} | {attendre}], pas (entre véhicules), cache(u) → le véhicule est hors de vue } */
  C.lancer = (Rm, o) => {
    C.arreter(Rm);
    const t = Rm.trains[o.id]; if (!t || !t.vehicules.length) return null;
    Rm.arreter(o.id, 1e6);
    return (C.actif = Object.assign({ i: 0, u: o.phases[0].de, t: 0, ech: 14.5 }, o));
  };
  C.arreter = (Rm) => { const a = C.actif; if (!a) return; C.actif = null; Rm.arreter(a.id, .05); if (a.fini) a.fini(); };
  /* à appeler après la marche du grenier et avant que le rendu ne pose les trains */
  C.image = (Rm, dt) => {
    const a = C.actif; if (!a) return;
    /* un autre train ne vient pas se mettre sous notre nez pendant la manœuvre */
    if (a.oeil) for (const id in Rm.trains) if (id !== a.id) for (const v of Rm.trains[id].vehicules) if (Math.hypot(v.x - a.oeil[0], v.z - a.oeil[2]) < a.garde) v.etat = 'range';
    const t = Rm.trains[a.id]; if (!t) { C.actif = null; return; }
    const ph = a.phases[a.i]; let du = 0;
    if (ph.attendre != null) { a.t += dt; if (a.t >= ph.attendre) { a.t = 0; a.i++; if (ph.apres) ph.apres(); } }
    else { const s = Math.sign(ph.a - ph.de) || 1; du = s * ph.v * dt; a.u += du; if ((a.u - ph.a) * s >= 0) { a.u = ph.a; a.i++; if (ph.apres) ph.apres(); } }
    if (a.i >= a.phases.length) { if (a.boucle) { a.i = 0; a.u = a.phases[0].de; } else return C.arreter(Rm); }
    else if (ph.attendre != null && a.phases[a.i].de != null) a.u = a.phases[a.i].de;
    t.vehicules.forEach((v, i) => {
      const u = a.u - i * a.ech, q = C.en(a.chemin, u), y = Math.atan2(-q.t[2], q.t[0]);
      v.x = q.p[0]; v.y = q.p[1]; v.z = q.p[2]; v.q = [0, Math.sin(y / 2), 0, Math.cos(y / 2)]; v.roues = (v.roues || 0) + du; v.penche = 0; v.pendu = 0; v.ech = 1;
      v.etat = a.cache && a.cache(u, q.p) ? 'range' : 'rail';
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
