/* insomnie · le meuble, les reliefs, les lumières, le doigt, les sons. Jeu `JX` « insomnie ».
   Repère de l'objet : centre du plan de jeu, X à droite, Y vers le haut, Z vers le joueur. La table y est inclinée de 7°. */
(function (r) {
  'use strict';
  const IN = r.IN, JX = r.JX, T3 = () => r.THREE, PENTE = 7 * Math.PI / 180;
  const N = {};   // tout ce qui a été construit

  /* ——— la caméra : cadre la portion [s0, s1] de la table, vue d'un angle `el` au-dessus de l'horizon ——— */
  const ST = Math.sin(PENTE), CT = Math.cos(PENTE);
  const monde = (x, s, h) => [x, h * CT + s * ST, h * ST - s * CT];
  IN.cadrer = (aspect, el, s0, s1, marge) => {
    const a = el * Math.PI / 180, f = [0, -Math.sin(a), -Math.cos(a)], h = [0, Math.cos(a), -Math.sin(a)], champV = 30 * Math.PI / 180, ty = Math.tan(champV / 2), tx = ty * aspect, m = marge || {};
    const pts = []; for (const x of [-0.335, 0.335]) for (const s of [s0, s1]) for (const q of [0, s > 0.6 ? 0.2 : 0.045]) pts.push(monde(x, s, q));
    const c = monde(0, (s0 + s1) / 2, 0); let d = 2, dec = 0;
    for (let i = 0; i < 14; i++) {
      const o = [0, c[1] - f[1] * d + h[1] * dec, c[2] - f[2] * d + h[2] * dec]; let ymin = 9, ymax = -9, xm = 0, z0 = 0;
      for (const p of pts) { const e = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], z = e[0] * f[0] + e[1] * f[1] + e[2] * f[2], y = (e[1] * h[1] + e[2] * h[2]) / (z * ty), u = e[0] / (z * tx); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); xm = Math.max(xm, Math.abs(u)); z0 += z / pts.length; }
      const haut = m.haut === undefined ? 0.97 : m.haut, k = Math.max((ymax - ymin) / (haut + 0.98), xm / (m.large || 0.98));
      dec += ((ymax + ymin) / 2 - (haut - 0.98) / 2) * ty * z0; d += z0 * (k - 1);
    }
    return { o: [0, c[1] - f[1] * d + h[1] * dec, c[2] - f[2] * d + h[2] * dec], f, h3: h, tx, ty };
  };
  /* les compositions essayées (voir NOTES.md) */
  IN.COMPOSITIONS = { tout: { el: 50, long: 0 }, rasante: { el: 30, long: 0 }, suit: { el: 37, long: 0.72 }, douce: { el: 40, long: 0.88 } };

  /* ——— petites aides de construction ——— */
  const mat = (couleur, rugo, metal, o) => new (T3().MeshStandardMaterial)(Object.assign({ color: couleur, roughness: rugo, metalness: metal || 0 }, o || {}));
  const mesh = (g, m, x, s, h, parent) => { const q = new (T3().Mesh)(g, m); q.position.set(x || 0, h || 0, -(s || 0)); (parent || N.table).add(q); return q; };
  const texture = (c, rep) => { const t = new (T3().CanvasTexture)(c); t.colorSpace = T3().SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T3().RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const nuee = (n, g, m) => { const q = new (T3().InstancedMesh)(g, m, n); q.frustumCulled = false; N.table.add(q); return q; };
  let M4, V3, Q4, E3, COL;
  const poser = (q, i, x, s, h, sx, sy, sz, ry) => { Q4.setFromEuler(E3.set(0, ry || 0, 0)); M4.compose(V3.set(x, h, -s), Q4, new (T3().Vector3)(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)); q.setMatrixAt(i, M4); q.instanceMatrix.needsUpdate = true; };
  const teinter = (q, i, c, k) => { q.setColorAt(i, COL.set(c).multiplyScalar(k === undefined ? 1 : k)); if (q.instanceColor) q.instanceColor.needsUpdate = true; };

  /* ——— la fonte : les pièces fixes d'un groupe, réunies par famille de matière (la couleur passe dans les sommets) ——— */
  const familles = new Map();
  function fondre(groupe, garder) {
    const T = T3(), tas = new Map(); groupe.updateMatrixWorld(true);
    const inv = groupe.matrixWorld.clone().invert(), M = new T.Matrix4();
    const marche = (o) => {
      for (const q of o.children.slice()) {
        if (garder.has(q)) continue;
        if (q.isMesh && !q.isInstancedMesh && q.material.isMeshStandardMaterial) {
          const m = q.material, cle = [m.metalness > 0.5 ? 1 : 0, Math.round(m.roughness * 4), m.emissive.getHex(), m.emissiveIntensity, m.transparent ? m.opacity : 1, m.side, m.map ? m.map.uuid : '', m.envMapIntensity, q.renderOrder].join();
          if (!tas.has(cle)) tas.set(cle, { m, ordre: q.renderOrder, l: [] });
          tas.get(cle).l.push(q); o.remove(q);
        }
        marche(q);
      }
    };
    marche(groupe);
    for (const [cle, t] of tas) {
      const P = [], Nn = [], U = [], C = [];
      for (const q of t.l) {
        let parent = q.parent; q.updateMatrix(); M.copy(q.matrix);
        for (let a = q.userData.pere; a && a !== groupe; a = a.userData.pere) { a.updateMatrix(); M.premultiply(a.matrix); }
        const g = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry.clone(); g.applyMatrix4(M);
        const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv && g.attributes.uv.array, c = q.material.color, miroir = M.determinant() < 0, nb = p.length / 3;
        for (let i = 0; i < nb; i++) { const k = miroir ? i - (i % 3) + [0, 2, 1][i % 3] : i; P.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]); Nn.push(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]); U.push(u ? u[k * 2] : 0, u ? u[k * 2 + 1] : 0); C.push(c.r, c.g, c.b); }
        g.dispose();
      }
      const g = new T.BufferGeometry(); for (const [nom, d, n] of [['position', P, 3], ['normal', Nn, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(nom, new T.Float32BufferAttribute(d, n));
      let m = familles.get(cle); if (!m) { m = t.m.clone(); m.color.set(0xffffff); m.vertexColors = true; familles.set(cle, m); }
      const q = new T.Mesh(g, m); q.renderOrder = t.ordre; groupe.add(q);
    }
  }
  /* avant de détacher, chacun se souvient de son père */
  const filiation = (o) => o.children.forEach((q) => { q.userData.pere = o; filiation(q); });

  /* ——— la construction ——— */
  function preparer(J) {
    const T = T3(); M4 = new T.Matrix4(); V3 = new T.Vector3(); Q4 = new T.Quaternion(); E3 = new T.Euler(); COL = new T.Color();
    const fond = J.options.decor && J.options.decor.fond;   // composition avec fond à part : la vraie pièce, très floue
    if (fond && J.options.composition !== 'piece') { N.fond = J.hote; J.hote.style.backgroundImage = 'url(' + fond + ')'; J.hote.style.backgroundSize = 'auto 118%'; J.hote.style.backgroundPosition = '50% 60%'; } else N.fond = null;
    const G = N.table = new T.Group(); G.rotation.x = PENTE; J.objet.add(G);
    const t = IN.TABLE, CX = t.CX, R = t.R;
    const laiton = mat(0xd8a850, 0.28, 0.95), bois = mat(0xffffff, 0.42, 0.05, { map: texture(IN.decor.bois(), [2, 1]) }), velours = mat(0x6a1830, 0.95), nuit = mat(0x1a2050, 0.9);
    /* le plateau peint, verni : il éclaire aussi un peu de lui-même */
    const peint = texture(IN.decor.plateau());
    N.plateau = mat(0xffffff, 0.32, 0, { map: peint, emissiveMap: peint, emissive: 0x334488, envMapIntensity: 0.35 });
    const pl = mesh(new T.PlaneGeometry(0.62, 1.2), N.plateau); pl.rotation.x = -Math.PI / 2;
    /* le meuble */
    for (const k of [-1, 1]) {
      mesh(new T.BoxGeometry(0.035, 0.085, 1.27), bois, k * 0.328, 0, -0.005);
      const bar = mesh(new T.CylinderGeometry(0.007, 0.007, 1.27, 10), laiton, k * 0.316, 0, 0.042); bar.rotation.x = Math.PI / 2;
      for (const s of [-0.62, 0.62]) mesh(new T.SphereGeometry(0.022, 14, 10), laiton, k * 0.328, s, 0.046);
    }
    mesh(new T.BoxGeometry(0.69, 0.085, 0.035), bois, 0, 0.622, -0.005);
    mesh(new T.BoxGeometry(0.69, 0.055, 0.04), bois, 0, -0.622, -0.022);
    const ap = mesh(new T.CylinderGeometry(0.009, 0.009, 0.62, 10), velours, 0, -0.607, 0.008); ap.rotation.z = Math.PI / 2;
    /* les coins au-dessus de l'arc : des nuages de velours bleu */
    const coin = new T.Shape(); coin.moveTo(0.31, 0.36); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; coin.lineTo(0.31 * Math.cos(a), 0.36 + 0.235 * Math.sin(a)); } coin.lineTo(0, 0.605); coin.lineTo(0.31, 0.605);
    const gc = new T.ExtrudeGeometry(coin, { depth: 0.022, bevelEnabled: false }); gc.rotateX(-Math.PI / 2);
    mesh(gc, nuit); mesh(gc, nuit).scale.x = -1; nuit.side = T.DoubleSide;
    /* les rails : tous les murs d'un coup, et leurs plots */
    const murs = t.murs.filter((m) => !['livre', 'cible', 'porte', 'butee'].includes(m.id));
    const barres = nuee(murs.length, new T.BoxGeometry(1, 1, 1), mat(0xffffff, 0.3, 0.9)), plots = nuee(murs.length * 2, new T.CylinderGeometry(1, 1.12, 1, 10), laiton);
    murs.forEach((m, i) => {
      const dx = m.bx - m.ax, dy = m.by - m.ay, L = Math.hypot(dx, dy), h = m.fronde ? 0.02 : 0.024;
      poser(barres, i, (m.ax + m.bx) / 2, (m.ay + m.by) / 2, h / 2, L, h, m.r * (m.fronde ? 2.6 : 1.7), Math.atan2(dy, dx)); teinter(barres, i, m.fronde ? 0xb02048 : 0xd8a850);
      poser(plots, i * 2, m.ax, m.ay, 0.014, m.r * 1.5, 0.03, m.r * 1.5); poser(plots, i * 2 + 1, m.bx, m.by, 0.014, m.r * 1.5, 0.03, m.r * 1.5);
    });
    N.frondes = {}; for (const k of [-1, 1]) {   // les frondes : de petits coussins triangulaires
      const s = new T.Shape(), X = (d) => CX + k * d; s.moveTo(X(0.158), -0.3); s.lineTo(X(0.158), -0.366); s.lineTo(X(0.11), -0.393);
      const g = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.003, bevelSegments: 2 }); g.rotateX(-Math.PI / 2);
      N.frondes[k < 0 ? 'g' : 'd'] = mesh(g, mat(0x8a2748, 0.75, 0, { emissive: 0xffa040, emissiveIntensity: 0 }));
    }
    /* le fronton : la façade du manoir au bout de la table, ses fenêtres suivent les chambres */
    const ardoise = mat(0x6a48b0, 0.5, 0.25, { emissive: 0x1a0c38 }), pierre = mat(0x7a5a90, 0.7, 0.05, { emissive: 0x2a1438 });
    const HF = 0.032;   // le fronton dépasse du dosseret
    const pignon = (x0, w, h0, toit, prof) => { const h = h0 + HF; mesh(new T.BoxGeometry(w, h, 0.018), pierre, x0, 0.648 + prof, h / 2 - 0.02); const s = new T.Shape(); s.moveTo(-w / 2 - 0.012, 0); s.lineTo(0, toit); s.lineTo(w / 2 + 0.012, 0); const g = new T.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }); g.translate(0, 0, -0.012); mesh(g, ardoise, x0, 0.648 + prof, h - 0.02); for (const k of [-1, 1]) { const b = mesh(new T.CylinderGeometry(0.0032, 0.0032, Math.hypot(w / 2 + 0.012, toit), 8), laiton, x0 + k * (w / 4 + 0.006), 0.634 + prof, h - 0.02 + toit / 2); b.rotation.z = k * Math.atan2(w / 2 + 0.012, toit); } mesh(new T.SphereGeometry(0.007, 10, 8), laiton, x0, 0.648 + prof, h - 0.02 + toit + 0.006); };
    pignon(0, 0.2, 0.105, 0.055, 0.004); pignon(-0.165, 0.13, 0.078, 0.04, 0); pignon(0.165, 0.13, 0.078, 0.04, 0); pignon(-0.282, 0.07, 0.125, 0.07, -0.004); pignon(0.282, 0.07, 0.1, 0.05, -0.004);
    const fa = new T.Shape(); fa.moveTo(-0.0085, -0.012); fa.lineTo(0.0085, -0.012); fa.lineTo(0.0085, 0.005); fa.absarc(0, 0.005, 0.0085, 0, Math.PI, false); fa.lineTo(-0.0085, -0.012);
    const gfa = new T.ShapeGeometry(fa, 10);
    N.FACADE = [[-0.282, 0.075], [-0.282, 0.035], [-0.195, 0.03], [-0.14, 0.03], [-0.062, 0.028], [-0.022, 0.028], [0.022, 0.028], [0.062, 0.028], [0.14, 0.03], [0.195, 0.03], [0.282, 0.055], [0.282, 0.02]];
    N.facade = nuee(N.FACADE.length, gfa, new T.MeshBasicMaterial({ toneMapped: false }));
    N.FACADE.forEach((p, i) => { poser(N.facade, i, p[0], 0.6345 - (Math.abs(p[0]) < 0.11 ? -0.004 : Math.abs(p[0]) > 0.25 ? 0.004 : 0), p[1] + HF, 1.15); teinter(N.facade, i, 0x3a5aa8); });
    const ros = mesh(new T.CircleGeometry(0.027, 32), new T.MeshBasicMaterial({ map: texture(IN.decor.rosace()), toneMapped: false }), 0, 0.6385, 0.082 + HF); N.rosaceHaute = ros;
    mesh(new T.TorusGeometry(0.029, 0.0035, 8, 32), laiton, 0, 0.638, 0.082 + HF);
    /* le grand lit, en relief sous la perte : la bille s'y enfonce */
    const drap = mat(0x7b3060, 0.95, 0, { emissive: 0x1a0812 }), coton = mat(0xf4ead6, 0.9, 0, { emissive: 0x2a2430 });
    const cx = (-0.31 + t.couloir) / 2;
    mesh(new T.CapsuleGeometry(0.02, t.couloir + 0.27, 6, 14), drap, cx, -0.6, -0.012).rotation.z = Math.PI / 2;
    N.oreillers = [-1, 1].map((k) => { const o = mesh(new T.SphereGeometry(0.03, 24, 16), mat(0xfaf0dc, 0.88, 0, { emissive: 0x332c3a }), cx + k * 0.07, -0.568, 0.008); o.scale.set(2.05, 0.6, 0.66); return o; });
    /* l'édredon qui se creuse, la couverture qui borde, la bougie qui veille */
    const maille = (nx, ns, couleur, emis) => { const g = new T.PlaneGeometry(1, 1, nx, ns); const q = new T.Mesh(g, mat(couleur, 0.92, 0, { emissive: emis, side: T.DoubleSide })); q.frustumCulled = false; G.add(q); return q; };
    N.edredon = maille(36, 8, 0xffffff, 0x000000); { const pw = texture(IN.decor.edredon()); Object.assign(N.edredon.material, { map: pw, emissiveMap: pw }); N.edredon.material.emissive.set(0x30283a); } N.couverture = maille(16, 10, 0xffffff, 0x000000); { const cv = texture(IN.decor.couverture()); Object.assign(N.couverture.material, { map: cv, emissiveMap: cv }); N.couverture.material.emissive.set(0x2c2430); } N.couverture.visible = false;
    mesh(new T.CylinderGeometry(0.008, 0.009, 0.04, 12), mat(0xfff0d0, 0.6, 0, { emissive: 0x221808 }), -0.286, -0.585, 0.028);
    mesh(new T.CylinderGeometry(0.016, 0.018, 0.007, 16), laiton, -0.286, -0.585, 0.007);
    N.flamme = mesh(new T.SphereGeometry(0.0065, 10, 8), new T.MeshBasicMaterial({ color: 0xffd070, toneMapped: false }), -0.286, -0.585, 0.057);
    N.aureole = mesh(new T.PlaneGeometry(0.11, 0.11).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texture(IN.decor.halo()), color: 0xffa040, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), -0.286, -0.585, 0.05);
    draper(0, 0, 0);
    /* les bougeoirs des coins et les clous de laiton du meuble */
    const clous = nuee(48, new T.SphereGeometry(0.0045, 8, 6), laiton); for (let i = 0; i < 48; i++) { const k = i % 2 ? 1 : -1; poser(clous, i, k * 0.3455, -0.59 + (i >> 1) * 0.052, 0.022, 1); }
    /* les oreillers */
    const plume = mat(0xf6eedc, 0.82, 0, { emissive: 0x2a2438 }), gal = mat(0xd8a850, 0.35, 0.8);
    N.batteurs = [0, 1].map((c) => {
      const k = c ? 1 : -1, grp = new T.Group(), L = 0.082, r1 = 0.014, r2 = 0.0095, s = new T.Shape();
      s.absarc(0, 0, r1 - 0.003, Math.PI / 2, Math.PI * 1.5, false); s.quadraticCurveTo(L * 0.5, -r1 * 1.25, L, -(r2 - 0.003)); s.absarc(L, 0, r2 - 0.003, -Math.PI / 2, Math.PI / 2, false); s.quadraticCurveTo(L * 0.5, r1 * 1.25, 0, r1 - 0.003);
      const g = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.0035, bevelSegments: 4, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, 0.009, 0);
      mesh(g, plume, 0, 0, 0, grp);
      mesh(new T.CylinderGeometry(0.0055, 0.0055, 0.035, 12), gal, 0, 0, 0.018, grp);
      for (const u of [0.028, 0.05]) { const q = mesh(new T.BoxGeometry(0.005, 0.0015, 0.021), mat(0x3f6fbf, 0.8), u, 0, 0.0352, grp); q.rotation.y = 0; }
      grp.position.set(CX + k * 0.108, 0, 0.458); G.add(grp); return grp;
    });
    /* les trois lampes de chevet (butoirs) */
    N.chevets = t.ronds.filter((q) => q.pop).map((q, i) => {
      const grp = new T.Group(); grp.position.set(q.x, 0, -q.y); G.add(grp);
      mesh(new T.CylinderGeometry(q.r, q.r * 1.1, 0.012, 24), laiton, 0, 0, 0.006, grp);
      mesh(new T.CylinderGeometry(0.007, 0.01, 0.028, 10), laiton, 0, 0, 0.022, grp);
      const m = mat([0xff6a80, 0x5fd0b0, 0xffc04a][i], 0.18, 0.1, { transparent: true, opacity: 0.93 }); m.emissive.set(m.color); m.emissiveIntensity = 0.18;
      mesh(new T.CylinderGeometry(q.r * 0.5, q.r * 1.04, 0.032, 20, 1, true), m, 0, 0, 0.047, grp).material.side = T.DoubleSide;
      mesh(new T.SphereGeometry(0.008, 10, 8), laiton, 0, 0, 0.067, grp);
      return { grp, m, flash: 0 };
    });
    /* le sablier */
    const sab = N.sablier = new T.Group(); sab.position.set(t.sablier.x, 0.052, -t.sablier.y); G.add(sab);
    const verre = mat(0xbfe4ff, 0.05, 0.3, { transparent: true, opacity: 0.34, depthWrite: false });
    const profil = [[0.002, 0], [0.007, 0.006], [0.021, 0.019], [0.023, 0.032], [0.018, 0.041]].map((p) => new T.Vector2(p[0], p[1]));
    const sable = mat(0xffd070, 0.7, 0.1, { emissive: 0xffa020, emissiveIntensity: 0.5 });
    for (const k of [1, -1]) { const v = mesh(new T.LatheGeometry(profil, 20), verre, 0, 0, 0, sab); v.scale.y = k; v.renderOrder = 3; mesh(new T.CylinderGeometry(0.025, 0.025, 0.007, 20), laiton, 0, 0, k * 0.045, sab); }
    mesh(new T.ConeGeometry(0.014, 0.018, 16), sable, 0, 0, 0.022, sab).rotation.x = Math.PI; mesh(new T.ConeGeometry(0.017, 0.016, 16), sable, 0, 0, -0.033, sab);
    for (const k of [-1, 1]) mesh(new T.CylinderGeometry(0.0022, 0.0022, 0.09, 8), laiton, k * 0.027, 0, 0, sab);
    N.tour = 0;
    /* la chouette, perchée juste au-dessus de son trou */
    const chouette = N.chouette = new T.Group(); chouette.position.set(-0.258, 0, -0.118); chouette.rotation.y = 0.75; G.add(chouette);
    const plumes = mat(0x9a6a48, 0.9), ventre = mat(0xe8d0a8, 0.9), jaune = mat(0xffd040, 0.25, 0.2, { emissive: 0xffa000, emissiveIntensity: 0.5 }), noir = mat(0x100808, 0.15);
    const boule = (r0, m, x, y, z, sx, sy, sz) => { const q = new T.Mesh(new T.SphereGeometry(r0, 18, 14), m); q.position.set(x, y, z); q.scale.set(sx || 1, sy || 1, sz || 1); chouette.add(q); return q; };
    boule(0.027, plumes, 0, 0.034, 0, 1, 1.15, 0.9); boule(0.019, ventre, 0, 0.027, 0.014, 1, 1.15, 0.75);
    const yeux = N.yeux = new T.Group(); yeux.position.y = 0.052; chouette.add(yeux); for (const k of [-1, 1]) { boule(0.0115, ventre, k * 0.012, 0.052, 0.019, 1, 1, 0.6); const y = boule(0.0085, jaune, k * 0.012, 0, 0.025, 1, 1, 0.6), p = boule(0.0042, noir, k * 0.012, 0, 0.03); yeux.add(y, p); const o = new T.Mesh(new T.ConeGeometry(0.007, 0.018, 8), plumes); o.position.set(k * 0.018, 0.072, 0); o.rotation.z = -k * 0.4; chouette.add(o); boule(0.013, plumes, k * 0.026, 0.03, 0, 0.5, 1.4, 0.9); }
    const bec = new T.Mesh(new T.ConeGeometry(0.0055, 0.012, 8), jaune); bec.position.set(0, 0.043, 0.029); bec.rotation.x = Math.PI * 0.85; chouette.add(bec);
    /* l'horloge */
    const hor = N.horloge = new T.Group(); hor.position.set(t.horloge.x, 0, -t.horloge.y); G.add(hor);
    mesh(new T.BoxGeometry(0.042, 0.04, 0.032), bois, 0, 0, 0.02, hor);
    const cad = mesh(new T.CylinderGeometry(0.029, 0.029, 0.014, 28), laiton, 0, 0, 0.046, hor);
    mesh(new T.CylinderGeometry(0.0245, 0.0245, 0.015, 28), mat(0xfff6e0, 0.25, 0, { emissive: 0x554422 }), 0, 0, 0.047, hor); cad.renderOrder = 0;
    N.aiguilles = [[0.019, 0.0024], [0.013, 0.0034]].map((d) => { const p = new T.Group(); p.position.y = 0.056; hor.add(p); mesh(new T.BoxGeometry(d[1], 0.0015, d[0]), noir, 0, d[0] / 2, 0, p); return p; });
    mesh(new T.ConeGeometry(0.014, 0.022, 4), laiton, 0, 0.034, 0.05, hor);
    /* le lustre-manège, suspendu à sa potence */
    const q1 = t.trous[1], lustre = N.lustre = new T.Group(); lustre.position.set(q1.x, 0.082, -q1.y); G.add(lustre);
    mesh(new T.TorusGeometry(0.042, 0.0032, 8, 32), laiton, 0, 0, 0, lustre).rotation.x = Math.PI / 2;
    const cire = mat(0xfff2d0, 0.6), flamme = mat(0xffd080, 0.5, 0, { emissive: 0xffa030, emissiveIntensity: 2 }), perle = mat(0xcfeaff, 0.05, 0.6);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * 0.042, s = Math.sin(a) * 0.042; mesh(new T.CylinderGeometry(0.0035, 0.0035, 0.018, 8), cire, x, s, 0.01, lustre); mesh(new T.SphereGeometry(0.0042, 8, 8), flamme, x, s, 0.024, lustre).scale.y = 1.6; mesh(new T.OctahedronGeometry(0.0055), perle, x, s, -0.014, lustre); const b = mesh(new T.CylinderGeometry(0.0012, 0.0012, 0.042, 5), laiton, x / 2, s / 2, 0, lustre); b.rotation.set(0, a, Math.PI / 2); }
    mesh(new T.CylinderGeometry(0.0015, 0.0015, 0.03, 6), laiton, 0, 0, 0.015, lustre);
    const pot = mesh(new T.TorusGeometry(0.06, 0.0028, 8, 20, Math.PI), laiton, q1.x + 0.06, q1.y, 0.097); pot.scale.y = 0.35;
    mesh(new T.CylinderGeometry(0.003, 0.003, 0.1, 8), laiton, q1.x + 0.12, q1.y, 0.048);
    /* les livres, les cibles de couleur */
    N.livres = t.livres.map((m, i) => ({ x: m.ax - 0.008, s: (m.ay + m.by) / 2, a: 0, z: 0, h: 0.042 - (i % 2) * 0.007 }));
    N.dos = nuee(5, new T.BoxGeometry(0.018, 1, 0.022), mat(0xffffff, 0.55, 0.05, { emissive: 0x181008 })); N.bandes = nuee(5, new T.BoxGeometry(0.0186, 0.004, 0.0224), laiton);
    N.cibles = t.cibles.map((m) => ({ x: m.ax, s: (m.ay + m.by) / 2, l: Math.abs(m.by - m.ay), flash: 0 }));
    N.plaques = nuee(4, new T.BoxGeometry(0.009, 0.026, 1), new T.MeshBasicMaterial({ toneMapped: false }));
    N.livres.forEach((l, i) => teinter(N.dos, i, IN.COULEURS[i % 4])); N.cibles.forEach((c, i) => teinter(N.plaques, i, IN.COULEURS[i], 0.6));
    /* la rosace, à plat sous le verre */
    N.rosace = mesh(new T.CircleGeometry(t.rosace.r, 40), new T.MeshBasicMaterial({ map: texture(IN.decor.rosace()), transparent: true, opacity: 0.88 }), t.rosace.x, t.rosace.y, 0.0015); N.rosace.rotation.x = -Math.PI / 2;
    mesh(new T.TorusGeometry(t.rosace.r + 0.003, 0.003, 8, 40), laiton, t.rosace.x, t.rosace.y, 0.003).rotation.x = Math.PI / 2;
    mesh(new T.ConeGeometry(0.008, 0.016, 10), laiton, t.rosace.x, t.rosace.y - t.rosace.r - 0.006, 0.012).rotation.x = -Math.PI / 2;
    /* l'escalier en spirale et le tunnel de verre */
    const courbe = (c, dy, ecart) => new T.CatmullRomCurve3(c.pts.map((p, i) => { const a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(c.pts.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return new T.Vector3(p[0] - (b[1] - a[1]) / n * ecart, p[2] + dy, -(p[1] + (b[0] - a[0]) / n * ecart)); }), false, 'catmullrom', 0.3);
    const E = t.escalier, morceau = (a, b) => ({ pts: E.pts.slice(a, b + 1) }), cristal = mat(0xbfe6ff, 0.05, 0.4, { transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x2a4060 });
    for (const e of [-0.017, 0.017]) {
      mesh(new T.TubeGeometry(courbe(morceau(0, 22), 0.016, e), 100, 0.0016, 6), laiton);
      mesh(new T.TubeGeometry(courbe(morceau(22, E.pts.length - 1), 0.016, e), 70, 0.0013, 6), cristal).renderOrder = 4;
    }
    for (let i = 1; i < 6; i++) { const p = IN.surChemin(E, E.L[22] + (E.long - E.L[22]) * i / 6), a = Math.atan2(p.dy, p.dx); const q = mesh(new T.BoxGeometry(0.002, 0.0016, 0.036), laiton, p.x, p.y, p.h + 0.015); q.rotation.y = a; }
    const marches = nuee(30, new T.BoxGeometry(0.007, 0.0022, 0.031), bois);
    for (let i = 0; i < 30; i++) { const p = IN.surChemin(E, E.L[2] + (E.L[22] - E.L[2]) * (i + 0.5) / 30); poser(marches, i, p.x, p.y, p.h + 0.001, 1, 1, 1, Math.atan2(p.dy, p.dx)); }
    const tube = new T.TubeGeometry(courbe(t.tunnel, 0.018, 0), 90, 0.018, 12);
    mesh(tube, mat(0x9fd8ff, 0.06, 0.25, { transparent: true, opacity: 0.24, depthWrite: false, side: T.DoubleSide, emissive: 0x123456 })).renderOrder = 4;
    for (let i = 1; i < 8; i++) { const c = courbe(t.tunnel, 0.018, 0), p = c.getPointAt(i / 8), d = c.getTangentAt(i / 8), a = new T.Mesh(new T.TorusGeometry(0.019, 0.001, 6, 20), laiton); a.position.copy(p); a.lookAt(p.clone().add(d)); G.add(a); }
    N.trappe = mesh(new T.CylinderGeometry(0.02, 0.02, 0.003, 20), bois, t.trous[2].x - 0.03, t.trous[2].y - 0.02, 0.002);
    /* les dormeurs : un par chambre, qui danse quand la maison s'éveille */
    const PLACES = [[-0.175, 0.205], [-0.14, 0.04], [0.105, 0.225], [CX + 0.085, 0.43], [0.235, 0.045], [-0.16, -0.19]];
    N.dormeurs = PLACES.map((p, i) => {
      const grp = new T.Group(); grp.position.set(p[0], 0, -p[1]); G.add(grp);
      const ch = mat([0x3f8f6f, 0xc2455f, 0x4e78d0, 0xa060c0, 0xe0913a, 0x50a0b0][i], 0.9), peau = mat(0xf0c0a0, 0.8);
      mesh(new T.ConeGeometry(0.011, 0.026, 12), ch, 0, 0, 0.013, grp); mesh(new T.SphereGeometry(0.0085, 14, 10), peau, 0, 0, 0.031, grp);
      mesh(new T.ConeGeometry(0.0078, 0.018, 10), ch, 0.003, 0, 0.044, grp).rotation.z = -0.5; mesh(new T.SphereGeometry(0.0032, 8, 6), plume, 0.009, 0, 0.05, grp);
      return grp;
    });
    /* les lumières : fenêtres des chambres, ampoules, halos */
    const halo = texture(IN.decor.halo());
    const addit = () => new T.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
    const plat = new T.PlaneGeometry(1, 1); plat.rotateX(-Math.PI / 2);
    N.LUEURS = [[-0.228, 0.285, 0.23], [-0.215, 0.095, 0.23], [0.172, 0.29, 0.23], [CX, 0.45, 0.22], [0.17, 0.115, 0.23], [-0.222, -0.1, 0.24]];
    N.lueurs = nuee(6, plat, addit()); N.lueurs.renderOrder = 2;
    const fen = new T.Shape(); fen.moveTo(-0.009, -0.012); fen.lineTo(0.009, -0.012); fen.lineTo(0.009, 0.005); fen.absarc(0, 0.005, 0.009, 0, Math.PI, false); fen.lineTo(-0.009, -0.012);
    const gf = new T.ShapeGeometry(fen, 10); gf.rotateX(-Math.PI / 2);
    N.FEN = [[-0.17, 0.33], [-0.27, 0.15], [0.115, 0.28], [CX - 0.08, 0.45], [0.235, 0.17], [-0.16, -0.045]];
    N.fenetres = nuee(6, gf, new T.MeshBasicMaterial({ toneMapped: false })); const cadres = nuee(6, gf, new T.MeshBasicMaterial({ color: 0xc89848 }));
    N.FEN.forEach((p, i) => { poser(cadres, i, p[0], p[1], 0.0018, 1.28); poser(N.fenetres, i, p[0], p[1], 0.0026, 1); });
    const A = N.AMP = [];
    for (let i = 1; i < 22; i++) { const a = i / 22 * Math.PI; A.push([0.296 * Math.cos(a), 0.36 + 0.222 * Math.sin(a), -1]); }
    for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) A.push([CX + k * (0.187 - i * 0.021), -0.405 - i * 0.014, -2]); A.push([CX + k * 0.232, -0.36, -3]); }
    for (let i = 0; i < 7; i++) A.push([CX - 0.06 + i * 0.02, -0.3 - 0.012 * Math.sin(i / 6 * Math.PI), -2]);
    IN.CHAMBRES.forEach((c, k) => { const p = N.LUEURS[k], base = [[-0.2, 0.185], [-0.215, 0.165], [0.17, 0.188], [CX, 0.38], [0.215, 0.025], [-0.17, -0.225]][k]; for (let i = 0; i < c.besoin; i++) A.push([base[0] + (i - (c.besoin - 1) / 2) * 0.017, base[1], k, i]); });
    for (const k of [-1, 1]) for (let i = 0; i < 26; i++) A.push([k * 0.33, -0.575 + i * 0.047, -4, i, 0.047]);   // les frises du meuble
    for (let i = 0; i < 13; i++) A.push([-0.3 + i * 0.05, 0.622, -4, i, 0.047]);
    for (const [g0, s0, g1, s1] of [[-0.3, 0.385, -0.13, 0.375], [0.07, 0.375, 0.255, 0.385]]) for (let i = 1; i < 8; i++) A.push([g0 + (g1 - g0) * i / 8, s0 + (s1 - s0) * i / 8 - 0.014 * Math.sin(i / 8 * Math.PI), -2]);
    N.amp = nuee(A.length, new T.SphereGeometry(0.0062, 10, 8), new T.MeshBasicMaterial({ toneMapped: false })); N.halos = nuee(A.length, plat, addit()); N.halos.renderOrder = 2;
    A.forEach((p, i) => poser(N.amp, i, p[0], p[1], p[4] || 0.005, p[2] === -4 ? 1.15 : 1, p[2] === -4 ? 1.15 : 0.75, p[2] === -4 ? 1.15 : 1));
    const chev = new T.Shape(); chev.moveTo(-0.016, -0.008); chev.lineTo(0, 0.008); chev.lineTo(0.016, -0.008); chev.lineTo(0.016, -0.017); chev.lineTo(0, -0.001); chev.lineTo(-0.016, -0.017);
    const gch = new T.ShapeGeometry(chev); gch.rotateX(-Math.PI / 2);
    N.chevrons = nuee(3, gch, new T.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); N.chevrons.renderOrder = 2;
    /* les billes et leurs ombres */
    const ciel = document.createElement('canvas'); ciel.width = 256; ciel.height = 128; { const x = ciel.getContext('2d'), d = x.createLinearGradient(0, 0, 0, 128); d.addColorStop(0, '#cfe0ff'); d.addColorStop(0.42, '#56649c'); d.addColorStop(0.5, '#ffd9a0'); d.addColorStop(0.62, '#4a1c30'); d.addColorStop(1, '#120a1c'); x.fillStyle = d; x.fillRect(0, 0, 256, 128);
      for (const [u, v, q, c] of [[40, 30, 14, '#ffffff'], [150, 22, 9, '#fff4d8'], [215, 48, 11, '#ffc060'], [96, 55, 6, '#ffb050'], [10, 64, 5, '#ff8070'], [180, 66, 5, '#80c0ff']]) { x.fillStyle = c; x.beginPath(); x.arc(u, v, q, 0, 7); x.fill(); } }
    const miroir = texture(ciel); miroir.mapping = T.EquirectangularReflectionMapping;
    N.MATS = {
      acier: mat(0xffffff, 0.06, 1, { envMap: miroir, envMapIntensity: 1.9, emissive: 0x1c2030 }),
      verre: mat(0x8fe8ff, 0.02, 0.55, { transparent: true, opacity: 0.78, emissive: 0x104060, envMap: miroir, envMapIntensity: 1.6 }),
      savon: mat(0xffb8d8, 0.18, 0.15, { emissive: 0x401830, envMap: miroir }),
      feu: mat(0x2a1a2a, 0.22, 0.6, { emissive: 0xff5a10, emissiveIntensity: 0.55, envMap: miroir })
    };
    const gb = new T.SphereGeometry(R, 28, 20), gr = new T.TorusGeometry(R * 0.86, R * 0.09, 6, 24);
    N.billes = [0, 1, 2, 3].map(() => { const q = mesh(gb, N.MATS.acier), a = new T.Mesh(gr, laiton); q.add(a); q.visible = false; return { q, anneau: a }; });
    N.ombres = J.ombres(5, G);
    N.aura = nuee(4, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texture(IN.decor.halo()), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); N.aura.renderOrder = 2;
    N.fumees = nuee(40, new T.SphereGeometry(0.006, 8, 6), new T.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false })); N.part = [];
    for (let i = 0; i < 40; i++) { poser(N.fumees, i, 0, 0, -1, 0); teinter(N.fumees, i, 0xffffff); }
    /* fondre : d'abord chaque pièce mobile en elle-même, puis tout le décor fixe */
    filiation(G); familles.clear();
    const lampe = N.chevets.map((c) => c.grp.children.find((q) => q.material === c.m));
    N.chevets.forEach((c, i) => fondre(c.grp, new Set([lampe[i]])));
    N.batteurs.forEach((g) => fondre(g, new Set())); fondre(N.sablier, new Set()); fondre(N.chouette, new Set([N.yeux])); fondre(N.yeux, new Set()); fondre(N.lustre, new Set()); N.aiguilles.forEach((g) => fondre(g, new Set())); fondre(N.horloge, new Set(N.aiguilles)); N.dormeurs.forEach((g) => fondre(g, new Set()));
    fondre(G, new Set([...N.batteurs, ...N.chevets.map((c) => c.grp), N.sablier, N.chouette, N.lustre, N.horloge, ...N.dormeurs, N.frondes.g, N.frondes.d, N.plateau && pl, N.rosace, N.rosaceHaute, N.trappe, ...N.billes.map((b) => b.q), N.edredon, N.couverture, ...N.oreillers, N.flamme, N.aureole]));
    hud(J);
    N.temps = 0; N.t0 = 0; N.cam = null; N.vueS = -0.636 + 0.36; N.long = 0.72; N.large = 0; N.haut = 0.36; N.intro = 0; N.dort = null; N.pres = 0; N.notes = 0;
    N.comp = (J.options.composition && IN.COMPOSITIONS[J.options.composition]) || IN.COMPOSITIONS.suit;
    N.P = IN.Partie({ graine: 1 + (Date.now() % 99991), bille: 'acier' });
    const m = J.lire(); N.record = (m && m.records) || {}; N.profil = profil_(); N.choix = (m && m.bille) || 'acier'; N.P.choix = N.choix;
    N.vus = (m && m.meilleur) || 0;
    rafraichir(J, 0);
  }
  const profil_ = () => { try { return r.localStorage.getItem('voyages.profils.courant') || 'p1'; } catch (e) { return 'p1'; } };

  /* l'édredon (creusé sous la bille, en x) et la couverture (tirée de 0 à 1) */
  function draper(x, creux, tire) {
    const t = IN.TABLE, g = N.edredon.geometry, p = g.attributes.position, uv = g.attributes.uv, x0 = -0.31, larg = t.couloir + 0.31;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), px = x0 + u * larg, s = -0.628 + v * 0.05, d = Math.exp(-((px - x) ** 2) / 0.0009 - ((s + 0.585) ** 2) / 0.0005), pli = 0.0022 * Math.sin(u * 55) * Math.sin(v * 3.1416);
      p.setXYZ(i, px, 0.004 + 0.022 * Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.6) * Math.pow(Math.sin(0.04 + u * 3.06), 0.25) + pli - creux * 0.018 * d, -s); }
    p.needsUpdate = true; g.computeVertexNormals();
    const c = N.couverture; c.visible = tire > 0; if (!tire) return;
    const q = c.geometry.attributes.position, w = c.geometry.attributes.uv;
    for (let i = 0; i < q.count; i++) { const u = w.getX(i) - 0.5, v = w.getY(i), haut = -0.628 + 0.056 * tire, s = -0.628 + v * (haut + 0.628), px = x + u * 0.075 * (1 + 0.12 * (1 - v));
      const bosse = 0.022 * Math.exp(-u * u / 0.045) * Math.exp(-((s + 0.571) ** 2) / 0.00022); q.setXYZ(i, px, 0.027 + bosse + 0.004 * Math.sin(v * 3.14) + (v > 0.86 ? 0.004 : 0) - 0.006 * u * u * 4, -s); }
    q.needsUpdate = true; c.geometry.computeVertexNormals();
  }
  const COUCHER = 2.3;
  function coucher(dt) {
    const d = N.dort, v = N.billes[3]; if (!d) return;
    d.t += dt; const k = Math.min(1, d.t / 0.75), a = 1 - (1 - k) ** 3, x = d.x0 + (d.x - d.x0) * a, s = -0.548 - 0.02 * a, balance = Math.sin(d.t * 6) * 0.006 * Math.max(0, 1 - d.t / 1.4);
    const creux = Math.min(1, Math.max(0, (d.t - 0.2) / 0.5)), tire = Math.max(0, Math.min(1, (d.t - 0.7) / 0.65)), souffle = d.t > 1.35;
    v.q.visible = true; v.q.material = N.MATS.acier; v.anneau.visible = false; v.q.scale.setScalar(1); v.q.position.set(x + balance, IN.TABLE.R + 0.028 - creux * 0.008 + (d.t > 1.4 ? 0.0012 * Math.sin((d.t - 1.4) * 7) : 0), -s); v.q.rotation.x = -a * 4;
    draper(x, creux, tire * tire * (3 - 2 * tire));
    for (const o of N.oreillers) o.scale.y = 0.6 - 0.16 * creux * Math.exp(-((x - o.position.x) ** 2) / 0.006);
    if (souffle && !d.soufflee) { d.soufflee = 1; br({ f: 900, f2: 300, d: 0.35, v: 0.12, attaque: 0.08 }); jaillir(-0.286, -0.585, 0.065, 7, [0x9098b8, 0x686c90], 0.012, 0.07); }
    if (d.t > 1.5 && !d.ronfle) { d.ronfle = 1; for (const r0 of [0, 0.42]) { br({ f: 170, d: 0.34, v: 0.13, attaque: 0.16, type: 'lowpass', retard: r0 }); n(92, 0.3, 0.05, { retard: r0, attaque: 0.14, forme: 'triangle' }); } n(660, 0.3, 0.03, { f2: 990, retard: 0.72 }); }
    if (d.t > 1.5 && Math.random() < dt * 5) jaillir(x + 0.02, -0.572, 0.055, 1, [0xcfe0ff], 0.008, 0.06);
    if (d.t >= COUCHER) reveiller_lit();
  }
  function reveiller_lit() { if (!N.dort) return; N.dort = null; for (const o of N.oreillers) o.scale.y = 0.6; N.billes[3].q.visible = false; draper(0, 0, 0); }

  /* ——— le tableau de bord : un voile dessiné par-dessus ——— */
  function hud(J) {
    const c = N.hud = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .35s'; J.hote.appendChild(c); N.hudCle = '';
  }
  const ICONES = [
    (x) => { for (let i = 0; i < 3; i++) { x.fillRect(-12 + i * 9, -12 + i * 2, 7, 24 - i * 2); } },                                                                        // livres
    (x) => { x.beginPath(); x.arc(-6, -2, 6, 0, 7); x.arc(6, -2, 6, 0, 7); x.stroke(); x.beginPath(); x.moveTo(-12, -6); x.lineTo(-11, -14); x.lineTo(-4, -9); x.lineTo(4, -9); x.lineTo(11, -14); x.lineTo(12, -6); x.stroke(); x.beginPath(); x.moveTo(-3, 5); x.lineTo(0, 11); x.lineTo(3, 5); x.fill(); },
    (x) => { x.beginPath(); x.arc(0, 0, 12, 0, 7); x.stroke(); x.beginPath(); x.moveTo(0, -8); x.lineTo(0, 0); x.lineTo(6, 3); x.stroke(); },
    (x) => { x.beginPath(); x.arc(0, 0, 13, 0, 7); x.stroke(); for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(13 * Math.cos(i * 1.047), 13 * Math.sin(i * 1.047)); x.stroke(); } },
    (x) => { x.beginPath(); x.moveTo(-13, 12); for (let i = 0; i < 4; i++) { x.lineTo(-13 + i * 7, 12 - (i + 1) * 6); x.lineTo(-6 + i * 7, 12 - (i + 1) * 6); } x.stroke(); },
    (x) => { x.beginPath(); x.moveTo(-12, 13); x.lineTo(-12, 0); x.arc(0, 0, 12, Math.PI, 0); x.lineTo(12, 13); x.stroke(); x.beginPath(); x.arc(0, 4, 4, 0, 7); x.fill(); }
  ];
  function tableau(J) {
    const c = N.hud, P = N.P, L = J.L, H = J.H, k = Math.min(2, r.devicePixelRatio || 1), u = H / 657;
    const affiche = Math.round(N.affiche || 0);
    const cle = [L, H, affiche, N.roule.toFixed(2), P.etat, P.reste, N.choix, P.cordon.toFixed(2), P.multi, Object.values(P.chambres).map((q) => q.n + (q.eveil ? 'v' : '')).join(), P.billes.some((b) => b.mode === 'lanceur'), N.aide > 0, P.mission].join('|');
    if (cle === N.hudCle) return; N.hudCle = cle;
    if (c.width !== Math.round(L * k)) { c.width = Math.round(L * k); c.height = Math.round(H * k); }
    const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, L, H);
    const W = Math.min(190 * u, L * 0.17), plaque = (a, b, w, h) => { x.fillStyle = 'rgba(26,12,34,.82)'; x.strokeStyle = '#d6a95a'; x.lineWidth = 3 * u; x.beginPath(); x.roundRect(a, b, w, h, 14 * u); x.fill(); x.stroke(); };
    /* les rouleaux d'émail */
    const n = 7, w = (W - 16 * u) / n, h = w * 1.55; plaque(10 * u, 10 * u, W, h + 16 * u);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${w * 1.25}px Georgia, serif`;
    const chiffres = (v, cx, cy, ww, hh, mob) => { for (let i = 0; i < n; i++) { const d = Math.floor(v / Math.pow(10, n - 1 - i)) % 10, a = cx + i * ww; x.save(); x.beginPath(); x.roundRect(a + 1, cy, ww - 2, hh, 4 * u); const g = x.createLinearGradient(0, cy, 0, cy + hh); g.addColorStop(0, '#8a7c66'); g.addColorStop(.35, '#fff8e8'); g.addColorStop(.65, '#fff8e8'); g.addColorStop(1, '#7a6c58'); x.fillStyle = g; x.fill(); x.clip(); x.fillStyle = v >= Math.pow(10, n - 1 - i) || i === n - 1 ? '#3a1840' : '#c9bda8'; const dec = mob ? N.roule * hh * (i > 3 ? 1 : 0.4) : 0; x.fillText(d, a + ww / 2, cy + hh / 2 + dec); if (dec) x.fillText((d + 1) % 10, a + ww / 2, cy + hh / 2 + dec - hh); x.restore(); } };
    chiffres(affiche, 18 * u, 18 * u, w, h, true);
    /* le record : une petite étoile et ses rouleaux */
    const rec = N.record[N.profil] || 0, yr = h + 34 * u;
    if (rec) { x.save(); x.translate(20 * u, yr + h * .3); x.fillStyle = '#f2c14e'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = (i % 2 ? 4 : 10) * u; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); x.restore(); x.font = `700 ${w * .7}px Georgia, serif`; chiffres(rec, 36 * u, yr, w * .62, h * .6); }
    /* les six chambres : leur dessin, et les petites lampes qui restent à allumer */
    const y0 = yr + h * .6 + 18 * u, cw = (W - 8 * u) / 2, ch = Math.min(cw, (H - y0 - 70 * u) / 3);
    IN.CHAMBRES.forEach((d, i) => {
      const a = 10 * u + (i % 2) * (cw + 8 * u), b = y0 + Math.floor(i / 2) * (ch + 7 * u), q = P.chambres[d.id];
      plaque(a, b, cw, ch - 2 * u); if (q.eveil) { x.fillStyle = 'rgba(255,190,80,.35)'; x.fill(); }
      if (P.mission === d.id && P.etat === 'jeu' && !P.multi) { x.fillStyle = 'rgba(255,210,110,.2)'; x.fill(); x.strokeStyle = '#fff2b0'; x.lineWidth = 5 * u; x.stroke(); x.fillStyle = '#ffd060'; x.beginPath(); x.moveTo(a + cw - 3 * u, b + 3 * u); x.lineTo(a + cw - 19 * u, b + 3 * u); x.lineTo(a + cw - 3 * u, b + 19 * u); x.fill(); }
      x.save(); x.translate(a + cw / 2, b + ch * .42); x.scale(ch / 55, ch / 55); x.strokeStyle = x.fillStyle = q.eveil ? '#ffe9a8' : '#9aa4d8'; x.lineWidth = 2.5; x.lineJoin = 'round'; ICONES[i](x); x.restore();
      for (let j = 0; j < d.besoin; j++) { x.beginPath(); x.arc(a + cw / 2 + (j - (d.besoin - 1) / 2) * 9 * u, b + ch - 12 * u, 3.2 * u, 0, 7); x.fillStyle = j < q.n ? '#ffd060' : '#43356a'; x.fill(); }
    });
    /* à droite : les billes qui restent, le choix de la bille, le cordon de sonnette */
    const dx = L - 44 * u;
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(dx - i * 30 * u, 30 * u, 11 * u, 0, 7); const g = x.createRadialGradient(dx - i * 30 * u - 4 * u, 26 * u, 1, dx - i * 30 * u, 30 * u, 11 * u); if (i < P.reste) { g.addColorStop(0, '#fff'); g.addColorStop(1, '#68708a'); x.fillStyle = g; } else x.fillStyle = 'rgba(40,30,60,.7)'; x.fill(); }
    N.choixPos = IN.ORDRE_BILLES.map((g, i) => ({ g, x: dx, y: (86 + i * 62) * u, r: 27 * u }));
    const COUL = { acier: ['#fff', '#727a94'], verre: ['#e8ffff', '#2aa8d8'], savon: ['#fff', '#e070a8'], feu: ['#ffd080', '#501018'] };
    for (const q of N.choixPos) {
      const libre = N.vus >= IN.BILLES[q.g].seuil; plaque(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); if (N.choix === q.g) { x.strokeStyle = '#fff2b0'; x.lineWidth = 5 * u; x.stroke(); }
      const g = x.createRadialGradient(q.x - 6 * u, q.y - 7 * u, 1, q.x, q.y, 17 * u); g.addColorStop(0, libre ? COUL[q.g][0] : '#55487a'); g.addColorStop(1, libre ? COUL[q.g][1] : '#241a40'); x.fillStyle = g; x.beginPath(); x.arc(q.x, q.y, 17 * u, 0, 7); x.fill();
      if (!libre) { x.strokeStyle = '#d6a95a'; x.lineWidth = 2.5 * u; x.beginPath(); x.arc(q.x, q.y - 3 * u, 5 * u, Math.PI, 0); x.stroke(); x.fillStyle = '#d6a95a'; x.fillRect(q.x - 7 * u, q.y - 3 * u, 14 * u, 10 * u); }
    }
    const attend = P.etat === 'attente' || P.etat === 'fini' || P.billes.some((b) => b.mode === 'lanceur');
    const cy = H - 190 * u + P.cordon * 70 * u; x.strokeStyle = '#b02048'; x.lineWidth = 9 * u; x.beginPath(); x.moveTo(dx, H * .52); x.quadraticCurveTo(dx + 8 * u * (1 - P.cordon), (H * .52 + cy) / 2, dx, cy); x.stroke(); x.strokeStyle = '#e8b050'; x.lineWidth = 2 * u; x.setLineDash([4 * u, 6 * u]); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#d6a95a'; x.beginPath(); x.arc(dx, cy + 8 * u, 13 * u, 0, 7); x.fill(); x.fillStyle = '#b02048'; x.beginPath(); x.moveTo(dx - 10 * u, cy + 16 * u); x.lineTo(dx + 10 * u, cy + 16 * u); x.lineTo(dx + 20 * u, cy + 66 * u); x.lineTo(dx - 20 * u, cy + 66 * u); x.fill();
    /* l'aide discrète : des doigts dessinés */
    const doigt = (a, b, fl) => { x.save(); x.translate(a, b); x.fillStyle = 'rgba(255,240,205,.5)'; x.beginPath(); x.arc(0, 0, 20 * u, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,240,205,.75)'; x.lineWidth = 4 * u; x.beginPath(); x.arc(0, 0, 30 * u, 0, 7); x.stroke(); if (fl) { x.beginPath(); x.moveTo(0, 42 * u); x.lineTo(0, 84 * u); x.moveTo(-12 * u, 72 * u); x.lineTo(0, 86 * u); x.lineTo(12 * u, 72 * u); x.stroke(); } x.restore(); };
    if (attend) doigt(dx - 52 * u, cy + 20 * u, true);
    else if (N.aide > 0) { doigt(L * .13, H - 70 * u); doigt(L * .85, H - 70 * u); }
  }

  /* ——— les sons ——— */
  const n = (f, d, v, o) => JX.son.note(Object.assign({ f, d, v }, o || {})), br = (o) => JX.son.bruit(o);
  const GAMME = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  const BOITE = [0, 2, 4, 5, 4, 2, 3, 1, 2, 4, 7, 5, 6, 4, 2, 0];
  function sonner(e) {
    switch (e.t) {
      case 'batteur': br({ f: 320, q: 1.2, d: 0.07, v: 0.22 }); n(110, 0.06, 0.18); break;
      case 'paf': br({ f: 700, d: 0.05, v: Math.min(0.25, e.v * 0.12) }); break;
      case 'toc': br({ f: 2200, q: 5, d: 0.035, v: Math.min(0.14, e.v * 0.08) }); break;
      case 'tic': n(3200, 0.04, 0.07); break;
      case 'chevet': n(GAMME[3 + e.n * 2], 0.35, 0.16); n(GAMME[3 + e.n * 2] * 2.76, 0.18, 0.05); br({ f: 900, d: 0.06, v: 0.2 }); if (e.feu) br({ f: 180, q: 0.6, d: 0.3, v: 0.3, type: 'lowpass' }); break;
      case 'fronde': br({ f: 500, f2: 1500, d: 0.09, v: 0.2 }); n(240, 0.09, 0.14, { f2: 520 }); break;
      case 'sablier': n(1900 + e.n * 200, 0.2, 0.1); br({ f: 5000, d: 0.2, v: 0.08 }); break;
      case 'retourne': br({ f: 6000, f2: 600, d: 1.6, v: 0.16, q: 2 }); n(220, 1.2, 0.14, { f2: 880 }); break;
      case 'redresse': n(880, 0.6, 0.1, { f2: 220 }); break;
      case 'heure': for (let i = 0; i < Math.min(e.n, 6); i++) { n(392, 0.7, 0.16, { retard: i * 0.22 }); n(392 * 2.4, 0.3, 0.05, { retard: i * 0.22 }); } break;
      case 'gobe': n(420, 0.35, 0.18, { f2: 110, forme: 'triangle' }); break;
      case 'atchoum': n(300, 0.25, 0.12, { f2: 620, forme: 'triangle' }); br({ f: 2500, f2: 500, d: 0.28, v: 0.38, retard: 0.24, q: 0.7 }); break;
      case 'manege': for (let i = 0; i < 12; i++) n(GAMME[BOITE[i]] * 1.5, 0.25, 0.09, { retard: i * 0.14 }); break;
      case 'trappe': br({ f: 220, d: 0.25, v: 0.3, type: 'lowpass' }); n(700, 1.2, 0.07, { f2: 1400 }); break;
      case 'lache': n(600, 0.12, 0.14, { f2: 1200 }); break;
      case 'escalier': for (let i = 0; i < 8; i++) n(GAMME[i], 0.18, 0.1, { retard: i * 0.09 }); break;
      case 'recule': n(500, 0.3, 0.1, { f2: 200 }); break;
      case 'arrivee': n(1568, 0.5, 0.14); n(2093, 0.5, 0.1, { retard: 0.08 }); break;
      case 'livre': br({ f: 1400, d: 0.1, v: 0.18, type: 'lowpass' }); n(GAMME[e.n], 0.2, 0.1); break;
      case 'cible': n(GAMME[e.n * 2] * 2, 0.25, 0.12); break;
      case 'rosace': n(GAMME[e.n * 2 + 1], 0.5, 0.09); break;
      case 'reveil': [0, 2, 4, 7].forEach((k, i) => n(GAMME[k], 0.6, 0.14, { retard: i * 0.11 })); br({ f: 3000, d: 0.5, v: 0.05, attaque: 0.2 }); break;
      case 'lance': n(1318, 0.6, 0.18); n(1318 * 2.7, 0.3, 0.06); br({ f: 600, f2: 2000, d: 0.2, v: 0.15 }); break;
      case 'sauve': n(784, 0.2, 0.12); n(1047, 0.3, 0.12, { retard: 0.12 }); break;
      case 'dodo': n(392, 0.9, 0.14, { f2: 196, attaque: 0.05 }); br({ f: 260, d: 1.1, v: 0.14, attaque: 0.4, type: 'lowpass', retard: 0.6 }); break;
      case 'fin': [4, 3, 2, 1, 0].forEach((k, i) => n(GAMME[k] / 2, 0.8, 0.13, { retard: i * 0.3 })); break;
      case 'multi': for (let i = 0; i < 24; i++) n(GAMME[BOITE[i % 16]] * (i > 15 ? 2 : 1), 0.3, 0.12, { retard: i * (0.13 - i * 0.002) }); break;
      case 'mission': [0, 4, 7, 8].forEach((k, i) => n(GAMME[k], 0.4, 0.1, { retard: 0.35 + i * 0.07, forme: 'triangle' })); break;
      case 'secousse': br({ f: 150, d: 0.18, v: 0.35, type: 'lowpass' }); break;
      case 'grogne': n(90, 0.9, 0.2, { f2: 60, forme: 'sawtooth', attaque: 0.08 }); break;
      case 'chatouille': n(900, 0.12, 0.1, { f2: 1500 }); break;
    }
  }
  const jaillir = (x, s, h, nb, coul, force, monte) => { for (let i = 0; i < nb; i++) { const a = Math.random() * 7, v = force * (0.4 + Math.random()); const p = { i: N.iPart = ((N.iPart || 0) + 1) % 40, x, s, h, vx: Math.cos(a) * v, vs: Math.sin(a) * v, vh: monte * (0.5 + Math.random()), t: 0.7 + Math.random() * 0.5 }; N.part = N.part.filter((q) => q.i !== p.i); N.part.push(p); teinter(N.fumees, p.i, coul[i % coul.length]); } };

  function evenements(J) {
    const P = N.P, CX = IN.TABLE.CX;
    for (const e of P.ev) {
      sonner(e);
      if (e.t === 'points') N.roule = 1;
      else if (e.t === 'chevet') { const c = N.chevets[e.n]; c.flash = 1; if (e.feu) jaillir(c.grp.position.x, -c.grp.position.z, 0.05, 10, [0xffd040, 0xff6020], 0.3, 0.2); }
      else if (e.t === 'cible') N.cibles[e.n].flash = 1;
      else if (e.t === 'livre') N.livres[e.n].a = 1;
      else if (e.t === 'gobe') N.avale = 1.35;
      else if (e.t === 'atchoum') { N.eternue = 0.7; jaillir(-0.23, 0.095, 0.04, 14, [0xffffff, 0xcfe8ff], 0.35, 0.15); }
      else if (e.t === 'retourne') N.toursBut = (N.toursBut || 0) + Math.PI;
      else if (e.t === 'redresse') N.toursBut += Math.PI;
      else if (e.t === 'reveil') { const k = IN.CHAMBRES.findIndex((c) => c.id === e.id); jaillir(N.LUEURS[k][0], N.LUEURS[k][1], 0.03, 12, [0xffd060, 0xfff0c0], 0.15, 0.25); }
      else if (e.t === 'multi') { for (const p of N.LUEURS) jaillir(p[0], p[1], 0.03, 6, [0xffd060, 0xff80a0, 0x80d0ff], 0.2, 0.3); }
      else if (e.t === 'dodo') { if (!P.billes.some((b) => b.mode !== 'lanceur')) { const x0 = e.x === undefined ? CX : e.x; N.dort = { t: 0, x0, x: Math.max(-0.19, Math.min(0.14, x0)) }; } }
      else if (e.t === 'fin') { N.vus = Math.max(N.vus, e.score); if (e.score > (N.record[N.profil] || 0)) { N.record[N.profil] = e.score; jaillir(CX, -0.35, 0.05, 30, [0xffd060, 0xffffff], 0.3, 0.4); } J.garder(); }
    }
    P.ev.length = 0;
  }

  const INTRO = 6.5;

  /* ——— un pas : la partie, puis ce qu'on voit ——— */
  function pas(dt, J) {
    const P = N.P; N.temps += dt; P.avancer(dt); evenements(J);
    if (P.multi && P.etat === 'jeu') { N.mus = (N.mus || 0) - dt; if (N.mus <= 0) { const k = N.notes++; n(GAMME[BOITE[k % 16]] * 2, 0.35, 0.07); if (k % 4 === 0) n(GAMME[BOITE[k % 16]] / 2, 0.5, 0.07, { forme: 'triangle' }); N.mus = Math.max(0.11, 0.24 - k * 0.002); } } else N.notes = 0;
    N.aide = Math.max(0, (N.aide || 0) - dt);
    if (N.intro !== null) { N.intro += dt; if (N.intro >= INTRO) N.intro = null; }
    let vif = P.etat === 'jeu';
    if (N.part.length || N.dort || N.eternue > 0 || N.intro !== null) vif = true;
    rafraichir(J, dt);
    return vif || Math.abs((N.affiche || 0) - P.score) > 0.5;   // au repos, un battement lent suffit (voir reveiller)
  }
  function rafraichir(J, dt) {
    const P = N.P, t = IN.TABLE, CXm = IN.TABLE.CX, T = T3(), tm = N.temps, eveil = P.etat === 'jeu' ? (P.multi ? 1 : Object.values(P.chambres).filter((c) => c.eveil).length / 6) : 0;
    /* repos : peu d'images, quelques ampoules, un « ding » en rêve */
    if (P.etat !== 'jeu' && dt && tm > (N.ding || 5)) { N.ding = tm + 7 + Math.random() * 9; n(2093, 1.6, 0.035); }
    N.affiche = P.score < (N.affiche || 0) ? P.score : Math.min(P.score, (N.affiche || 0) + Math.max(1, (P.score - (N.affiche || 0)) * Math.min(1, dt * 6))); N.roule = Math.max(0, (N.roule || 0) - dt * 4);
    /* de la nuit bleue à l'or */
    N.or = (N.or || 0) + (eveil - (N.or || 0)) * Math.min(1, dt * 1.5);
    const o = N.or; N.plateau.emissive.setRGB(0.07 + 0.3 * o, 0.08 + 0.18 * o, 0.19 - 0.08 * o); N.plateau.color.setRGB(0.72 + 0.4 * o, 0.76 + 0.24 * o, 0.98 - 0.12 * o);
    IN.CHAMBRES.forEach((c, i) => {
      const q = P.chambres[c.id], p = N.LUEURS[i], f = N.FEN[i], jour = q.eveil || P.multi, k = jour ? 0.5 + 0.06 * Math.sin(tm * 3 + i) : 0.06 * q.n / c.besoin;
      poser(N.lueurs, i, p[0], p[1], 0.004 + i * 0.0001, p[2]); teinter(N.lueurs, i, 0xffb050, k);
      teinter(N.fenetres, i, jour ? 0xffd878 : 0x27386e, jour ? 1.15 : 1);
      const d = N.dormeurs[i], saute = jour ? Math.abs(Math.sin(tm * 7 + i * 1.3)) : 0; d.position.y = saute * 0.022; d.rotation.y = jour ? Math.sin(tm * 3.5 + i) * 1.6 : 0; d.rotation.z = jour ? Math.sin(tm * 7 + i) * 0.25 : 1.35; d.scale.y = jour ? 1 : 0.9 + 0.04 * Math.sin(tm * 1.6 + i);
      if (!jour) d.position.y = 0.01;
    });
    N.FACADE.forEach((p, i) => { const c = IN.CHAMBRES[i % 6], q = P.chambres[c.id], jour = q.eveil || P.multi, veille = P.etat !== 'jeu' && i === 2 + (Math.floor(tm / 6) % 7); teinter(N.facade, i, jour ? 0xffd878 : veille ? 0xc89858 : 0x3a5aa8, jour ? 1.1 + 0.15 * Math.sin(tm * 5 + i) : 1); });
    N.rosaceHaute.rotation.z = tm * (0.1 + o);
    N.AMP.forEach((p, i) => {
      let k, c = 0xffc462;
      if (P.etat !== 'jeu') k = 0.16 + (i % 5 === 0 ? 0.5 * Math.pow(0.5 + 0.5 * Math.sin(tm * 0.9 + i), 2) : 0.04);
      else if (P.grogne > 0) k = 0.08;
      else if (N.dort) k = 0.1 + 0.12 * Math.max(0, 1 - N.dort.t);
      else if (p[2] >= 0) { const q = P.chambres[IN.CHAMBRES[p[2]].id]; k = q.eveil || p[3] < q.n ? 1 : 0.14 + (p[3] === q.n ? 0.35 * (0.5 + 0.5 * Math.sin(tm * 5)) : 0); }
      else if (p[2] === -3) { k = P.sauve > 0 ? 1 : 0.12; c = 0x70e0ff; }
      else if (P.multi) { k = (Math.floor(tm * 10) + i) % 3 ? 0.35 : 1; c = IN.COULEURS[i % 4]; }
      else if (p[2] === -4) { k = 0.3 + 0.55 * Math.pow(Math.max(0, Math.sin(tm * 3 - p[3] * 0.7)), 4) + 0.4 * o; c = p[3] % 2 ? 0xffb050 : 0xffd890; }
      else k = 0.28 + 0.62 * Math.pow(Math.max(0, Math.sin(tm * 2.2 - i * 0.55)), 6) + 0.25 * o;
      if (p[2] === -2 && p[1] > -0.35) { const st = P.inverse > 0; k = st ? (Math.floor(tm * 12 + i) % 2 ? 1 : 0.2) : k; if (st) c = 0x80d0ff; }
      teinter(N.amp, i, c, 0.18 + k * 1.1); poser(N.halos, i, p[0], p[1], p[4] ? p[4] + 0.001 : 0.0045, 0.028 + 0.05 * k); teinter(N.halos, i, c, k * 0.7);
    });
    /* la mission du moment : trois chevrons qui courent vers la chambre à réveiller */
    const VERS = { biblio: [-0.228, 0.265, 1], salon: [-0.222, 0.082, 0.8], horloge: [0.17, 0.25, -0.5], rosace: [CXm, 0.445, 0], escalier: [0.092, 0.035, -0.5], caves: [-0.2, -0.155, 0.9] };
    const m = P.etat === 'jeu' && !P.multi && VERS[P.mission];
    for (let i = 0; i < 3; i++) { if (!m) { poser(N.chevrons, i, 0, 0, -1, 0); teinter(N.chevrons, i, 0); continue; } const d = 0.055 + (2 - i) * 0.026, a = m[2]; poser(N.chevrons, i, m[0] + Math.sin(a) * d, m[1] - Math.cos(a) * d, 0.0055, 1, 1, 1, a); teinter(N.chevrons, i, 0xffd060, 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin(tm * 6 - i * 1.4)), 2)); }
    /* les petites mécaniques */
    P.batteurs.forEach((f, i) => { N.batteurs[i].rotation.y = i ? Math.PI - f.a : f.a; });
    for (const k of ['g', 'd']) { const q = N.frondes[k]; q.material.emissiveIntensity = P.frondes[k] * 0.9; q.scale.y = 1 + P.frondes[k] * 0.5; }
    for (const c of N.chevets) { c.flash = Math.max(0, c.flash - dt * 5); c.m.emissiveIntensity = 0.16 + 0.5 * o + c.flash * 1.6; const s = 1 + 0.18 * Math.sin(c.flash * Math.PI); c.grp.scale.set(s, 2 - s, s); }
    N.cibles.forEach((c, i) => { c.flash = Math.max(0, c.flash - dt * 4); teinter(N.plaques, i, IN.COULEURS[i], (P.couleurs[i] ? 1.25 : P.teinte === i && P.etat === 'jeu' ? 0.8 + 0.35 * Math.sin(tm * 8) : 0.42) + c.flash); poser(N.plaques, i, c.x + (c.x < 0 ? -1 : 1) * 0.004 * c.flash, c.s, 0.014, 1, 1, c.l); });
    N.livres.forEach((l, i) => {
      l.a = Math.max(0, l.a - dt * 3); l.z += ((P.livres[i] ? 0.55 : 0) + l.a * 0.35 - l.z) * Math.min(1, dt * 12);
      Q4.setFromEuler(E3.set(0, 0, l.z)); const pied = (q, y, dh) => { V3.set(0.005, y, 0).applyQuaternion(Q4); V3.x += l.x; V3.z -= l.s; M4.compose(V3, Q4, new (T3().Vector3)(1, dh, 1)); q.setMatrixAt(i, M4); q.instanceMatrix.needsUpdate = true; };
      pied(N.dos, 0.022, l.h); pied(N.bandes, 0.032, 1);
    });
    N.tour += ((N.toursBut || 0) - N.tour) * Math.min(1, dt * 5); N.sablier.rotation.z = N.tour; N.sablier.rotation.y += dt * 0.4;
    N.avale = Math.max(0, (N.avale || 0) - dt); N.eternue = Math.max(0, (N.eternue || 0) - dt);
    const ch = N.chouette, gonfle = N.avale ? 1 + 0.35 * (1 - N.avale / 1.35) : 1; ch.scale.set(gonfle, N.eternue ? 0.8 + 0.35 * Math.abs(Math.sin(N.eternue * 14)) : gonfle, gonfle);
    const cligne = P.etat !== 'jeu' || (tm % 4 < 0.15) || N.avale > 0.3; N.yeux.scale.y = cligne ? 0.12 : 1;
    N.aiguilles[1].rotation.y = -(P.heures % 12) * Math.PI / 6; N.aiguilles[0].rotation.y -= dt * (P.multi ? 9 : 0.5);
    const manege = P.billes.some((b) => b.mode === 'trou' && b.trou.id === 'lustre'); N.lustre.rotation.y += dt * (manege ? 7 : 0.25 + o);
    N.rosace.rotation.z = P.rosace - Math.PI / 2;
    N.trappe.position.y = 0.002 + (P.billes.some((b) => b.chemin === t.tunnel && b.mode === 'chemin' && b.s < 0.2) ? 0.012 : 0);
    /* les billes */
    N.billes.forEach((v, i) => {
      const b = P.billes[i]; v.q.visible = !!b; N.ombres.oter(i); poser(N.aura, i, 0, 0, -1, 0); if (!b) return;
      if (b.mode !== 'trou') { poser(N.aura, i, b.x, b.y, (b.h || 0) + 0.005, 0.085); teinter(N.aura, i, { acier: 0xbcd0ff, verre: 0x60e0ff, savon: 0xff90d0, feu: 0xff8030 }[b.genre], 0.5); }
      let x = b.x, s = b.y, h = t.R + (b.h || 0), ech = 1;
      if (b.mode === 'trou') { if (b.trou.id === 'chouette') ech = 0.01; else { const a = N.lustre.rotation.y; x = b.trou.x + Math.cos(a) * 0.03; s = b.trou.y + Math.sin(a) * 0.03; h = 0.085; } }
      if (b.mode === 'chemin' && b.chemin === t.tunnel) h += 0.004;
      v.q.position.set(x, h, -s); v.q.scale.setScalar(ech); v.q.material = N.MATS[b.genre]; v.anneau.visible = b.genre !== 'acier';
      v.q.rotation.x = -b.roule / t.R; v.q.rotation.z = -b.x / t.R;
      if (b.mode !== 'trou') N.ombres.poser(i, x + 0.006, (b.h || 0) + 0.0035, -s + 0.006, t.R * 1.5, 1);
      if (b.genre === 'feu' && b.mode === 'libre' && Math.random() < dt * 9) jaillir(x, s, 0.03, 1, [0xffa030], 0.03, 0.08);
      if (b.genre === 'savon' && b.mode === 'libre' && Math.random() < dt * 7) jaillir(x, s, 0.03, 1, [0xffe0f4], 0.02, 0.06);
    });
    if (P.etat !== 'jeu') { const v = N.billes[0]; v.q.visible = true; v.q.position.set((t.couloir + 0.31) / 2, t.R, -t.depart); v.q.scale.setScalar(1); v.q.material = N.MATS[N.choix]; v.anneau.visible = N.choix !== 'acier'; N.ombres.poser(0, v.q.position.x, 0.0035, -t.depart + 0.006, t.R * 1.5, 1); }
    /* la bille qu'on borde dans le grand lit ; la bougie revient quand c'est fini */
    coucher(dt);
    const eteinte = N.dort && N.dort.soufflee; N.flamme.visible = N.aureole.visible = !eteinte; N.flamme.scale.set(1, 1.5 + 0.2 * Math.sin(tm * 11) + 0.15 * Math.sin(tm * 17), 1);
    for (let i = N.part.length - 1; i >= 0; i--) { const p = N.part[i]; p.t -= dt; p.x += p.vx * dt; p.s += p.vs * dt; p.h += p.vh * dt; p.vx *= 0.93; p.vs *= 0.93; p.vh -= 0.12 * dt; if (p.t <= 0) { poser(N.fumees, p.i, 0, 0, -1, 0); N.part.splice(i, 1); } else poser(N.fumees, p.i, p.x, p.s, p.h, Math.min(1, p.t * 1.8)); }
    N.ombres.maille.instanceMatrix.needsUpdate = true;
  }

  /* ——— la caméra suit doucement la bille ——— */
  function viser(J, dt) {
    if (J.options.composition === 'piece') return;   // la pièce garde sa caméra (décor figé derrière)
    const P = N.P, comp = N.comp, aspect = J.L / J.H; let s0 = -0.62, s1 = 0.65, el = comp.el;
    if (comp.long) {
      const libre = P.billes.length === 1 ? P.billes[0] : null, bas0 = -0.636 + comp.long / 2, fini = P.etat === 'fini';
      let but = bas0, vite = 4;                                               // la place du joueur : le bas, les oreillers
      if (libre && libre.mode !== 'lanceur') { but = Math.max(bas0, Math.min(0.65 - comp.long / 2, libre.y + 0.5 * Math.min(0, libre.vy * 0.25))); if (but < N.vueS) vite = 9; }
      let long = comp.long;
      if (N.dort) { but = -0.51; long = 0.24; vite = 5; }
      N.pres += ((N.dort ? 1 : 0) - N.pres) * Math.min(1, dt * 4);
      N.vueS += (but - N.vueS) * Math.min(1, dt * vite);
      N.long += (long - N.long) * Math.min(1, dt * 4);
      const ouvert = !N.dort && (fini || P.billes.length > 1) ? 1 : 0; N.large += (ouvert - N.large) * Math.min(1, dt * 3);
      N.haut += ((fini ? 0.65 : 0.36) - N.haut) * Math.min(1, dt * 3);
      const q = N.large; s0 = (N.vueS - N.long / 2) * (1 - q) - 0.62 * q; s1 = (N.vueS + N.long / 2) * (1 - q) + N.haut * q;
      if (N.intro !== null) {                                                 // l'arrivée : du fronton aux oreillers, de près, puis on s'assoit
        const u = Math.min(1, N.intro / INTRO), doux = (v) => v * v * (3 - 2 * v), a = doux(Math.min(1, u / 0.78)), b = doux(Math.max(0, (u - 0.78) / 0.22)), c = 0.42 - 0.76 * a, l = 0.5;
        s0 = (c - l / 2) * (1 - b) + s0 * b; s1 = (c + l / 2) * (1 - b) + s1 * b; el = 31 + (comp.el - 31) * b;
      }
      if (N.fond) N.fond.style.backgroundPosition = '50% ' + (66 - 22 * Math.max(0, Math.min(1, ((s0 + s1) / 2 + 0.3) / 0.7))).toFixed(1) + '%';
    }
    const cle = [aspect.toFixed(3), s0.toFixed(3), s1.toFixed(3), el.toFixed(2)].join();
    if (cle === N.camCle && J.cam.position.equals(N.camPos)) return; N.camCle = cle;
    const C = IN.cadrer(aspect, el, s0, s1, { large: (() => { const l = 1 - 2 * Math.min(190 * J.H / 657 + 14, J.L * 0.17) / J.L; return l + (1.12 - l) * (N.pres || 0); })() });
    const W = (v) => { const p = new (T3().Vector3)(...v).applyQuaternion(J.objet.quaternion); return p; };
    const o = W(C.o).add(J.objet.position); J.camera({ o: o.toArray(), f: W(C.f).toArray(), h3: W(C.h3).toArray(), tx: C.tx, ty: C.ty }); N.camPos = J.cam.position.clone();
  }

  /* ——— le doigt : moitié gauche, moitié droite ; on tire le cordon ; on secoue d'un geste ——— */
  const doigts = new Map();
  function commencer(J) { const P = N.P; N.intro = null; P.choix = N.choix; P.commencer(); N.affiche = 0; N.aide = 9; N.dort = null; N.ding = 0; J.demander(); }
  function bas(p, J) {
    const P = N.P, H = J.H, L = J.L;
    const q = (N.choixPos || []).find((c) => Math.hypot(p.x - c.x, p.y - c.y) < c.r * 1.25);
    if (q) { if (N.vus >= IN.BILLES[q.g].seuil) { N.choix = P.choix = q.g; for (const b of P.billes) if (b.mode === 'lanceur') b.genre = q.g; n(1200, 0.15, 0.12, { f2: 1800 }); J.garder(); } else { n(300, 0.2, 0.1, { f2: 200 }); } return; }
    if (N.intro !== null) { N.intro = null; J.demander(); }
    if (N.dort) { reveiller_lit(); J.demander(); return; }
    const attend = P.etat !== 'jeu' || P.billes.some((b) => b.mode === 'lanceur' && b.auto === undefined);
    const d = { x0: p.x, y0: p.y, x: p.x, y: p.y, t0: performance.now(), cote: p.x < L / 2 ? 0 : 1 };
    if (attend && p.x > L / 2) { d.cordon = true; if (P.etat !== 'jeu') commencer(J); n(1318, 0.12, 0.05); }
    else if (P.etat !== 'jeu') commencer(J);
    else P.batteur(d.cote, true);
    doigts.set(p.id, d);
  }
  function bouge(p, J) {
    const d = doigts.get(p.id), P = N.P; if (!d) return; d.x = p.x; d.y = p.y;
    if (d.cordon) { P.tirer((p.y - d.y0) / (J.H * 0.22)); J.demander(); return; }
    const dx = p.x - d.x0, dy = p.y - d.y0, dt = performance.now() - d.t0;
    if (!d.secoue && dt < 260 && Math.hypot(dx, dy) > Math.max(55, J.H * 0.11)) { d.secoue = true; P.secousse(dx, -dy); N.choc = { x: Math.sign(dx), t: 1 }; }
  }
  function haut(p, J, annule) {
    const d = doigts.get(p.id), P = N.P; if (!d) return; doigts.delete(p.id);
    if (d.cordon) { if (!annule) P.lancer(P.cordon > 0.08 ? P.cordon : 0.45 + Math.random() * 0.3); P.cordon = 0; return; }
    if (![...doigts.values()].some((q) => !q.cordon && q.cote === d.cote)) P.batteur(d.cote, false);
  }

  JX.jeu({
    nom: 'insomnie',
    objet: { dist: 1.452, el: -36.3, champ: 36, cible: [0, 0, 0] },
    preparer,
    reveiller: (J) => { N.camCle = ''; N.hudCle = ''; clearInterval(N.souffle); if (J.options.repos !== false) N.souffle = setInterval(() => { if (N.P.etat !== 'jeu') J.demander(); }, 150); },
    pas,
    dessiner: (J) => {
      const dv = N.P.etat === 'jeu' || N.intro !== null || N.dort ? Math.min(0.08, Math.max(0, N.temps - N.t0)) : 0.08; viser(J, dv); N.t0 = N.temps;
      if (N.choc) { N.choc.t -= 0.09; N.table.position.x = N.choc.t > 0 ? 0.006 * N.choc.x * Math.sin(N.choc.t * 12) : 0; if (N.choc.t <= 0) N.choc = null; }
      tableau(J); N.hud.style.opacity = N.dort ? 0 : 1;
    },
    endormir: () => { clearInterval(N.souffle); N.intro = null; reveiller_lit(); doigts.clear(); N.P.batteur(0, false); N.P.batteur(1, false); N.P.cordon = 0; },
    fermer: (J) => { N.hud.remove(); N.camCle = ''; if (N.fond) J.hote.style.backgroundImage = ''; },
    etat: () => ({ records: N.record, bille: N.choix, meilleur: N.vus }),
    bas, bouge, haut
  });
  IN.etat = () => N;
})(typeof window !== 'undefined' ? window : globalThis);
