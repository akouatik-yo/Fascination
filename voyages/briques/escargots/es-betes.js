/* Les sept peluches du cache-cache (les escargots sont dans es-formes, es-chair, es-acteur, es-comedie). */
(function (r) {
  'use strict';
  const CC = r.CC = r.CC || {};
  const std = (T, o) => new T.MeshStandardMaterial(o);

  /* ——— les peluches ——— */
  const ROBES = { lapin: [0xe9ddd0, 0xf2a8b0], ours: [0xb07a44, 0xe8caa0], renard: [0xd8682a, 0xf6ecdc], pieuvre: [0xb45aa0, 0xf0a8c8], chat: [0x6a6a9a, 0xe8e0f0], grenouille: [0x6aaa4a, 0xd8e890], elephant: [0x7aa0c0, 0xf0b8c0] };
  /* une boule de peluche : surface et poils courts */
  function touffe(T, ra, c, sx = 1, sy = 1, sz = 1, n = 500) {
    const g = new T.Group(), col = new T.Color(c);
    const m = new T.Mesh(new T.SphereGeometry(ra, 24, 18), std(T, { color: col, roughness: .96 })); m.scale.set(sx, sy, sz); g.add(m);
    const p = [], q = new T.Vector3(), nm = Math.round(n * Math.max(.3, ra / .09));
    const cp = [];
    for (let i = 0; i < nm; i++) { q.randomDirection(); const a = q.clone().multiplyScalar(ra * .98), b = q.clone().multiplyScalar(ra * (1.08 + Math.random() * .08)); b.x += (Math.random() - .5) * ra * .16; b.y -= Math.random() * ra * .12; p.push(a.x * sx, a.y * sy, a.z * sz, b.x * sx, b.y * sy, b.z * sz); const k = .9 + Math.random() * .6; cp.push(col.r, col.g, col.b, col.r * k, col.g * k, col.b * k); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(cp, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true })));
    return g;
  }
  /* assise sur y = 0, face vers +Z ; haute d'environ 36 cm × taille / 0,36 */
  CC.peluche = (T, espece) => {
    const [a, b] = ROBES[espece] || ROBES.ours, o = new T.Group(), corps = new T.Group(); o.add(corps);
    const mettre = (m, x, y, z, parent = corps) => { m.position.set(x, y, z); parent.add(m); return m; };
    const tete = new T.Group(); mettre(tete, 0, .235, .01);
    mettre(touffe(T, .09, a, 1, 1.12, .9), 0, .105, 0); mettre(touffe(T, .05, b, 1, 1.15, .5), 0, .1, .064);
    mettre(touffe(T, .095, a, 1.08, .95, .95), 0, 0, 0, tete);
    const noir = std(T, { color: 0x140a18, roughness: .08 }), blanc = new T.MeshBasicMaterial({ color: 0xffffff }), yeux = [];
    const gre = espece === 'grenouille';
    for (const s of [-1, 1]) {
      const e = new T.Group(); mettre(e, s * (gre ? .052 : .037), gre ? .092 : .012, gre ? .04 : .092, tete);
      if (gre) mettre(touffe(T, .032, a), 0, 0, -.012, e);
      mettre(new T.Mesh(new T.SphereGeometry(.0165, 18, 14), noir), 0, 0, gre ? .02 : 0, e); mettre(new T.Mesh(new T.SphereGeometry(.0048, 8, 6), blanc), .005, .007, gre ? .036 : .015, e); yeux.push(e);
      mettre(touffe(T, .033, a, 1, .8, 1.5), s * .07, .03, .06); mettre(touffe(T, .03, a, .85, 1.4, .85, 300), s * .095, .12, .035).rotation.z = s * .5;
      const joue = new T.Mesh(new T.CircleGeometry(.014, 16), new T.MeshBasicMaterial({ color: 0xff7090, transparent: true, opacity: .4, depthWrite: false })); mettre(joue, s * .06, -.02, .096, tete); joue.rotation.y = s * .55;
      if (espece === 'lapin') { const k = new T.Group(); mettre(k, s * .038, .072, -.01, tete); k.rotation.z = -s * (s < 0 ? .12 : .5); mettre(touffe(T, .027, a, 1, 3.1, .6), 0, .075, 0, k); mettre(touffe(T, .015, b, 1, 4, .4, 150), 0, .075, .014, k); }
      if (espece === 'ours') { mettre(touffe(T, .035, a, 1, 1, .6), s * .07, .075, -.01, tete); mettre(touffe(T, .019, b, 1, 1, .5), s * .07, .075, .012, tete); }
      if (espece === 'renard' || espece === 'chat') { const k = new T.Mesh(new T.ConeGeometry(.04, .085, 16), std(T, { color: a, roughness: .95 })); mettre(k, s * .058, .096, -.005, tete); k.rotation.z = -s * .4; const d = new T.Mesh(new T.ConeGeometry(.02, .048, 12), std(T, { color: b, roughness: .95 })); mettre(d, s * .056, .09, .024, tete); d.rotation.z = -s * .4; }
      if (espece === 'elephant') { mettre(touffe(T, .066, a, 1, 1.1, .22), s * .13, .01, -.01, tete).rotation.y = -s * .35; mettre(touffe(T, .044, b, 1, 1.1, .16, 200), s * .128, .01, .008, tete).rotation.y = -s * .35; }
    }
    if (espece === 'elephant') for (let i = 0; i < 6; i++) mettre(touffe(T, .03 - i * .0028, a, 1, 1, 1, 200), 0, -.022 - i * .022, .095 + i * .012 + (i > 3 ? (i - 3) * .012 : 0), tete);
    else if (espece === 'grenouille') { const m = new T.Mesh(new T.TorusGeometry(.044, .0032, 6, 30, 2.2), noir); mettre(m, 0, .012, .094, tete); m.rotation.z = -2.67; }
    else {
      if (espece !== 'pieuvre') mettre(touffe(T, .042, b, 1.2, .8, .7), 0, -.03, .074, tete);
      mettre(new T.Mesh(new T.SphereGeometry(.012, 12, 10), std(T, { color: espece === 'lapin' || espece === 'chat' ? 0xe0708a : 0x2a1418, roughness: .3 })), 0, -.018, espece === 'pieuvre' ? .094 : .106, tete);
      const s = new T.Mesh(new T.TorusGeometry(.014, .0024, 6, 16, 2.4), noir); mettre(s, 0, -.032, espece === 'pieuvre' ? .092 : .105, tete); s.rotation.z = -2.77;
    }
    if (espece === 'pieuvre') for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) { const t = -2.2 + i * .74; mettre(touffe(T, .032 - k * .005, k % 2 ? b : a, 1, .8, 1, 150), Math.sin(t) * (.08 + k * .034), .03 - k * .005, Math.cos(t) * (.08 + k * .034)); }
    if (espece === 'renard' || espece === 'chat') for (let k = 0; k < 5; k++) mettre(touffe(T, .03 + (espece === 'renard' ? .018 * Math.sin(k * .75) : 0), k === 4 ? b : a, 1, 1, 1, 220), .09 + Math.sin(k * .55) * .075, .035 + k * k * .008, -.06 + k * .012);
    /* le nœud au cou, et la couture */
    for (const s of [-1, 1]) { const n = new T.Mesh(new T.ConeGeometry(.022, .045, 12), std(T, { color: 0xc8243c, roughness: .5 })); mettre(n, s * .024, .168, .086); n.rotation.z = s * 1.5708; }
    mettre(new T.Mesh(new T.SphereGeometry(.012, 12, 10), std(T, { color: 0xe8b84a, metalness: .7, roughness: .3 })), 0, .168, .092);
    o.userData = { corps, tete, yeux };
    return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);
