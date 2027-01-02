/* La course vue de près (jeu `JX` « escargots ») : un bout de moulure, on glisse le long de la pièce, on parie, on encourage. */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, JX = r.JX;
  let E = null;

  /* pour la pièce : les cinq posés sur n'importe quel chemin. chemin(s) → { pos:[x,y,z], dir:[x,y,z] } */
  ES.surChemin = (T, chemin, echelle = 1) => {
    const g = new T.Group(), betes = ES.COUREURS.map((c, i) => { const b = ES.escargot(T, i); b.scale.setScalar(echelle); g.add(b); return b; });
    return { groupe: g, betes, maj(t = Date.now()) { for (const c of ES.etat(t).coureurs) { const p = chemin(c.s, c.i), b = betes[c.i], d = c.etat === 'demi' ? -1 : 1; b.position.set(...p.pos); b.rotation.y = Math.atan2(-p.dir[2] * d, p.dir[0] * d); } } };
  };

  function decor(T, parent) {
    const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
    const papier = toile(256, 256, (x) => { x.fillStyle = '#1a2250'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 4) { x.fillStyle = `rgba(255,255,255,${Math.random() * .035})`; x.fillRect(i, 0, 2, 256); } const etoile = (a, b, s) => { x.fillStyle = '#b8903e'; x.beginPath(); for (let k = 0; k < 12; k++) { const t = k * .5236, q = k % 2 ? s * .35 : s; x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } x.fill(); }; etoile(64, 64, 22); etoile(192, 192, 22); etoile(192, 64, 8); etoile(64, 192, 8); x.strokeStyle = '#8a6c36'; x.lineWidth = 2; for (const [a, b] of [[64, 64], [192, 192]]) { x.beginPath(); x.arc(a, b, 38, 0, 6.3); x.setLineDash([3, 9]); x.stroke(); } });
    const bois = toile(512, 128, (x) => { x.fillStyle = '#5a2c1a'; x.fillRect(0, 0, 512, 128); for (let i = 0; i < 150; i++) { x.strokeStyle = Math.random() < .5 ? 'rgba(20,5,0,.18)' : 'rgba(200,120,60,.12)'; x.lineWidth = Math.random() * 4; const y = Math.random() * 128; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(170, y + Math.random() * 10 - 5, 340, y + Math.random() * 10 - 5, 512, y); x.stroke(); } });
    papier.repeat.set(16, 8); bois.repeat.set(6, 1);
    const mur = new T.Mesh(new T.PlaneGeometry(4, 2), std(T, { map: papier, roughness: .85, emissive: 0xffffff, emissiveMap: papier, emissiveIntensity: .12 })); mur.position.set(0, .1, -.13); parent.add(mur);
    const cire = std(T, { map: bois, roughness: .25, metalness: .1 }), or = std(T, { color: 0xd8a84a, metalness: .88, roughness: .25 });
    const barre = (h, p, y, z, m = cire) => { const b = new T.Mesh(new T.BoxGeometry(4, h, p), m); b.position.set(0, y, z); parent.add(b); };
    const jonc = (ra, y, z, m) => { const b = new T.Mesh(new T.CylinderGeometry(ra, ra, 4, 20), m); b.rotation.z = 1.5708; b.position.set(0, y, z); parent.add(b); };
    barre(.022, .22, -.011, -.02); jonc(.011, -.011, .09, cire); jonc(.0045, -.026, .078, or); barre(.04, .17, -.05, -.045); jonc(.024, -.072, .02, cire); barre(.035, .11, -.105, -.075); jonc(.007, -.125, -.02, or);
    const perles = new T.InstancedMesh(new T.SphereGeometry(.0085, 10, 8), or, 160), M = new T.Matrix4(); for (let i = 0; i < 160; i++) perles.setMatrixAt(i, M.makeTranslation((i - 80) * .025, -.094, -.02)); parent.add(perles);
    return { papier, bois, perles };
  }
  const std = (T, o) => new T.MeshStandardMaterial(o);

  function preparer(J) {
    const T = r.THREE, O = J.objet, maintenant = () => (J.options.maintenant ? J.options.maintenant() : Date.now());
    const visite = ES.visiter(J.lire(), maintenant());
    const e = E = { J, t: 0, maintenant, traces: visite.traces, depuis: visite.depuis, betes: [], glisse: 0, v: 0, geste: null, vise: null };
    if (J.options.seul) e.decor = decor(T, O);
    const tache = document.createElement('canvas'); tache.width = 256; tache.height = 32; const x = tache.getContext('2d');
    const g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(190,220,255,0)'); g.addColorStop(.7, 'rgba(200,225,255,.4)'); g.addColorStop(1, 'rgba(235,245,255,.75)'); x.fillStyle = g; x.beginPath(); for (let i = 0; i <= 256; i += 8) x.lineTo(i, 10 + Math.sin(i * .09) * 3); for (let i = 256; i >= 0; i -= 8) x.lineTo(i, 23 + Math.sin(i * .07) * 3); x.fill();
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * 256, 9 + Math.random() * 14, 1.5, 1.5); }
    const bave = new T.CanvasTexture(tache); bave.colorSpace = T.SRGBColorSpace;
    for (let i = 0; i < 5; i++) {
      const b = ES.escargot(T, i); O.add(b);
      const tr = new T.Mesh(new T.PlaneGeometry(1, .03).rotateX(-1.5708).translate(.5, 0, 0), new T.MeshBasicMaterial({ map: bave, transparent: true, depthWrite: false })); O.add(tr);
      e.betes.push({ o: b, trace: tr, z: [.052, -.04, .012, -.064, .075][i], s: 0, enc: 0, saut: 0, ph: i * 1.7 });
    }
    e.ombres = J.ombres(5);
    /* le départ et l'arrivée : de petites arches à rubans */
    e.arches = [0, ES.TOUR].map((s, k) => { const a = new T.Group(); const or = std(T, { color: 0xd8a84a, metalness: .85, roughness: .25 });
      for (const z of [-.085, .095]) { const m = new T.Mesh(new T.CylinderGeometry(.006, .008, .25, 10), or); m.position.set(0, .125, z); const p = new T.Mesh(new T.SphereGeometry(.014, 12, 10), or); p.position.set(0, .258, z); a.add(m, p); }
      for (let i = 0; i < 9; i++) { const f = new T.Mesh(new T.ConeGeometry(.012, .03, 4), std(T, { color: [0xc8243c, 0xf2e4c0, 0x2a5a9a][i % 3], roughness: .6 })); f.rotation.x = Math.PI; f.position.set(0, .232 - Math.sin((i + .5) / 9 * Math.PI) * .03, -.075 + i * .02); a.add(f); }
      a.userData.s = s; a.rotation.y = k ? -.75 : .75; a.scale.setScalar(.66); O.add(a); return a; });
    /* des repères le long du chemin : bougies et cubes, pour sentir qu'on avance */
    const cire = std(T, { color: 0xf4e4c0, emissive: 0x6a4418, roughness: .6 }), laiton = std(T, { color: 0xd8a84a, metalness: .85, roughness: .25 });
    const REPERES = [
      (g) => { const b = new T.Mesh(new T.CylinderGeometry(.015, .017, .09, 14), cire); b.position.y = .05; const f = new T.Mesh(new T.SphereGeometry(.008, 10, 8), new T.MeshBasicMaterial({ color: 0xffd070 })); f.scale.y = 1.9; f.position.y = .11; const c = new T.Mesh(new T.CylinderGeometry(.026, .03, .01, 20), laiton); c.position.y = .005; g.add(c, b, f); },
      (g) => { [[0, .027, 0x2a6a9a, .054], [.005, .076, 0xc8243c, .044]].forEach(([x2, y2, c, s], i) => { const q = new T.Mesh(new T.BoxGeometry(s, s, s), std(T, { color: c, roughness: .4 })); q.position.set(x2, y2, 0); q.rotation.y = .5 + i * .6; g.add(q); const o2 = new T.Mesh(new T.OctahedronGeometry(s * .28), laiton); o2.scale.z = .3; o2.position.z = s / 2; q.add(o2); }); },
      (g) => { const p = new T.Mesh(new T.CylinderGeometry(.03, .022, .05, 20), std(T, { color: 0x2f7a6a, roughness: .25 })); p.position.y = .025; g.add(p); for (let i = 0; i < 7; i++) { const f = new T.Mesh(new T.SphereGeometry(.017, 12, 10), std(T, { color: i % 3 ? 0x5a9a3a : 0xe87896, roughness: .6 })); f.position.set(Math.cos(i * .9) * .022, .064 + (i % 3) * .012, Math.sin(i * .9) * .018); g.add(f); } },
      (g) => { const b = new T.Mesh(new T.SphereGeometry(.036, 24, 18), std(T, { color: 0x8ac0e8, roughness: .05, metalness: .3, transparent: true, opacity: .75 })); b.position.y = .036; const a2 = new T.Mesh(new T.TorusKnotGeometry(.015, .004, 60, 8), laiton); a2.position.y = .036; g.add(a2, b); }
    ];
    e.reperes = Array.from({ length: 8 }, (_, k) => { const g2 = new T.Group(); REPERES[k % 4](g2); g2.position.z = -.085; O.add(g2); return g2; });
    const moi = e.traces.pari ? e.traces.pari.i : ES.etat(e.maintenant()).coureurs.slice().sort((a, b) => b.s - a.s)[0].i;
    e.vue = ES.etat(e.maintenant()).coureurs[moi].s;
    habillage(J);
    if (visite.gain) dire(visite.gain.gagne ? `${ES.COUREURS[visite.gain.vainqueur].nom} a gagné : cinq boutons pour vous` : `La dernière course : victoire de ${ES.COUREURS[visite.gain.vainqueur].nom}`, 7);
    else dire(e.traces.pari ? 'Le vôtre a fait du chemin' : 'Touchez-en un pour parier un bouton', 5);
    pas(1 / 30, J);
  }

  function habillage(J) {
    const e = E, h = document.createElement('div');
    h.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:Georgia,serif;color:#f6e7c4';
    h.innerHTML = '<div class="p" style="position:absolute;left:12%;right:12%;top:6%;height:22px;border:2px dashed #e0b45c;border-radius:14px;background:#1c1230cc"></div><div class="m" style="position:absolute;left:50%;transform:translateX(-50%);bottom:6%;white-space:nowrap;padding:5px 20px;border-radius:20px;background:#1c1230d8;border:1px solid #e0b45c88;font-style:italic;font-size:17px;transition:opacity .5s"></div><div class="b" style="position:absolute;left:14px;bottom:12px;display:flex;gap:3px;align-items:center"></div>';
    const p = h.querySelector('.p');
    e.points = ES.COUREURS.map((c, i) => { const d = document.createElement('button'); d.setAttribute('aria-label', c.nom); d.style.cssText = `pointer-events:auto;position:absolute;top:${i % 2 ? -8 : 2}px;width:24px;height:24px;margin-left:-12px;border-radius:50%;border:2px solid ${c.filet};background:radial-gradient(circle at 35% 30%,#fff,${c.coque} 45%);box-shadow:0 2px 6px #000a;padding:0;cursor:pointer`; d.addEventListener('click', () => { e.vise = i; e.v = 0; }); p.appendChild(d); return d; });
    e.msg = h.querySelector('.m'); e.sac = h.querySelector('.b'); J.hote.appendChild(h); e.habit = h; compter();
  }
  const compter = () => { const n = E.traces.boutons; E.sac.innerHTML = Array.from({ length: Math.min(n, 7) }, () => '<svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="10" fill="#e86a3a" stroke="#f6d488" stroke-width="1.5"/><g fill="#2a1018"><circle cx="8" cy="8" r="1.6"/><circle cx="14" cy="8" r="1.6"/><circle cx="8" cy="14" r="1.6"/><circle cx="14" cy="14" r="1.6"/></g></svg>').join('') + (n > 7 ? `<span>+${n - 7}</span>` : ''); };
  function dire(t, d = 3) { E.msg.textContent = t; E.msg.style.opacity = 1; E.msgFin = E.t + d; }
  const HUMEUR = { sieste: 'fait la sieste', demi: 'a oublié quelque chose et revient sur ses pas', cause: 'bavarde avec un voisin', gourmand: 'goûte la moulure', sprint: 'file comme le vent (à son échelle)', avance: 'avance', depart: 'prend le départ', arrive: 'est arrivé' };

  function pas(dt, J) {
    const e = E; e.t += dt; const etat = ES.etat(e.maintenant());
    if (e.vise != null) { const c = etat.coureurs[e.vise].s; e.vue += (c - e.vue) * Math.min(1, dt * 4); if (Math.abs(c - e.vue) < .01) e.vise = null; }
    else if (!e.geste) { e.vue += e.v * dt; e.v *= Math.exp(-dt * 3); }
    e.vue = Math.max(0, Math.min(ES.TOUR, e.vue));
    for (const c of etat.coureurs) {
      const b = e.betes[c.i], u = b.o.userData, x = c.s - e.vue, dort = c.etat === 'sieste' && !c.fini, bouge = !dort && !c.fini && c.etat !== 'cause' && c.etat !== 'gourmand';
      b.enc = Math.max(0, b.enc - dt); b.saut = Math.max(0, b.saut - dt);
      const vu = Math.abs(x) < 1.2; b.o.visible = vu; b.trace.visible = vu;
      const rampe = bouge ? Math.sin(e.t * 2.6 + b.ph) : 0, sens = c.etat === 'demi' ? Math.PI : 0;
      b.o.position.set(x + rampe * .004, Math.sin(Math.min(1, b.saut * 2) * Math.PI) * .03, b.z); b.o.rotation.y = sens + (sens ? .42 : -.42) + Math.sin(e.t * .5 + b.ph) * .14;
      b.o.scale.set(1 + rampe * .04, 1 - rampe * .025, 1);
      u.cornes.forEach((h, k) => { const cible = b.enc > 1.1 ? .12 : dort ? .35 : 1; h.scale.y += (cible - h.scale.y) * Math.min(1, dt * (b.enc > 1.1 ? 20 : 4)); h.rotation.z = -.22 + Math.sin(e.t * 1.7 + b.ph + k * 2) * .14 - (dort ? .8 : 0); });
      u.coq.rotation.z = .25 + (dort ? Math.sin(e.t * 1.3) * .03 : rampe * .025);
      u.bouton.visible = !!(e.traces.pari && e.traces.pari.i === c.i && e.traces.pari.n === etat.n);
      const L = Math.max(.14, e.depuis ? Math.min(1.5, Math.abs(c.s - e.depuis[c.i])) : .18), s = c.etat === 'demi' ? -1 : 1;
      b.trace.position.set(x - s * (L + .05), .0015, b.z); b.trace.rotation.y = s > 0 ? 0 : Math.PI; if (s < 0) b.trace.position.x = x + L + .05; b.trace.scale.x = L;
      e.ombres.poser(c.i, x - .01, .002, b.z, .085, vu ? .85 : 0);
      e.points[c.i].style.left = (c.s / ES.TOUR * 100) + '%';
      b.s = c.s; b.etat = c.etat;
    }
    for (const a of e.arches) { a.position.x = a.userData.s - e.vue; a.visible = Math.abs(a.position.x) < 1.3; }
    const pas0 = Math.floor(e.vue / .36);
    e.reperes.forEach((g, k) => { const n = pas0 + ((k - pas0) % 8 + 8) % 8 - 4, s = n * .36 + .18; g.position.x = s - e.vue; g.visible = s > 0 && s < ES.TOUR; });
    if (e.decor) { e.decor.papier.offset.x = e.vue * 4; e.decor.bois.offset.x = e.vue * 1.5; e.decor.perles.position.x = -(e.vue % .025); }
    if (e.msgFin && e.t > e.msgFin) { e.msg.style.opacity = 0; e.msgFin = 0; }
    return true;
  }

  function toucher(p, J) {
    const e = E; let mieux = null, dm = Math.max(44, J.L * .06);
    for (let i = 0; i < 5; i++) { const b = e.betes[i]; if (!b.o.visible) continue; const q = J.projeter(b.o.position.x, .065, b.z), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < dm) { dm = d; mieux = i; } }
    if (mieux == null) return;
    const b = e.betes[mieux], c = ES.COUREURS[mieux], s = JX.son;
    if (ES.parier(e.traces, mieux, e.maintenant())) { compter(); b.saut = .5; dire(`Un bouton sur ${c.nom}`, 4); s.note({ f: 880, f2: 1320, d: .2, v: .18 }); s.note({ f: 220, d: .1, v: .12, retard: .15 }); J.garder(); return; }
    b.enc = 1.8; b.saut = .45; dire(`${c.nom} ${HUMEUR[b.etat] || HUMEUR.avance}`, 3.5);
    for (let k = 0; k < 4; k++) s.note({ f: 500 + k * 90, f2: 700 + k * 110, d: .09, v: .1, retard: k * .08, forme: 'triangle' });
    s.note({ f: 300, f2: 180, d: .18, v: .1, retard: .02 });
  }

  JX.jeu({
    nom: 'escargots', objet: { dist: .8, el: -15, champ: 24, cible: [0, .058, 0] },
    preparer, pas,
    bas: (p) => { E.geste = { id: p.id, x0: p.x, y0: p.y, x: p.x, loin: 0, t: performance.now() }; E.v = 0; E.vise = null; },
    bouge: (p, J) => { const G = E && E.geste; if (!G || G.id !== p.id) return; G.loin = Math.max(G.loin, Math.hypot(p.x - G.x0, p.y - G.y0)); const d = -(p.x - G.x) / J.L * .95, t = performance.now(); E.vue += d; E.v = d / Math.max(.016, (t - G.t) / 1000); G.x = p.x; G.t = t; },
    haut: (p, J) => { const G = E && E.geste; if (!G || G.id !== p.id) return; E.geste = null; if (G.loin < 14) { E.v = 0; toucher(p, J); } },
    etat: () => (E ? E.traces : {}),
    fermer: () => { if (E) E.habit.remove(); E = null; }
  });
  ES.courant = () => E;
  /* dans la pièce : pose = un point de la moulure (pos), cap = azimut du regard vers le mur */
  ES.ouvrir = (hote, o = {}) => JX.ouvrir('escargots', hote, Object.assign({ pose: { pos: [0, 0, 0], cap: 0 } }, o));
})(typeof window !== 'undefined' ? window : globalThis);
