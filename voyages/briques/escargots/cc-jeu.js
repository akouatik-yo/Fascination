/* Cache-cache (jeu `JX` « cachecache ») : une peluche de la pince derrière un meuble de la vue ; on la trouve, elle sort, salue, reste.
   Le calque ne prend aucun doigt : seule la peluche cachée garde le sien, le reste va à la pièce. */
(function (r) {
  'use strict';
  const CC = r.CC = r.CC || {}, JX = r.JX, RAD = Math.PI / 180;
  let E = null;
  if (r.PI && r.PI.PELUCHES) CC.PELUCHES = r.PI.PELUCHES.map((d) => d.id);
  /* la peluche cousue de la pince, assise sur y = 0, haute de `taille` */
  CC.coudre = (T, espece, taille) => {
    const PI = r.PI, def = PI.PELUCHES.find((d) => d.id === espece) || PI.PELUCHES[0], o = new T.Group(), corps = new T.Group(), m = PI.peluche(T, def, 6);
    const b = new T.Box3().setFromBufferAttribute(m.geometry.attributes.position), h = b.max.y - b.min.y;
    m.position.y = -b.min.y; corps.add(m); corps.scale.setScalar(taille / h); o.add(corps);
    o.userData = { corps, m, cli: 0, tx: 0, ty: 0 };
    return o;
  };
  const lisse = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const std = (T, o) => new T.MeshStandardMaterial(o);

  /* la page seule : un coin avec trois meubles, en attendant les cachettes des vraies vues */
  /* centre de la cachette (monde de la page seule), puis où elle vient se montrer */
  CC.DEMO = [
    { monde: [-.76, .66, -3.45], sol: 0, sortie: [.2, 0], avance: 1.0, taille: .4, penche: -.28, guette: [.1, .04] },
    { monde: [.14, .66, -3.42], sol: 0, sortie: [0, 0], avance: 1.05, taille: .42, penche: 0, guette: [0, .11] },
    { monde: [1.52, .46, -3.28], sol: 0, sortie: [.08, 0], avance: .8, taille: .4, penche: -.3, guette: [.09, .02] }
  ];
  /* d'un point de la pièce à la cachette { az, el, dist } vue de « oeil » */
  CC.depuis = (oeil, p) => { const d = [p[0] - oeil[0], p[1] - oeil[1], p[2] - oeil[2]], n = Math.hypot(...d); return { az: Math.atan2(d[0], -d[2]) / RAD, el: Math.asin(d[1] / n) / RAD, dist: n }; };
  function coin(T, O, oy) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 150 + Math.random() * 105; x.strokeStyle = `rgb(${v},${v},${v})`; x.beginPath(); const a = Math.random() * 256, b = Math.random() * 256; x.moveTo(a, b); x.lineTo(a + 2, b + 5); x.stroke(); }
    const grain = new T.CanvasTexture(c); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.repeat.set(3, 3);
    const velours = (col) => std(T, { color: col, map: grain, bumpMap: grain, bumpScale: 4, roughness: .92 }), bois = std(T, { color: 0x6a3418, roughness: .3, map: grain }), or = std(T, { color: 0xd8a84a, metalness: .85, roughness: .25 });
    const mettre = (g, m, px, py, pz) => { const q = new T.Mesh(g, m); q.position.set(px, py + oy, pz); O.add(q); return q; };
    const doux = (w, h, d) => { const g = new T.BoxGeometry(w, h, d, 14, 14, 10), p = g.attributes.position, ra = Math.min(w, h, d) * .42, v = new T.Vector3(), q = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(Math.max(-w / 2 + ra, Math.min(w / 2 - ra, v.x)), Math.max(-h / 2 + ra, Math.min(h / 2 - ra, v.y)), Math.max(-d / 2 + ra, Math.min(d / 2 - ra, v.z))); v.sub(q).setLength(ra).add(q); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
    mettre(new T.PlaneGeometry(9, 9).rotateX(-1.5708), std(T, { color: 0x5a2c1c, roughness: .4, map: grain }), 0, 0, -3);
    for (let i = -12; i <= 12; i++) { mettre(new T.SphereGeometry(.022, 8, 6), new T.MeshBasicMaterial({ color: 0xffd080 }), i * .3, 1.9 - Math.abs(Math.sin(i * .9)) * .16, -4.35); }
    const pp = document.createElement('canvas'); pp.width = pp.height = 256; const y = pp.getContext('2d'); y.fillStyle = '#29306a'; y.fillRect(0, 0, 256, 256); for (const [a, b, s] of [[64, 64, 20], [192, 192, 20], [192, 64, 8], [64, 192, 8]]) { y.fillStyle = '#d0a850'; y.beginPath(); for (let k = 0; k < 12; k++) { const t = k * .5236, q = k % 2 ? s * .35 : s; y.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } y.fill(); }
    const papier = new T.CanvasTexture(pp); papier.colorSpace = T.SRGBColorSpace; papier.wrapS = papier.wrapT = T.RepeatWrapping; papier.repeat.set(14, 6);
    mettre(new T.PlaneGeometry(9, 4), std(T, { map: papier, roughness: .9, emissive: 0xffffff, emissiveMap: papier, emissiveIntensity: .18 }), 0, 2, -4.38);
    mettre(new T.BoxGeometry(9, .14, .08), bois, 0, .07, -4.34);
    mettre(new T.CircleGeometry(1.9, 48).rotateX(-1.5708), velours(0x2a5a6a), 0, .004, -2.7);
    for (const [px, py] of [[-1.9, 1.4], [1.9, 1.5], [0, 1.9]]) { const l = new T.PointLight(0xffb060, 2.4, 5, 1.6); l.position.set(px, py + oy, -2.6); O.add(l); }
    /* le fauteuil */
    mettre(doux(.74, .34, .6), velours(0x8a1c30), -1.08, .27, -2.95); mettre(doux(.74, .72, .18), velours(0x8a1c30), -1.08, .66, -3.2); for (const s of [-1, 1]) mettre(doux(.17, .5, .64), velours(0x70142a), -1.08 + s * .38, .38, -2.94); for (const s of [-1, 1]) for (const t of [-1, 1]) mettre(new T.CylinderGeometry(.03, .02, .11, 10), bois, -1.08 + s * .38, .055, -2.94 + t * .25);
    /* le coffre à jouets */
    mettre(doux(.84, .56, .5), bois, .1, .29, -3.0); mettre(new T.CylinderGeometry(.25, .25, .86, 24, 1, false, 0, Math.PI).rotateZ(1.5708), velours(0x23407a), .1, .57, -3.0).scale.y = .45; for (const s of [-1, 1]) mettre(new T.BoxGeometry(.05, .58, .52), or, .1 + s * .3, .29, -3.0); mettre(new T.TorusGeometry(.05, .012, 8, 20), or, .1, .48, -2.74);
    /* la pile de livres et le tambour */
    [0x2f5a3a, 0x6a2030, 0x243a5a, 0x8a5a20, 0x4a2a5a].forEach((col, i) => { mettre(doux(.56 - i * .03, .11, .42), std(T, { color: col, roughness: .55 }), 1.23 + (i % 2) * .04, .06 + i * .113, -2.95).rotation.y = (i - 2) * .11; });
  }

  function preparer(J) {
    const T = r.THREE, O = J.objet, o = J.options, maintenant = o.maintenant || Date.now;
    const id = o.vueId || 'demo'; if (o.seul && !CC.cachettes.demo) CC.ajouter('demo', CC.DEMO.map((k) => Object.assign({}, k, CC.depuis(J.vue.pos, k.monde))));
    const traces = CC.visiter(J.lire(), maintenant());
    const e = E = { J, t: 0, traces, id, cachee: null, assises: [], rire: 1.5, geste: null, regard: null };
    if (o.seul) coin(T, O, 0);
    const poser = (a, assise) => {
      const k = (CC.cachettes[a.vue] || [])[a.i]; if (!k || a.vue !== id) return null;
      const p = J.vue.pos, d = [Math.sin(k.az * RAD) * Math.cos(k.el * RAD), Math.sin(k.el * RAD), -Math.cos(k.az * RAD) * Math.cos(k.el * RAD)];
      const m = CC.coudre(T, a.espece, k.taille); O.add(m);
      const base = new T.Vector3(p[0] + d[0] * k.dist, p[1] + d[1] * k.dist - k.taille * .5, p[2] + d[2] * k.dist), face = Math.atan2(p[0] - base.x, p[2] - base.z);
      const dx = new T.Vector3(Math.cos(face), 0, -Math.sin(face)), vers = new T.Vector3(Math.sin(face), 0, Math.cos(face));
      const dehors = base.clone().addScaledVector(dx, k.sortie[0]).addScaledVector(vers, k.avance || .42); dehors.y = k.sol != null ? k.sol : dehors.y + k.sortie[1];
      m.position.copy(assise ? dehors : base); m.rotation.y = face;
      return { m, k, a, base, dehors, face, etat: assise ? 'assise' : 'cachee', t: 0, ph: a.i * 2 + 1 };
    };
    for (const a of traces.assises) { const q = poser(a, true); if (q) e.assises.push(q); }
    if (traces.cachee) e.cachee = poser(traces.cachee, false);
    e.ombres = J.ombres(6);
    const h = document.createElement('div'); h.style.cssText = 'position:absolute;pointer-events:none;font:italic 22px Georgia,serif;color:#ffe6b0;text-shadow:0 2px 6px #000;opacity:0;transition:opacity .35s;transform:translate(-50%,-50%)'; h.textContent = 'hi hi !'; J.hote.appendChild(h); e.bulle = h;
    J.garder(); pas(1 / 30, J);
  }

  function pouffer(v) {
    for (let i = 0; i < 4; i++) JX.son.note({ f: 780 - i * 45 + Math.random() * 60, f2: 1050 - i * 50, d: .075, v: .03 + .16 * v * v, retard: i * .095, forme: 'triangle' });
  }
  function pas(dt, J) {
    const e = E; e.t += dt; let n = 0;
    const toutes = e.cachee ? e.assises.concat([e.cachee]) : e.assises;
    for (const q of toutes) {
      const u = q.m.userData, t = e.t + q.ph, cligne = (t % 3.7) < .13 ? 1 : 0;
      let tx = Math.sin(t * .6) * .16, ty = 0;
      if (q.etat === 'cachee') {
        const guette = lisse(Math.sin(t * .75) * 2.2);   // elle risque un œil, puis rentre
        const gu = q.k.guette || [0, .06]; q.m.position.copy(q.base); q.m.position.x += gu[0] * guette; q.m.position.y += gu[1] * guette; q.m.rotation.z = q.k.penche * (.35 + guette * .65); tx = Math.sin(t * 1.4) * .28;
      } else if (q.etat === 'sort') {
        q.t += dt; const k = lisse(q.t / 1.1);
        q.m.position.lerpVectors(q.depart, q.dehors, k); q.m.position.y += Math.abs(Math.sin(k * Math.PI * 2)) * .16 * (1 - k * .4); q.m.rotation.z = q.k.penche * (1 - lisse(q.t / .5));
        const salut = Math.sin(Math.PI * lisse((q.t - 1.25) / 1.1)); u.corps.rotation.x = salut * .42; tx = 0; ty = -salut * .45;
        if (q.t > 1.25 && !q.salue) { q.salue = true; [523, 659, 784].forEach((f, i) => JX.son.note({ f, d: .5, v: .12, retard: i * .14, forme: 'triangle' })); }
        if (q.t > 2.5) { q.etat = 'assise'; e.assises.push(q); e.cachee = null; }
      } else { q.hop = Math.max(0, (q.hop || 0) - dt); q.m.position.y = q.dehors.y + Math.sin(Math.min(1, q.hop * 2) * Math.PI) * .09; }
      u.m.userData.poser(tx, ty, q.salue && q.etat === 'sort' ? 1 : cligne);
      if (n < 6) e.ombres.poser(n++, q.m.position.x, q.dehors.y + .003, q.m.position.z, q.k.taille * .42, q.etat === 'cachee' ? 0 : .9);
    }
    e.ombres.fin && e.ombres.fin(n);
    if (e.cachee && e.cachee.etat === 'cachee' && (e.rire -= dt) <= 0) {
      let v = .35;
      if (e.regard) { const s = J.projeter(e.cachee.m.position.x, e.cachee.m.position.y + e.cachee.k.taille * .5, e.cachee.m.position.z); v = Math.max(.15, 1 - Math.hypot(s.x - e.regard.x, s.y - e.regard.y) / (J.L * .55)); }
      e.rire = 5 - 3.6 * v; pouffer(v);
      if (v > .6) { const s = J.projeter(e.cachee.m.position.x, e.cachee.m.position.y + e.cachee.k.taille * 1.15, e.cachee.m.position.z); e.bulle.style.left = s.x + 'px'; e.bulle.style.top = s.y + 'px'; e.bulle.style.opacity = v; e.tBulle = e.t + .8; }
    }
    if (e.tBulle && e.t > e.tBulle) { e.bulle.style.opacity = 0; e.tBulle = 0; }
    return true;
  }
  /* le doigt sur la page : rend vrai seulement s'il a trouvé la peluche cachée (le geste est alors gardé) */
  function toucher(p, J) {
    const e = E, pres = (q) => { const s = J.projeter(q.m.position.x, q.m.position.y + q.k.taille * .55, q.m.position.z), h = J.projeter(q.m.position.x, q.m.position.y + q.k.taille, q.m.position.z); return Math.hypot(s.x - p.x, s.y - p.y) < Math.max(30, Math.abs(s.y - h.y) * 1.25); };
    const c = e.cachee;
    if (c && c.etat === 'cachee' && pres(c)) { c.etat = 'sort'; c.t = 0; c.depart = c.m.position.clone(); CC.trouver(e.traces); e.bulle.style.opacity = 0; J.garder(); pouffer(1); J.demander(); return true; }
    for (const q of e.assises) if (pres(q)) { q.hop = .5; pouffer(.6); break; }   // elle sautille, sans prendre le geste
    return false;
  }
  function ecouter(J) {
    const doc = r.document, point = (ev) => { const b = J.toile.getBoundingClientRect(); const x = ev.clientX - b.left, y = ev.clientY - b.top; return x >= 0 && y >= 0 && x <= b.width && y <= b.height ? { x, y } : null; };
    let pris = null;
    const L = [
      ['pointerdown', (ev) => { if (!E || !J.eveil) return; const p = point(ev); if (!p) return; JX.son.eveiller(); E.regard = p; if (toucher(p, J)) { pris = ev.pointerId; ev.stopPropagation(); ev.preventDefault(); } else E.rire = Math.min(E.rire, .25); }],
      ['pointerup', (ev) => { if (pris !== ev.pointerId) return; ev.stopPropagation(); r.setTimeout(() => (pris = null), 0); }],
      ['click', (ev) => { if (pris != null) { ev.stopPropagation(); ev.preventDefault(); } }],
      ['pointermove', (ev) => { const p = E && point(ev); if (p) E.regard = p; }]
    ];
    for (const [t, f] of L) { doc.addEventListener(t, f, true); J.ecoutes.push([{ removeEventListener: () => doc.removeEventListener(t, f, true) }, t, f]); }
  }
  JX.jeu({
    nom: 'cachecache', objet: { dist: 3.4, el: -9, champ: 30, cible: [0, .55, -3] },
    preparer, pas,
    etat: () => (E ? E.traces : {}),
    fermer: () => { if (E) E.bulle.remove(); E = null; }
  });
  CC.courant = () => E;
  /* dans la pièce : CC.ouvrir(hote, { vue, vueId, decor }) — après CC.ajouter(vueId, cachettes) */
  CC.ouvrir = async (hote, o = {}) => {
    if (!o.seul) hote.style.pointerEvents = 'none';   // posé sur la pièce : les doigts traversent
    const J = await JX.ouvrir('cachecache', hote, Object.assign({ pose: { pos: [0, 0, 0], cap: 0 } }, o));
    J.toile.style.pointerEvents = 'none'; ecouter(J);
    return J;
  };
})(typeof window !== 'undefined' ? window : globalThis);
