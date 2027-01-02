/* cabine · les points de vue du petit monde, calculés d'après ce que le joueur a construit (gare, voies, maisons, relief, eau).
   Sans three ni DOM : tout s'essaie dans Node (essais.mjs). Unités : centimètres.
   Entrée : { objets:[{id,modele,x,y,z,ry,boite:{min,max} (monde)}], semis?:[{min,max}] (grandes touffes), voies:[{pts:[[x,y,z]…]}], sol(x,z), eau(x,z)→niveau|null, table:{x0,x1,z0,z1,y}, porte:{x,y,z}, tunnel:{x,y,z} }
   Sortie : [{ id, nom, oeil:[x,y,z], regard:[x,y,z], champ, pied:[x,y,z] }] */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {};
  const H = 3.8; /* l'œil d'un habitant : un voyageur de carton mesure 4 cm */
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
  const long = (a) => Math.hypot(a[0], a[1], a[2]), unite = (a) => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const RE = {
    gare: /gare/, maison: /maison|boulangerie|chalet|immeuble|ferme|moulin|chateau|auberge|mairie|ecole/, haut: /clocher|chateau|moulin|phare|grue|arbre|sapin|peuplier|saule/,
    passage: /passage/, herbe: /fleur|champ|buisson|herbe|potager/, tunnel: /tunnel/
  };
  /* distance d'entrée d'un rayon dans une boîte, ou Infinity */
  function boite(o, d, b, gonfle) {
    let t0 = 0, t1 = 1e9;
    for (let k = 0; k < 3; k++) {
      const a = b.min[k] - gonfle, c = b.max[k] + gonfle;
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < a || o[k] > c) return Infinity; continue; }
      let u = (a - o[k]) / d[k], v = (c - o[k]) / d[k]; if (u > v) { const w = u; u = v; v = w; }
      if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return Infinity;
    }
    return t0;
  }
  CB.vues = function (S) {
    const T = S.table, Y = T.y, sol = S.sol || (() => Y), eau = S.eau || (() => null);
    const dedans = (p, m = 1) => p[0] > T.x0 + m && p[0] < T.x1 - m && p[2] > T.z0 + m && p[2] < T.z1 - m;
    const solides = S.objets.filter((o) => o.boite && o.boite.max[1] - o.boite.min[1] > 1.4);
    const voie = []; for (const v of S.voies) for (let i = 0; i < v.pts.length; i++) { const a = v.pts[i], b = v.pts[Math.min(v.pts.length - 1, i + 1)], c = v.pts[Math.max(0, i - 1)]; if (dedans(a, 0)) voie.push({ p: a, t: unite(sub(b, c)) }); }
    const presVoie = (p, r) => voie.some((q) => Math.hypot(q.p[0] - p[0], q.p[2] - p[2]) < r && p[1] > q.p[1] - 5 && p[1] < q.p[1] + 8);
    const dansSolide = (p, m) => solides.some((o) => p[0] > o.boite.min[0] - m && p[0] < o.boite.max[0] + m && p[1] > o.boite.min[1] - m && p[1] < o.boite.max[1] + m && p[2] > o.boite.min[2] - m && p[2] < o.boite.max[2] + m);
    /* première chose touchée le long d'un rayon (distance), hors `sauf` */
    const touche = (o, d, loin, sauf) => {
      let m = loin;
      for (const q of solides) { if (q === sauf) continue; const t = boite(o, d, q.boite, 0); if (t < m) m = t; }
      for (let t = .4; t < m; t += t < 8 ? .4 : 1.5) { const p = add(o, d, t); if (dedans(p, 0) && p[1] < sol(p[0], p[2]) - .05) return t; }
      return m;
    };
    const voit = (o, c, sauf) => { const v = sub(c, o), l = long(v); return touche(o, unite(v), l - .8, sauf) >= l - .8 - 1e-6; };
    /* composition : l'œil libre, rien devant lui, le sujet en vue */
    function juger(oeil, regard, champ, o) {
      o = o || {};
      if (oeil[1] < (dedans(oeil, 0) ? sol(oeil[0], oeil[2]) + 1.2 : Y + .8)) return -1;
      if (dansSolide(oeil, .7)) return -1;
      if (dedans(oeil, 0)) { const w = eau(oeil[0], oeil[2]); if (w != null && oeil[1] < w + 1.2) return -1; }
      const f = unite(sub(regard, oeil)), dr = unite([-f[2], 0, f[0]]), h = [dr[1] * f[2] - dr[2] * f[1], dr[2] * f[0] - dr[0] * f[2], dr[0] * f[1] - dr[1] * f[0]];
      const ty = Math.tan(champ * Math.PI / 360), tx = ty * 2;
      const pres = o.pres || 6; let libre = 0, n = 0;
      /* les grandes touffes semées par le grenier : pas une sous le nez */
      const herbes = (S.semis || []).filter((q) => Math.hypot((q.min[0] + q.max[0]) / 2 - oeil[0], (q.min[2] + q.max[2]) / 2 - oeil[2]) < 9);
      if (herbes.length) for (const u of [-.6, -.3, 0, .3, .6]) for (const v of [-.6, -.3, 0]) { const d = unite(add(add(f, dr, u * tx), h, v * ty)); if (herbes.some((q) => boite(oeil, d, q, .1) < 7)) return -1; }
      for (const u of [-.75, -.35, 0, .35, .75]) for (const v of [-.4, 0, .4]) {
        const d = unite(add(add(f, dr, u * tx), h, v * ty)), t = touche(oeil, d, 30, o.sauf);
        if (t < pres * .45 && v >= 0) return -1;
        if (t < pres && Math.abs(u) < .4 && v >= 0) return -1;
        /* la voie n'est pas un objet : là où elle n'est pas le sujet, elle ne doit pas barrer le premier plan */
        if (o.sansVoie && Math.abs(u) < .4) for (let k = 2; k < 14; k += 2) if (presVoie(add(oeil, d, k), 3)) return -1;
        libre += Math.min(t, 30) / 30; n++;
      }
      let vus = 0, tous = 0;
      for (const p of o.sujet || [regard]) { tous++; if (voit(oeil, p, o.cible || o.sauf)) vus++; }
      if (o.sujet && vus < Math.max(1, tous * .4)) return -1;
      /* de quoi regarder : ce qui est bâti dans le cadre, ni trop près ni trop loin */
      let vie = 0; const af = Math.atan2(f[0], f[2]);
      for (const q of solides) { const dx = (q.boite.min[0] + q.boite.max[0]) / 2 - oeil[0], dz = (q.boite.min[2] + q.boite.max[2]) / 2 - oeil[2], l = Math.hypot(dx, dz), da = Math.atan2(Math.sin(Math.atan2(dx, dz) - af), Math.cos(Math.atan2(dx, dz) - af)); if (l > 9 && l < 70 && Math.abs(da) < Math.atan(tx) * .85) vie += RE.maison.test(q.modele) || RE.gare.test(q.modele) || /clocher/.test(q.modele) ? 2 : 1; }
      if (o.vie && vie < o.vie) return -1;
      /* pas plus d'un cinquième de l'image pris par un volume proche (sauf le sujet) */
      let masse = 0;
      for (const u of [-.92, -.62, -.31, 0, .31, .62, .92]) for (const v of [-.62, 0, .45]) {
        const d = unite(add(add(f, dr, u * tx), h, v * ty));
        if (S.objets.some((q) => q !== o.sauf && q !== o.cible && q.boite && q.boite.max[1] - q.boite.min[1] > .7 && boite(oeil, d, q.boite, 0) < 11)) masse++;
      }
      if (masse > (o.masseMax || 4)) return -1;
      return vus / tous * 2 - masse / 8 + libre / n + Math.min(vie, 12) / 12 * 1.1;
    }
    const sortie = [], ajouter = (id, nom, c, champ) => {
      if (!c) return false;
      if (sortie.some((v) => long(sub(v.oeil, c.oeil)) < 7)) return false;
      const pied = [c.oeil[0], dedans(c.oeil, 0) ? sol(c.oeil[0], c.oeil[2]) : Y, c.oeil[2]];
      sortie.push({ id, nom, oeil: c.oeil, regard: c.regard, champ: c.champ || champ || 50, pied });
      return true;
    };
    /* parmi des candidats { oeil, regard, sujet?, sauf?, plus? }, le mieux composé */
    const choisir = (cands, champ = 50) => {
      let m = null, s = 0, essais = 0;
      for (const c of cands) {
        if (sortie.some((v) => long(sub(v.oeil, c.oeil)) < 7)) continue;
        const n = juger(c.oeil, c.regard, c.champ || champ, c); if (n < 0) continue;
        if (n + (c.plus || 0) > s) { s = n + (c.plus || 0); m = c; }
        if (++essais > 40) break;
      }
      return m;
    };
    const centre = (o) => [(o.boite.min[0] + o.boite.max[0]) / 2, (o.boite.min[1] + o.boite.max[1]) / 2, (o.boite.min[2] + o.boite.max[2]) / 2];
    const points = (o) => { const c = centre(o), b = o.boite; return [c, [c[0], b.max[1] - 1, c[2]], [b.min[0] + 1, c[1], c[2]], [b.max[0] - 1, c[1], c[2]], [c[0], c[1], b.max[2] - 1]]; };
    const auSol = (x, z, h = H) => [x, (dedans([x, 0, z], 0) ? sol(x, z) : Y) + h, z];
    /* des places autour d'un point : anneaux de rayon r, à hauteur h du sol */
    const autour = (c, rayons, h, faire, depart = 0) => { const L = []; for (const r of rayons) for (let i = 0; i < 12; i++) { const a = depart + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 6, p = auSol(c[0] + Math.sin(a) * r, c[2] + Math.cos(a) * r, h); if (dedans(p, 1.5) && !presVoie(p, 4.6) && eau(p[0], p[2]) == null) L.push(faire(p, a)); } return L; };
    const face = (o) => (o.ry || 0); /* les façades regardent +z local */
    const liste = (re) => solides.filter((o) => re.test(o.modele)).sort((a, b) => (b.boite.max[0] - b.boite.min[0]) * (b.boite.max[1] - b.boite.min[1]) - (a.boite.max[0] - a.boite.min[0]) * (a.boite.max[1] - a.boite.min[1]));
    const gares = liste(RE.gare), gare = gares[0], maisons = liste(RE.maison), hauts = liste(RE.haut).sort((a, b) => b.boite.max[1] - a.boite.max[1]);
    const bati = [...gares, ...maisons, ...liste(/clocher/)];
    const village = bati.length ? bati.reduce((s, o) => add(s, centre(o), 1 / bati.length), [0, 0, 0]) : [0, Y + 6, 0];
    const hautVillage = [village[0], Y + 7, village[2]];

    /* 1. au pied de la gare : c'est là qu'on ressort */
    if (gare) { const c = centre(gare); ajouter('gare', 'Au pied de la gare', choisir(autour(c, [24, 30, 18].map((r) => r + Math.max(gare.boite.max[0] - gare.boite.min[0], gare.boite.max[2] - gare.boite.min[2]) / 2), H, (p) => ({ oeil: p, regard: [c[0], p[1] + 2.5, c[2]], sujet: [...points(gare), [c[0], gare.boite.max[1] - .5, c[2]]], cible: gare, pres: 14, plus: Math.cos(Math.atan2(p[0] - c[0], p[2] - c[2]) - face(gare)) * .5 }), face(gare) + .45))); }
    /* 2. sur le quai, au ras de la voie */
    {
      const vers = gare ? centre(gare) : [0, Y, 0];
      const pres = voie.slice().sort((a, b) => Math.hypot(a.p[0] - vers[0], a.p[2] - vers[2]) - Math.hypot(b.p[0] - vers[0], b.p[2] - vers[2])).slice(0, 24);
      const L = []; for (const q of pres) { const n = [-q.t[2], 0, q.t[0]]; for (const k of [5, -5, 7, -7]) for (const s of [1, -1]) { const p = auSol(q.p[0] + n[0] * k - q.t[0] * s * 10, q.p[2] + n[2] * k - q.t[2] * s * 10, 3.4); p[1] = Math.max(p[1], q.p[1] + 2.6); if (dedans(p, 1.5)) L.push({ oeil: p, regard: [q.p[0] + q.t[0] * s * 6, q.p[1] + 2.5, q.p[2] + q.t[2] * s * 6], sujet: [add(q.p, [0, 1.5, 0]), add(q.p, [0, 4, 0])], plus: gare && Math.hypot(q.p[0] - vers[0], q.p[2] - vers[2]) < 24 ? .3 : 0 }); } }
      ajouter('quai', 'Sur le quai', choisir(L));
    }
    /* 3. sur le toit de la gare (ou de la plus grande maison) */
    {
      const o = gare || maisons[0];
      if (o) { const b = o.boite, c = centre(o), L = []; for (const [dx, dz] of [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [0, 0]]) { const p = [c[0] + dx * ((b.max[0] - b.min[0]) / 2 - 1), b.max[1] + 2.6, c[2] + dz * ((b.max[2] - b.min[2]) / 2 - 1)]; const but = dx || dz ? [c[0] + dx * 45, Y + 2, c[2] + dz * 45] : [village[0], Y + 2, village[2] + 20]; L.push({ oeil: p, regard: but, sauf: o, plus: dz > 0 ? .4 : 0, pres: 4 }); } ajouter('toit', 'Sur le toit de la gare', choisir(L, 54), 54); }
    }
    /* 4. sous le pont (là où la voie est haute au-dessus du sol) */
    {
      const ponts = voie.map((q) => ({ q, h: q.p[1] - sol(q.p[0], q.p[2]) })).filter((a) => a.h > 5).sort((a, b) => b.h - a.h);
      const L = []; for (const { q, h } of ponts.slice(0, 30)) { const n = [-q.t[2], 0, q.t[0]]; for (const k of [12, -12, 17, -17]) for (const g of [0, 7, -7]) { const p = auSol(q.p[0] + n[0] * k + q.t[0] * g, q.p[2] + n[2] * k + q.t[2] * g, 2.6); if (dedans(p, 1.5) && !presVoie(p, 3)) L.push({ oeil: p, regard: [q.p[0], q.p[1] - h * .4, q.p[2]], sujet: [add(q.p, [0, 1, 0]), add(q.p, q.t, 6)], champ: 58 }); } }
      ajouter('viaduc', 'Sous le viaduc', choisir(L, 58), 58);
    }
    /* 5. au bord de l'eau */
    {
      const eaux = []; for (let x = T.x0 + 3; x < T.x1 - 3; x += 4) for (let z = T.z0 + 3; z < T.z1 - 3; z += 4) if (eau(x, z) != null) eaux.push([x, eau(x, z), z]);
      const L = []; if (eaux.length) { const pas = Math.max(1, eaux.length / 20 | 0); for (let i = 0; i < eaux.length; i += pas) { const w = eaux[i]; L.push(...autour(w, [9, 13, 18, 24], 3.2, (p) => ({ sansVoie: true, oeil: p, regard: [w[0] * 1.6 - p[0] * .6, w[1] + 1, w[2] * 1.6 - p[2] * .6], sujet: [w], plus: Math.max(0, 1 - Math.hypot(p[0] - village[0], p[2] - village[2]) / 80) * .3 }))); if (L.length > 300) break; } }
      ajouter('eau', 'Au bord de l’eau', choisir(L));
    }
    /* 6 et 7. à la fenêtre de deux maisons */
    {
      let n = 0;
      for (const o of maisons) {
        const b = o.boite, c = centre(o), L = [];
        for (const a of [face(o), face(o) + Math.PI / 2, face(o) - Math.PI / 2, face(o) + Math.PI]) for (const k of [1.2, 2.5, 4]) { const ex = (b.max[0] - b.min[0]) / 2, ez = (b.max[2] - b.min[2]) / 2, dm = Math.min(ex / (Math.abs(Math.sin(a)) + 1e-6), ez / (Math.abs(Math.cos(a)) + 1e-6)) + k, p = [c[0] + Math.sin(a) * dm, b.min[1] + (b.max[1] - b.min[1]) * .52, c[2] + Math.cos(a) * dm]; L.push({ oeil: p, regard: [p[0] + Math.sin(a) * 30, p[1] - 5, p[2] + Math.cos(a) * 30], sujet: [[p[0] + Math.sin(a) * 18, p[1] - 4, p[2] + Math.cos(a) * 18]], pres: 7, vie: 3, plus: a === face(o) ? .4 : 0 }); }
        if (ajouter('fenetre' + n, 'À la fenêtre', choisir(L, 52), 52) && ++n === 2) break;
      }
    }
    /* 8. dans l'herbe : un coin dégagé (la jungle et ses bêtes y pousseront), le village au loin par-dessus les brins */
    {
      const L = [], degage = (p) => !solides.some((q) => Math.hypot(Math.max(q.boite.min[0] - p[0], 0, p[0] - q.boite.max[0]), Math.max(q.boite.min[2] - p[2], 0, p[2] - q.boite.max[2])) < 10);
      for (const r of [34, 44, 26, 54, 66]) L.push(...autour(village, [r], 1.7, (p) => ({ oeil: p, regard: [village[0], p[1] + r * .2, village[2]], pres: 13, sansVoie: true, champ: 56, plus: degage(p) ? 1 : 0 }), .9));
      ajouter('herbe', 'Dans l’herbe', choisir(L, 56), 56);
    }
    /* 9. au passage à niveau : la voie au ras du sol, le train passe énorme */
    {
      const pn = liste(RE.passage)[0] || S.objets.find((o) => RE.passage.test(o.modele));
      const bas = voie.filter((q) => Math.abs(q.p[1] - sol(q.p[0], q.p[2])) < 2.5 && Math.abs(q.t[1]) < .1);
      if (pn) bas.sort((a, b) => Math.hypot(a.p[0] - pn.x, a.p[2] - pn.z) - Math.hypot(b.p[0] - pn.x, b.p[2] - pn.z));
      const L = []; const pas = pn ? 1 : Math.max(1, bas.length / 60 | 0);
      for (let i = 0; i < bas.length && L.length < 120; i += pas) { const q = bas[i], n = [-q.t[2], 0, q.t[0]]; for (const k of [6, -6, 7.5, -7.5]) { const p = auSol(q.p[0] + n[0] * k, q.p[2] + n[2] * k, 2.4); if (dedans(p, 1.5) && !presVoie(p, 4)) L.push({ oeil: p, regard: [q.p[0] + q.t[0] * 3, q.p[1] + 2.8, q.p[2] + q.t[2] * 3], sujet: [add(q.p, [0, 2, 0]), add(q.p, [0, 5, 0])], pres: 4.5, champ: 62, plus: pn && i < 4 ? .6 : 0 }); } }
      ajouter('passage', 'Au passage à niveau', choisir(L, 62), 62);
    }
    /* 10. entre les rails, la voie file devant (et le train arrive) */
    {
      const L = []; const pas = Math.max(1, voie.length / 50 | 0);
      for (let i = 0; i < voie.length; i += pas) { const q = voie[i], a = voie[i + 8]; if (!a || Math.abs(q.t[1]) > .15 || long(sub(a.p, q.p)) > 40) continue; L.push({ oeil: add(q.p, [0, .6, 0]), voie: q.p, regard: add(a.p, [0, 2.1, 0]), sujet: [add(a.p, [0, 1.6, 0]), add(voie[i + 4].p, [0, 1.4, 0])], pres: 4, champ: 60 }); }
      ajouter('rails', 'Entre les rails', choisir(L, 60), 60);
    }
    /* 11. le plus haut sommet du relief */
    {
      let m = null; for (let x = T.x0 + 5; x < T.x1 - 5; x += 5) for (let z = T.z0 + 5; z < T.z1 - 5; z += 5) { const y = sol(x, z); if (!m || y > m[1]) m = [x, y, z]; }
      if (m && m[1] > Y + 5) { const L = []; for (const h of [2.6, 4.5, 7]) for (let i = 0; i < 6; i++) { const p = [m[0] + (i % 3 - 1) * 3, 0, m[2] + ((i / 3 | 0) * 2 - 1) * 2]; p[1] = sol(p[0], p[2]) + h; L.push({ oeil: p, regard: [village[0], Y + 3, village[2]], sujet: [hautVillage], champ: 52 }); } ajouter('sommet', 'Au sommet', choisir(L, 52), 52); }
    }
    /* 12. la place, au milieu des maisons */
    ajouter('place', 'Sur la place', choisir(autour(village, [10, 15, 21, 28, 36], H, (p, a) => ({ oeil: p, regard: [village[0], p[1] + 2, village[2]], sujet: bati.length ? bati.slice(0, 4).map((o) => [(o.boite.min[0] + o.boite.max[0]) / 2, o.boite.max[1] + 1, (o.boite.min[2] + o.boite.max[2]) / 2]) : null }), .2)));
    /* 13. la petite porte : le bas de la cabine */
    if (S.porte) { const P = S.porte, L = []; for (const d of [20, 24, 17, 28, 14]) for (const dz of [4, -4, 8, -8, 0, 13, -13]) L.push({ sauf: null, masseMax: 2, oeil: auSol(P.x - d, P.z + dz, H), regard: [P.x, P.y + 7.5, P.z], sujet: [[P.x - 1, P.y + 4, P.z]], champ: 56 }); const c = choisir(L, 56) || { oeil: [P.x - 14, P.y + 9, P.z], regard: [P.x, P.y + 4, P.z], champ: 56 }; ajouter('porte', 'La petite porte', c, 56) || sortie.push({ id: 'porte', nom: 'La petite porte', oeil: c.oeil, regard: c.regard, champ: 56, pied: auSol(c.oeil[0], c.oeil[2], 0) }); }
    /* 14. le tunnel par où le train quittera la table */
    if (S.tunnel) { const P = S.tunnel, L = []; for (const d of [16, 22, 28]) for (const dz of [0, 7, -7, 13, -13, 19, -19]) if (!presVoie(auSol(P.x + d, P.z + dz, H), 9)) L.push({ masseMax: 6, oeil: auSol(P.x + d, P.z + dz, H), regard: [P.x + 5, P.y + 3, P.z], sujet: [[P.x + 2, P.y + 4, P.z], [P.x + 9, P.y + 1.2, P.z]] }); ajouter('tunnel', 'Devant le grand tunnel', choisir(L) || { oeil: [P.x + 24, P.y + 40, P.z + 16], regard: [P.x + 3, P.y + 3, P.z] }); }
    /* 15 et suivants : le bord du monde, face au vide ; les coins ; et, si la table est nue, la plaine */
    {
      const bord = (x, z, dx, dz) => { const L = []; for (const g of [0, 8, -8, 16, -16, 26]) for (const r of [2.2, 5]) { const p = auSol(x - dx * r + dz * g, z - dz * r + dx * g, H), s = (village[0] - p[0]) * dz - (village[2] - p[2]) * dx >= 0 ? 1 : -1; L.push({ oeil: p, regard: [p[0] + dx * 10 + dz * s * 30, p[1] - 7, p[2] + dz * 10 - dx * s * 30], champ: 58 }); } return choisir(L, 58); };
      /* le vertige : les orteils au bord, la pièce immense en dessous */
      { const s = village[0] > 20 ? -1 : 1, L = []; for (const x of [0, -30, 30, -55, 55, -80, 80]) for (const r of [3, 5.5]) { const p = auSol(x, T.z1 - r, 7.5); L.push({ oeil: p, regard: [p[0] + s * 17, p[1] - 17, p[2] + 24], champ: 66 }); } ajouter('vide', 'Au bord de la table', choisir(L, 66) || L[0], 66); }
      const retour = (x, z) => { const L = []; for (const k of [1, .93, .86, .78]) for (const j of [1, .85, .7]) { const p = auSol(x * k, z * j, H + 1.5); L.push({ oeil: p, regard: [village[0], Y + 4, village[2]] }); } return choisir(L); };
      const reste = [['coin0', 'Le coin du devant', () => retour(T.x0 + 5, T.z1 - 5)], ['coin1', 'L’autre coin', () => retour(T.x1 - 5, T.z1 - 5)], ['fond', 'Le bord du fond', () => bord(0, T.z0, 0, -1)], ['coin2', 'Le coin du fond', () => retour(T.x0 + 5, T.z0 + 5)], ['coin3', 'Le dernier coin', () => retour(T.x1 - 5, T.z0 + 5)], ['cote', 'Le côté', () => bord(T.x0, 12, -1, 0)],
        ['plaine', 'Dans la plaine', () => choisir(autour([0, Y, 0], [6, 20, 34], H, (p, a) => ({ oeil: p, regard: [p[0] - Math.sin(a) * 30, p[1] + 1, p[2] - Math.cos(a) * 30] })))],
        ['ciel', 'Le nez au ciel', () => choisir(autour([20, Y, 20], [0, 12, 24, 40], 1.6, (p) => ({ oeil: p, regard: [p[0] - 8, p[1] + 9, p[2] - 14], champ: 62 })), 62)]];
      for (const [id, nom, f] of reste) { if (sortie.length >= 14) break; ajouter(id, nom, f()); }
    }
    return sortie;
  };
  CB.juger_boite = boite;
})(typeof window !== 'undefined' ? window : globalThis);
