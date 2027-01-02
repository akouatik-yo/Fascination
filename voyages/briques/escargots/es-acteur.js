/* L'acteur : un escargot entier, posé par un petit état (étirement, cou, regards, paupières, retrait…). Millimètres, avant +X.
   ES.acteur(T, L, cartes, coureur) → { groupe, etat, poser(t), boules(), mailles } */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, F = ES.formes, K = ES.chair, { mix, borne, doux } = F, NB = K.NB, RAD = Math.PI / 180;
  const tige = (az, el, s = 1) => ({ l: 1, az, el, courbe: 0, haut: .92, bas: .95, rx: 0, ry: 0, pup: .5, plis: 0, serre: 0, taille: s });
  ES.repos = () => ({ onde: 1, phase: 0, etire: 0, leve: 0, cou: 0, queue: 0, rentre: 0, gonfle: 0, roulis: 0, tangage: 0, souffle: .6, sourire: .25, moue: 0, mache: 0, yeux: [tige(.42, .95), tige(-.42, .95)], petits: [tige(.5, -.25), tige(-.5, -.25)] });
  ES.acteur = (T, L, C, def, qualite = 1) => {
    const e = F.ESPECES[def.espece], ech = e.long / 98, k = Math.sqrt(ech), G = new T.Group(), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), q = (n) => Math.max(8, Math.round(n * qualite));
    const geo = (g) => F.geometrie(T, g), loin = .3, maille = (g, m) => { const o = new T.Mesh(geo(g), m); o.frustumCulled = false; G.add(o); return o; };
    const deux = (f) => { const c = [null, null], g = [() => geo(f(q)), () => geo(f((n) => Math.max(8, Math.round(n * loin))))]; return { c, de: (n) => c[n] || (c[n] = g[n]()) }; };
    const uA = Array.from({ length: NB }, () => new T.Vector4()), uB = Array.from({ length: NB }, () => new T.Vector4());
    const mCorps = K.chair(T, L, C, def.peau, 'CORPS', { uA: { value: uA }, uB: { value: uB }, uRelief: { value: .55 * ech } });
    const Gc = deux((q) => F.corps(e, q(250), q(128))), corps = new T.Mesh(Gc.de(1), mCorps); corps.frustumCulled = false; G.add(corps);
    const Gq = deux((q) => F.coquille(e, q(430), q(56))), D = F.coquilleDef(e), mCoq = K.coquille(T, L, C, C.robes[def.espece], def.levre, def.vernis), coq = new T.Group(); G.add(coq); const mc = new T.Mesh(Gq.de(1), mCoq); mc.frustumCulled = false; coq.add(mc);
    const mMant = K.chair(T, L, C, def.peau, 'MANTEAU'); const mant = new T.Mesh(geo(F.manteau(e, 44, 10)), mMant); mant.frustumCulled = false; coq.add(mant);
    const por = ES.decor ? new T.Mesh(geo(F.epiphragme(e)), ES.decor.solide(T, L, C, { c: '#d9d0bd', ro: .5, grain: 1.6, nacre: .25 })) : null; if (por) { por.frustumCulled = false; por.visible = false; coq.add(por); }
    /* le dossard de toile, et le bouton du pari */
    const gd = F.dossard(e), dos = new T.Group(), Dd = ES.decor; coq.add(dos); if (Dd) { const a = new T.Mesh(geo(gd), Dd.toile(T, L, def.toile)); a.frustumCulled = false; const c = Dd.couture(T, L, C, gd.points, def.fil, .10 * k); c.frustumCulled = false; dos.add(a, c); }
    /* son bouton à lui (son numéro), et celui qu'on lui confie en pariant */
    const coudre = (c, gr, u, v) => { if (!Dd) return null; const b = Dd.bouton(T, L, C, { c, nacre: .35 }, 12), c0 = V(...gd.pt(u, v, .55 * k)), x = V(...gd.pt(u + .05, v, .55 * k)).sub(c0).normalize(), y = V(...gd.pt(u, v + .05, .55 * k)).sub(c0), n = V().crossVectors(x, y).normalize(); if (n.dot(V(c0.x, c0.y, 0)) < 0) n.negate(); b.matrixAutoUpdate = false; b.matrix.makeBasis(x, n, V().crossVectors(x, n)).scale(V(1, 1, 1).multiplyScalar(gr * k)).setPosition(c0); dos.add(b); b.traverse((m) => { m.frustumCulled = false; }); return b; };
    const medaille = coudre(def.bouton || '#2f4a78', .22, .44, .54), pari = coudre('#c2412a', .15, .80, .22); if (pari) pari.visible = false;
    const Gt = deux((q) => F.tige(q(44), q(22))), Gp = deux((q) => F.paupiere(q(34), q(34))), Gg = deux((q) => F.globe(q(28))), gt = Gt.de(1), gp = Gp.de(1), gg = Gg.de(1); let niv = 1;
    const mk = (i, petit) => {
      const u = { uQ: { value: [V(), V(), V(), V()] }, uNb: { value: V(0, 0, 1) }, uTi: { value: new T.Vector4() } }, m = new T.Mesh(gt, K.chair(T, L, C, def.peau, 'TIGE', u)); m.frustumCulled = false; G.add(m);
      const t = { u, m, petit, i };
      const oe = { uOeil: { value: new T.Matrix3() }, uOc0: { value: V() }, uLid: { value: new T.Vector4(.9, .7, 1, 0) } };
      const p = new T.Mesh(gp, K.chair(T, L, C, def.peau, 'PAUPIERE', Object.assign({ uPied: { value: V(0, -1, 0) } }, oe))); p.frustumCulled = false; G.add(p); t.oe = oe; t.p = p;
      if (!petit) { t.gl = { uGl: { value: new T.Matrix3() }, uRg: { value: 1 } }; const g = new T.Mesh(gg, K.oeil(T, L, C, def.oeil, Object.assign(t.gl, oe))); g.frustumCulled = false; G.add(g); t.g = g; }
      return t;
    };
    const tiges = [mk(0), mk(1), mk(0, true), mk(1, true)];
    const U0 = .5, X0 = F.axe(e, U0), N = [], etat = ES.repos();
    /* un point de la peau, dans le repère de l'acteur */
    const lire = (u) => { const x = borne(u, 0, .99999) * (NB - 1), i = Math.floor(x), t = x - i, a = uA[i], b = uB[i], a2 = uA[i + 1], b2 = uB[i + 1]; return { c: V(mix(a.x, a2.x, t), mix(a.y, a2.y, t), mix(a.z, a2.z, t)), gy: mix(a.w, a2.w, t), y: mix(b.x, b2.x, t), p: mix(b.y, b2.y, t), gz: mix(b.z, b2.z, t) }; };
    const rep = (n) => { const c = Math.cos(n.y), s = Math.sin(n.y), cp = Math.cos(n.p), sp = Math.sin(n.p); return { T: V(c * cp, sp, s * cp), N: V(-c * sp, cp, -s * sp), B: V(-s, 0, c) }; };
    const peau = (u, v, dedans = 0) => { const n = lire(u), R = rep(n), s = F.section(e, u, v); return { p: n.c.clone().addScaledVector(R.T, s[0]).addScaledVector(R.N, s[1] * n.gy * (1 - dedans)).addScaledVector(R.B, s[2] * n.gz * (1 - dedans)), R }; };
    const boules = [], M4 = new T.Matrix4(), Mq = new T.Matrix4();
    const o = { medaille, pari, dos, groupe: G, etat, e, def, corps, coq, mc, mant, tiges, mCoq, peau, mats: [mCorps, mMant, ...tiges.flatMap((t) => [t.m.material, t.p.material])],
      poser(tps) {
        const E = etat, r0 = E.rentre, ser = 1 - .72 * r0;
        /* l'épine, du milieu vers la tête puis vers la queue */
        const st = (u) => (1 + E.etire * (.10 + .22 * doux(.45, .95, u)) * (1 - .6 * doux(.4, 0, u))) * ser;
        const ecrire = (i, u, x, y, z, ya, pi) => { const s = st(u), g = mix(1 / Math.sqrt(s / ser), 1, .25) * (1 + E.gonfle * .12 * doux(.5, .9, u)) * (1 - .45 * r0); uA[i].set(x, y + doux(.6, 1, r0) * 9 * k, z, g); uB[i].set(ya, pi, g * (1 + .05 * E.gonfle), s); };
        const i0 = Math.round(U0 * (NB - 1)); let x = F.axe(e, i0 / (NB - 1)) - X0, y = 0, z = 0, ya = 0, pi = 0; ecrire(i0, i0 / (NB - 1), x, y, z, ya, pi);
        for (let i = i0 + 1; i < NB; i++) { const u = i / (NB - 1), d = (F.axe(e, u) - F.axe(e, (i - 1) / (NB - 1))) * st(u), w = doux(.56, .8, u) * doux(1.02, .86, u) * 2.2 / NB; ya += E.cou * w * 2.6; pi = E.leve * (1.15 * doux(.56, .72, u) - 1.35 * doux(.76, .96, u)); x += Math.cos(ya) * Math.cos(pi) * d; z += Math.sin(ya) * Math.cos(pi) * d; y = Math.max(0, y + Math.sin(pi) * d); ecrire(i, u, x, y, z, ya, pi); }
        x = F.axe(e, i0 / (NB - 1)) - X0; z = 0; ya = 0; for (let i = i0 - 1; i >= 0; i--) { const u = i / (NB - 1), d = (F.axe(e, (i + 1) / (NB - 1)) - F.axe(e, u)) * st(u); ya += E.queue * doux(.45, .15, u) * 2.6 / NB; x -= Math.cos(ya) * d; z -= Math.sin(ya) * d; ecrire(i, u, x, 0, z, ya, 0); }
        /* la coquille, posée sur le dos ; elle balance, et descend quand on rentre */
        const R = new T.Matrix4().makeRotationY(-(.50 + E.cou * .05 - (def.pose ? def.pose[1] : 0))).multiply(Mq.makeRotationX(-(.74 + E.roulis + (def.pose ? def.pose[2] : 0)))).multiply(Mq.clone().makeRotationZ(.20 + E.tangage + (def.pose ? def.pose[0] : 0) - r0 * .12));
        if (r0 > .01) { /* pour dormir, l'ouverture se plaque au sol */ if (!o.nap) { const c = V(), pts = []; for (let n = 0; n < 24; n++) { const p = V(...F.surCoquille(e, D, 0, n / 24 * 2 * Math.PI)); pts.push(p); c.addScaledVector(p, 1 / 24); } o.nap = V(); for (let n = 0; n < 24; n++) o.nap.add(V().crossVectors(pts[n].clone().sub(c), pts[(n + 1) % 24].clone().sub(c))); o.nap.normalize(); if (o.nap.y > 0) o.nap.negate(); } const q = new T.Quaternion().setFromUnitVectors(o.nap.clone().transformDirection(R), V(0, -1, 0)); R.premultiply(Mq.clone().makeRotationFromQuaternion(new T.Quaternion().slerp(q, doux(.25, 1, r0) * .96))); }
        const ou = V(D.Rc, 0, -D.Zc).applyMatrix4(R), but = V(7 * ech + E.etire * 1.2 + (E.elan || 0) * ech, mix(13.2 * e.cou, D.a * .62, r0), .5 * k);
        if (r0 > .01) { /* elle se pose : son point le plus bas touche le sol */ if (!o.bas) { o.bas = []; const g = Gq.de(1), P = g.attributes.position; for (let n = 0; n < P.count; n += 5) o.bas.push(V().fromBufferAttribute(P, n)); } let m = 99; const q = V(); for (const p of o.bas) m = Math.min(m, q.copy(p).applyMatrix4(R).y); let li = 0; for (let n = 0; n < 12; n++) li += V(...F.surCoquille(e, D, 0, n / 12 * 2 * Math.PI)).applyMatrix4(R).y / 12; but.y = mix(but.y, mix(-m - .25, .5 * k - li, .85) + ou.y, doux(.2, 1, r0)); }
        if (por) por.visible = r0 > .9;
        coq.matrixAutoUpdate = false; coq.matrix.copy(R).setPosition(but.sub(ou)); coq.matrixWorldNeedsUpdate = true; { const m = coq.matrix.elements; for (const u of [mMant, mCoq]) u.uniforms.uYl.value.set(m[1], m[5], m[9], m[13] + r0 * 40); }
        mMant.uniforms.uVie.value.set(0, .02 + .10 * E.souffle, .02, .30); mant.visible = r0 < .9;
        /* les tentacules */
        const tete = rep(lire(.93));
        tiges.forEach((t, n) => {
          const c = t.petit ? E.petits[t.i] : E.yeux[t.i], cote = t.i ? -1 : 1, Lg = (t.petit ? e.petit : e.tent) * Math.max(.02, c.l) * (1 - r0), av = doux(.05, .8, c.l);
          const b = peau(t.petit ? .962 : .925, t.petit ? .5 - cote * .175 : .5 - cote * .092, t.petit ? .05 : .08);
          const ce = Math.cos(c.el), dir = V().addScaledVector(tete.T, ce * Math.cos(c.az)).addScaledVector(tete.N, Math.sin(c.el)).addScaledVector(tete.B, ce * Math.sin(c.az)).normalize();
          const Q = t.u.uQ.value, Re = (t.petit ? .95 * k : e.oeil * mix(.62, 1, av)) * c.taille * (1 - .8 * r0);
          const nor = V().addScaledVector(tete.N, t.petit ? -.1 : .8).addScaledVector(tete.B, cote * (t.petit ? .7 : .45)).addScaledVector(tete.T, t.petit ? .8 : .3).normalize();
          const plie = V().addScaledVector(tete.T, c.courbe * .35).addScaledVector(V(0, -1, 0), t.petit ? .12 : .05);
          Q[0].copy(b.p); Q[1].copy(b.p).addScaledVector(nor, Lg * .38); Q[3].copy(b.p).addScaledVector(dir, Lg).addScaledVector(plie, Lg); Q[2].copy(Q[3]).addScaledVector(dir, -Lg * .34).addScaledVector(plie, -Lg * .25);
          t.u.uNb.value.copy(tete.B); const gros = 1 + .35 * (1 - av); t.u.uTi.value.set((t.petit ? 1.05 : 1.75) * k * gros, (t.petit ? .62 : 1.02) * k * gros, 1, c.plis + (1 - av) * .9); t.m.material.uniforms.uTi.value = t.u.uTi.value;
          const td = V().subVectors(Q[3], Q[2]).normalize(), centre = V().copy(Q[3]).addScaledVector(td, Re * .78);
          /* l'œil : la boule suit à moitié le regard, le globe tout à fait */
          const reg = (rx, ry, f) => { const a = rx * f, h = ry * f, ch = Math.cos(h); return V().addScaledVector(tete.T, ch * Math.cos(a)).addScaledVector(V(0, 1, 0), Math.sin(h)).addScaledVector(tete.B, ch * Math.sin(a)).normalize(); };
          const base3 = (g, m) => { const H = V().crossVectors(g, V(0, 1, 0)).normalize(), U = V().crossVectors(H, g); m.set(g.x, U.x, H.x, g.y, U.y, H.y, g.z, U.z, H.z); return [g, U, H]; };
          const B3 = base3(t.petit ? reg(c.rx + c.az, c.ry + c.el, 1) : reg(c.rx - borne(c.rx * .45, -.36, .36), c.ry - borne(c.ry * .45, -.25, .25), 1), t.oe.uOeil.value), pd = td.clone().negate(); t.p.material.uniforms.uPied.value.set(pd.dot(B3[0]), pd.dot(B3[1]), pd.dot(B3[2]));
          const fe = t.petit ? 0 : mix(0, 1, doux(.12, .4, c.l)) * (1 - doux(.05, .35, r0)); t.oe.uOc0.value.copy(centre); t.oe.uLid.value.set(t.petit ? -.02 : mix(-.24, c.haut, fe), t.petit ? .03 : mix(.12, c.bas, fe), Re, c.serre);
          if (t.g) { base3(reg(c.rx, c.ry, 1), t.gl.uGl.value); t.gl.uRg.value = Re * 1.0; t.g.material.uniforms.uPup.value = c.pup; t.centre = centre; t.g.visible = r0 < .9; }
          t.m.visible = r0 < .93; t.p.visible = t.m.visible && !(t.petit && niv);
        });
        corps.visible = r0 < .985;
        for (const m of o.mats) m.uniforms.uTemps.value = E.phase; mCorps.uniforms.uOnde.value = E.onde; mCorps.uniforms.uBouche.value.set(E.sourire, E.moue, E.mache, e.cou * mix(ech, 1, .4));
      },
      /* vers où tourner l'œil i pour regarder ce point du monde → [rx, ry] */
      viser(i, P) { const d = G.worldToLocal(P.clone()).sub(tiges[i].centre).normalize(), R = rep(lire(.93)), f = V(R.T.x, 0, R.T.z).normalize(), b = R.B; return [Math.atan2(d.dot(b), d.dot(f)), Math.asin(borne(d.y, -1, 1))]; },
      /* les boules qui cachent la lumière : coquille puis corps, dans le monde */
      boules() {
        G.updateMatrixWorld(); const b = [], s = G.matrixWorld.getMaxScaleOnAxis(), pt = (v, ray) => { v.applyMatrix4(G.matrixWorld); b.push([v.x, v.y, v.z, ray * s]); };
        pt(V(.5, .5, -D.Zc * .94).applyMatrix4(coq.matrix), e.coq * .41);
        if (etat.rentre < .8) for (const u of [.16, .42, .70, .90]) { const n = lire(u), h = F.section(e, u, .5)[1]; pt(n.c.clone().add(V(0, h * .5, 0)), h * .56 + 1); }
        return b;
      },
      /* l'empreinte du pied : (x, z, demi-largeur) le long de la sole, dans le monde */
      pied(n = 6) { const b = []; for (let i = 0; i < n; i++) { const u = .03 + .94 * i / (n - 1), q = lire(u), v = q.c.clone().applyMatrix4(G.matrixWorld), s = G.matrixWorld.getMaxScaleOnAxis(); b.push([v.x, v.z, F.section(e, u, .07)[2] * q.gz * s * doux(.9, .6, etat.rentre), v.y]); } return b; },
      /* pour l'ombre, seulement ce qui se voit en ombre */
      ombrer(on) { const l = [mant, ...tiges.map((t) => t.g), ...tiges.filter((t) => t.petit).map((t) => t.p)].filter(Boolean); if (on) { o.vus = l.map((m) => m.visible); l.forEach((m) => { m.visible = false; }); } else l.forEach((m, i) => { m.visible = o.vus[i]; }); dos.visible = !on; },
      /* de loin : le même, en dix fois plus léger, et sans ses coutures */
      niveau(n) { if (n == null || n === niv) return niv; niv = n; corps.geometry = Gc.de(n); mc.geometry = Gq.de(n); for (const t of tiges) { t.m.geometry = Gt.de(n); t.p.geometry = Gp.de(n); if (t.g) t.g.geometry = Gg.de(n); } if (dos.children[1]) dos.children[1].visible = !n; return n; },
      oter() { for (const a of [Gc, Gq, Gt, Gp, Gg]) for (const g of a.c) if (g) g.dispose(); G.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); }
    };
    void M4; void boules; void N;
    /* le regard a besoin de l'orientation du groupe */
    if (dos.children[1]) dos.children[1].visible = false;
    for (const t of tiges) if (t.g) t.g.onBeforeRender = () => { t.g.material.uniforms.uMR.value.setFromMatrix4(G.matrixWorld); const s = 1 / G.matrixWorld.getMaxScaleOnAxis(); t.g.material.uniforms.uMR.value.multiplyScalar(s); t.g.material.uniformsNeedUpdate = true; };
    o.poser(0); return o;
  };
  /* les robes : peau, lèvre, yeux, dossard */
  ES.NUANCES = {
    bourgogne: { peau: { uPave: '#d6cfbf', uSillon: '#bfb29c', uDos: '#c6baa4', uSous: '#aea083', uBout: '#b8b1a2', uFrange: '#e0dac9', force: 1, mouille: .95, transp: .5 }, levre: '#eadfce', vernis: .3, toile: '#cdbf9f', fil: '#b8402c', bouton: '#2f4a78', oeil: { iris: '#7a4420', iris2: '#2a1208', blanc: '#a89a80' } },
    petitgris: { peau: { uPave: '#a09a8e', uSillon: '#625a52', uDos: '#75695f', uSous: '#937a66', uBout: '#7f7a72', uFrange: '#beb3a0', force: 1, mouille: 1, transp: .8 }, levre: '#d9cba8', vernis: .42, toile: '#5f7d8c', fil: '#e2d6b4', bouton: '#e0b23c', oeil: { iris: '#6a5228', iris2: '#1e140a', blanc: '#a59a8a' } },
    jaune: { peau: { uPave: '#b8b59b', uSillon: '#96927a', uDos: '#989479', uSous: '#b2a468', uBout: '#8a8d92', uFrange: '#d0cdb8', force: .8, mouille: 1, transp: .9 }, levre: '#3c2018', vernis: .8, toile: '#a8402f', fil: '#f0e2b8', bouton: '#2f7f6c', oeil: { iris: '#8a4522', iris2: '#2c0f08', blanc: '#9c9a84' } },
    rose: { peau: { uPave: '#c2b2a4', uSillon: '#9c8878', uDos: '#a8958a', uSous: '#a58a76', uBout: '#9c918c', uFrange: '#d8cbbf', force: .8, mouille: .95, transp: .7 }, levre: '#4a2a22', vernis: .75, toile: '#3e4f86', fil: '#e8c978', bouton: '#f0e0c8', oeil: { iris: '#6b3550', iris2: '#260c1a', blanc: '#ac988c' } },
    blanche: { peau: { uPave: '#ded6be', uSillon: '#c9bd9f', uDos: '#bdb297', uSous: '#c2b280', uBout: '#978e7f', uFrange: '#e6dfca', force: .7, mouille: .95, transp: 1 }, levre: '#d9a890', vernis: .5, toile: '#6b2f4e', fil: '#e6c26a', bouton: '#3c5fa8', oeil: { iris: '#5f4a3a', iris2: '#1a1214', blanc: '#aea690' } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
