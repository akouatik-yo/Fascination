/* De loin, dans la pièce : de minuscules silhouettes justes. Une seule maille par escargot (≈ 4 000 triangles), couleurs aux sommets, matière ordinaire de three
   (le calque JX les éclaire et les cache comme le reste). Mêmes formes que de près : rien à entretenir deux fois. */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, F = ES.formes;
  const S = (a, b, x) => F.doux(a, b, x), bruit = (x) => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };
  /* la robe en deux mots : t = tours avant l'ouverture, v = 0 base … 1 apex */
  const ROBE = {
    bourgogne: (t, v, c) => c('#a9733c', '#5f3819', .35 + .5 * bruit(Math.floor(t * 46)) * (.6 + .4 * Math.sin(v * 9))),
    petitgris: (t, v, c) => c('#a97c33', '#2b1913', S(.25, .6, bruit(Math.floor(t * 60) + Math.floor(v * 14) * 7.1) + .5 * Math.sin(v * 32))),
    jaune: (t, v, c) => c('#dcb944', '#2c130f', [[.58, .046], [.38, .05], [.20, .055], [.82, .03]].some(([a, l]) => Math.abs(v - a) < l) ? 1 : 0),
    rose: (t, v, c) => c('#d98a78', '#2c130f', Math.abs(v - .58) < .05 ? 1 : .0),
    blanche: (t, v, c) => c('#efe4d0', '#6d3a20', Math.abs((v * 8) % 1 - .5) < .17 && bruit(Math.floor(t * 30) + Math.floor(v * 8) * 3.3) > .45 ? .9 : .06)
  };
  ES.silhouette = (T, i) => {
    const d = ES.COUREURS[i], nu = ES.NUANCES[d.espece], bid = { robes: {} }, a = ES.acteur(T, {}, bid, Object.assign({ espece: d.espece }, nu), .32), E = a.etat, k = ES.CARACTERES[d.caractere];
    Object.assign(E, { leve: k.leve, etire: .25, cou: .12, queue: -.15 }); E.yeux.forEach((y, n) => { y.haut = k.haut; y.bas = k.bas; y.l = n ? 1 : .92; }); a.poser(0); const P = [], C = [], X = [], col = (h) => new T.Color(h), v = new T.Vector3();
    const pousser = (pts, ix, f) => { const o = P.length / 3; pts.forEach((p, n) => { P.push(p.x, p.y, p.z); const c = f(n); C.push(c.r, c.g, c.b); }); for (const q of ix) X.push(q + o); };
    /* le corps */
    const nu0 = 40, nv = 18, pts = [], ix = []; for (let u = 0; u <= nu0; u++) for (let w = 0; w <= nv; w++) pts.push(a.peau(Math.min(.999, u / nu0), w / nv).p); for (let u = 0; u < nu0; u++) for (let w = 0; w < nv; w++) { const q = u * (nv + 1) + w, s = q + nv + 1; ix.push(q, q + 1, s, q + 1, s + 1, s); }
    const pave = col(nu.peau.uPave), dos = col(nu.peau.uDos), fr = col(nu.peau.uFrange); pousser(pts, ix, (n) => { const w = n % (nv + 1) / nv, h = Math.min(w, 1 - w); return (h < .12 ? fr : pave).clone().lerp(dos, S(.25, .48, h) * .7).multiplyScalar(.86 + .2 * bruit(n)); });
    /* les tentacules, les yeux */
    const q = (Q, t) => { const s = 1 - t; return v.clone().addScaledVector(Q[0], s * s * s).addScaledVector(Q[1], 3 * s * s * t).addScaledVector(Q[2], 3 * s * t * t).addScaledVector(Q[3], t * t * t); };
    for (const t of a.tiges) { const Q = t.u.uQ.value, ti = t.u.uTi.value, pp = [], ii = []; for (let s = 0; s <= 7; s++) { const c = q(Q, s / 7), g = q(Q, Math.min(1, s / 7 + .02)).sub(q(Q, Math.max(0, s / 7 - .02))).normalize(), x = new T.Vector3(0, 0, 1).addScaledVector(g, -g.z).normalize(), y = new T.Vector3().crossVectors(g, x), ra = F.mix(ti.x, ti.y, s / 7) * (1 + .7 * Math.exp(-s)); for (let n = 0; n <= 7; n++) { const an = n / 7 * 6.2832; pp.push(c.clone().addScaledVector(x, Math.cos(an) * ra).addScaledVector(y, Math.sin(an) * ra)); } } for (let s = 0; s < 7; s++) for (let n = 0; n < 7; n++) { const o = s * 8 + n; ii.push(o, o + 1, o + 8, o + 1, o + 9, o + 8); } pousser(pp, ii, () => col(nu.peau.uBout));
      const R = t.oe.uLid.value.z * 1.06, G = new T.Vector3().fromArray(t.oe.uOeil.value.elements, 0), sp = new T.SphereGeometry(R, t.petit ? 6 : 14, t.petit ? 5 : 11), sa = sp.attributes.position, pt = []; for (let n = 0; n < sa.count; n++) pt.push(new T.Vector3().fromBufferAttribute(sa, n).add(t.oe.uOc0.value)); pousser(pt, sp.index.array, (n) => { const d2 = new T.Vector3().fromBufferAttribute(sa, n).normalize().dot(G); return !t.petit && d2 > .52 ? col('#0c0706') : col(nu.peau.uBout); }); sp.dispose(); }
    /* la coquille */
    const g = a.mc.geometry, gp = g.attributes.position, gu = g.attributes.uv, pc = []; for (let n = 0; n < gp.count; n++) pc.push(new T.Vector3().fromBufferAttribute(gp, n).applyMatrix4(a.coq.matrix)); const f = ROBE[d.espece]; pousser(pc, g.index.array, (n) => { const z = gu.getX(n), w = gu.getY(n); if (z > 2.5) return col(nu.levre).multiplyScalar(.8); const t = z < 1.04 ? -5.1 + 3.95 * z : -1.5 * (1 - (z - 1.1) / .9); return f(t, w, (A, B, m) => col(A).lerp(col(B), F.borne(m))); });
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('color', new T.Float32BufferAttribute(C, 3)); o.setIndex(X); o.computeVertexNormals(); o.scale(.001, .001, .001); a.oter();
    return new T.Mesh(o, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .25, side: T.DoubleSide }));
  };
  /* pour la pièce : les cinq posés sur n'importe quel chemin, en mètres. chemin(s, i) → { pos:[x,y,z], dir:[x,y,z] } ; s de 0 à ES.TOUR */
  ES.surChemin = (T, chemin, echelle = 1.5) => {
    const g = new T.Group(), betes = ES.COUREURS.map((c, i) => { const b = ES.silhouette(T, i); b.scale.setScalar(echelle); g.add(b); return b; });
    return { groupe: g, betes, maj(t = Date.now()) { for (const c of ES.etat(t).coureurs) { const p = chemin(c.s, c.i), b = betes[c.i], d = c.etat === 'demi' ? -1 : 1; b.position.set(...p.pos); b.rotation.y = Math.atan2(-p.dir[2] * d, p.dir[0] * d); } } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
