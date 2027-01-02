/* La course vue de tout près (jeu `JX` « escargots ») : on glisse le long de la moulure, on s'approche, on parie un bouton, on encourage, on offre une goutte.
   Le monde de cette vue est en millimètres, avec son propre objectif (es-chair) ; JX ne prête que sa toile, son doigt, ses sons et ses traces. */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, JX = r.JX, { mix, borne, doux } = ES.formes, K = ES.chair, D = ES.decor;
  let E = null;
  const HUMEUR = { sieste: 'fait la sieste', demi: 'a oublié quelque chose et revient sur ses pas', cause: 'bavarde avec un voisin', gourmand: 'goûte la moulure', sprint: 'file comme le vent (à son échelle)', avance: 'avance', depart: 'prend le départ', arrive: 'est arrivé' };
  const SCENE = { vexe: 'est vexé', effraye: 'a eu la peur de sa vie', reveillee: 'dormait presque', intrigue: 'voudrait savoir qui vous êtes', ravi: 'est ravi', fier: 'est très fier de son bouton' };
  /* trois paliers ; on descend si l'image traîne, on remonte si elle a de la marge */
  const PALIERS = ES.PALIERS = [
    { nom: 'haute', ech: 1, msaa: 4, flou: 44, ombre: 1024, tous: 1, geo: .8 },
    { nom: 'moyenne', ech: .8, msaa: 4, flou: 28, ombre: 768, tous: 2, geo: .6 },
    { nom: 'légère', ech: .6, msaa: 2, flou: 16, ombre: 512, tous: 3, geo: .45 }
  ];
  const image = (n) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image absente : ' + n)); i.src = (ES.images && ES.images[n]) || (ES.dossier || 'images/') + n + '.webp'; });

  function preparer(J) {
    const T = r.THREE, maintenant = () => (J.options.maintenant ? J.options.maintenant() : Date.now()), visite = ES.visiter(J.lire(), maintenant());
    const e = E = { J, T, t: 0, maintenant, traces: visite.traces, depuis: visite.depuis, v: 0, geste: null, vise: null, suivi: null, w: 1, wBut: 1, betes: [], pret: false, lent: 0, im: 0, palier: borne(visite.traces.palier == null ? 1 : visite.traces.palier, 0, 2), yeux: new T.Vector3() };
    const etat = ES.etat(maintenant()), moi = e.traces.pari ? e.traces.pari.i : etat.coureurs.slice().sort((a, b) => b.s - a.s)[0].i;
    e.suivi = moi; e.vue = etat.coureurs[moi].s * 1000;
    habillage(J);
    if (visite.gain) dire(visite.gain.gagne ? `${ES.COUREURS[visite.gain.vainqueur].nom} a gagné : cinq boutons pour vous` : `La dernière course : victoire de ${ES.COUREURS[visite.gain.vainqueur].nom}`, 7);
    else dire(e.traces.pari ? 'Le vôtre a fait du chemin' : 'Touchez-en un pour parier un bouton', 6);
    /* la toile entière est à nous */
    e.ecran = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ color: 0x0b0a14, depthTest: false })); e.ecran.frustumCulled = false; e.ecran.renderOrder = 99; e.ecran.onBeforeRender = () => {};
    e.ecran.material = new T.ShaderMaterial({ depthTest: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.035,.03,.06,1.);}' }); J.scene.add(e.ecran);
    Promise.all(['env', 'fond', 'bois', 'bois-n', 'peau-n', 'peau-p', 'coquille-n', 'bave-n', 'bave-p'].map(image)).then((im) => { if (E === e) monter(J, e, im); }).catch((x) => { dire('Les escargots sont cachés pour l’instant', 9); if (r.console) r.console.error(x); });
  }

  function monter(J, e, [env, fond, bois, boisN, pn, pp, cn, bn, bp]) {
    const T = e.T, rd = J.rendu, L = e.L = K.lumieres(T), P = PALIERS[e.palier], ca = (i) => K.carte(T, i); K.environnement(T, env, L);
    const C = e.C = { bois: ca(bois), boisN: ca(boisN), peauN: ca(pn), peauP: ca(pp), coqN: ca(cn), baveN: ca(bn), baveP: ca(bp), robes: {} }; C.bois.wrapS = C.boisN.wrapS = C.bois.wrapT = C.boisN.wrapT = T.MirroredRepeatWrapping;
    const S = e.S = new T.Scene(); e.cam = new T.PerspectiveCamera(20, 2, 18, 9000); e.obj = K.objectif(T, rd, L); e.obj.msaa = P.msaa; e.obj.U.uNb.value = P.flou; e.ombre = K.ombre(T, rd, L, P.ombre);
    e.bave = D.bave(T, C); e.sol = new T.Mesh(D.moulure(T), K.bois(T, L, C, e.bave)); e.mur = new T.Mesh(new T.PlaneGeometry(2600, 900), D.mur(T, L)); e.mur.position.set(0, 440, -96); e.fond = K.fond(T, ca(fond)); e.fond.material.uniforms.k.value = 2.5;
    e.pous = [D.poussiere(T, L, C)]; e.pous.push(new T.Group()); for (const m of e.pous[0].children) { const n = m.isInstancedMesh ? m.clone() : new T.Mesh(m.geometry, m.material); n.frustumCulled = false; e.pous[1].add(n); }
    S.add(e.sol, e.mur, e.fond, ...e.pous); e.sol.frustumCulled = e.mur.frustumCulled = false;
    /* ce qui traîne sur la moulure : un clou tous les 400 mm, un bouton perdu de loin en loin */
    e.clous = [0, 1, 2].map(() => { const m = D.clou(T, L, C); S.add(m); return m; }); e.perdus = ['#d8cdbb', '#3f6b7c', '#9c3a2e'].map((c) => { const m = D.bouton(T, L, C, { c }); S.add(m); return m; });
    e.goutte = D.goutte(T, L); e.goutte.visible = false; S.add(e.goutte); e.arches = [0, ES.TOUR * 1000].map((s) => { const a = D.arche(T, L, C); a.userData.s = s; S.add(a); return a; });
    e.betes = ES.COUREURS.map((c, i) => ({ i, c, a: null, p: null, cap: 0, dort: 0 }));
    e.ecran.material.dispose(); e.ecran.material = e.obj.quad; e.pret = true; J.demander();
  }
  /* l'acteur n'existe que s'il est près : sa robe (la plus lourde des cartes) se charge et se rend */
  function approcher(b, pres) {
    const e = E, T = e.T;
    if (pres && !b.a && !b.charge) { b.charge = true; image('coquille-' + b.c.espece).then((im) => { b.charge = false; if (E !== e || b.a) return; e.C.robes[b.c.espece] = K.carte(T, im); b.a = ES.acteur(T, e.L, e.C, Object.assign({ espece: b.c.espece }, ES.NUANCES[b.c.espece]), PALIERS[e.palier].geo); b.co = ES.comedie(T, b.a, b.c.caractere, b.i + 2); b.co.son = bruiter; e.S.add(b.a.groupe); for (let k = 0; k < 20; k++) b.co.pas(.1, { bouge: false, dort: b.dortBut, profond: b.dortBut }); e.J.demander(); }).catch(() => { b.charge = false; }); }
    if (!pres && b.a) { b.pose = 0; e.S.remove(b.a.groupe); b.a.oter(); e.C.robes[b.c.espece].dispose(); delete e.C.robes[b.c.espece]; b.a = b.co = null; }
  }

  /* ——— les sons : du souffle, de la succion, un effort très sérieux ——— */
  function bruiter(quoi, k, A) {
    const s = JX.son, g = A ? Math.sqrt(90 / A.e.long) : 1, n = (o) => s.note(o), b = (o) => s.bruit(o);
    if (quoi === 'sursaut') { b({ f: 900 * g, f2: 240 * g, q: 5, d: .16, v: .16, type: 'bandpass' }); n({ f: 420 * g, f2: 130 * g, d: .14, v: .07 }); b({ f: 1800 * g, q: 9, d: .05, v: .06, type: 'bandpass' }); }
    if (quoi === 'soupir') { b({ f: 700 * g, f2: 260 * g, q: 1.2, d: .95, v: .055, type: 'bandpass', attaque: .25 }); n({ f: 190 * g, f2: 120 * g, d: .7, v: .018 }); }
    if (quoi === 'effort') { n({ f: 150 * g, f2: 215 * g, d: .42, v: .035, forme: 'triangle' }); b({ f: 380 * g, f2: 620 * g, q: 3, d: .5, v: .05, type: 'bandpass', attaque: .2 }); }
    if (quoi === 'mache') b({ f: 2600 * g, q: 7, d: .035, v: .035, type: 'bandpass' });
    if (quoi === 'ventouse') { b({ f: 320 * g, f2: 900 * g, q: 8, d: .07, v: .025, type: 'bandpass' }); }
    if (quoi === 'goutte') { n({ f: 620, f2: 1500, d: .09, v: .09 }); n({ f: 1050 * g, f2: 1500 * g, d: .3, v: .03, retard: .5 }); }
  }

  function habillage(J) {
    const e = E, h = document.createElement('div');
    h.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:Georgia,serif;color:#f6e7c4';
    h.innerHTML = '<div class="p" style="position:absolute;left:10%;right:10%;top:5%;height:3px;border-radius:2px;background:linear-gradient(90deg,#e0b45c33,#e0b45cbb,#e0b45c33)"></div><div class="m" style="position:absolute;left:50%;transform:translateX(-50%);bottom:5%;white-space:nowrap;padding:5px 20px;border-radius:20px;background:#15101fc8;font-style:italic;font-size:17px;transition:opacity .5s"></div><div class="b" style="position:absolute;left:14px;bottom:12px;display:flex;gap:3px;align-items:center"></div><button class="g" aria-label="Une goutte d’eau" style="pointer-events:auto;position:absolute;right:16px;bottom:12px;width:52px;height:52px;border:0;border-radius:50%;background:#15101f99;cursor:pointer;padding:0"><svg width="52" height="52" viewBox="0 0 52 52"><defs><radialGradient id="esg" cx=".38" cy=".72" r=".7"><stop offset="0" stop-color="#f4fbff"/><stop offset=".35" stop-color="#9cc8dc" stop-opacity=".75"/><stop offset="1" stop-color="#24485c" stop-opacity=".9"/></radialGradient></defs><path d="M26 9c5 9 11 14 11 22a11 11 0 0 1-22 0c0-8 6-13 11-22z" fill="url(#esg)"/><ellipse cx="21.5" cy="29" rx="2.2" ry="4" fill="#fff" opacity=".9" transform="rotate(14 21.5 29)"/></svg></button>';
    const p = h.querySelector('.p');
    e.points = ES.COUREURS.map((c, i) => { const d = document.createElement('button'); d.setAttribute('aria-label', c.nom); d.style.cssText = `pointer-events:auto;position:absolute;top:${i % 2 ? -20 : -14}px;width:32px;height:32px;margin-left:-16px;border:0;padding:0;background:none;cursor:pointer`; d.innerHTML = `<span style="display:block;width:20px;height:20px;margin:6px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff8,transparent 32%),repeating-radial-gradient(circle at 56% 58%,${c.coque} 0 3px,#0005 3.2px 3.9px);box-shadow:0 0 0 2px ${c.filet},0 2px 6px #000a"></span>`;
      d.addEventListener('click', () => { if (e.suivi === i) { e.wBut = e.wBut > 1.5 ? 0 : Math.round(e.wBut) + 1; } else { e.vise = i; e.suivi = i; e.v = 0; if (e.wBut < .5) e.wBut = 1; } dire(`${c.nom} ${phrase(i)}`, 3); J.demander(); }); p.appendChild(d); return d; });
    e.msg = h.querySelector('.m'); e.sac = h.querySelector('.b'); h.querySelector('.g').addEventListener('click', () => offrir(e.suivi)); J.hote.appendChild(h); e.habit = h; compter();
  }
  const phrase = (i) => { const b = E.betes[i]; if (b && b.co && b.co.acte && SCENE[b.co.humeur]) return SCENE[b.co.humeur]; const c = ES.etat(E.maintenant()).coureurs[i]; return HUMEUR[c.etat] || HUMEUR.avance; };
  const compter = () => { const n = E.traces.boutons; E.sac.innerHTML = Array.from({ length: Math.min(n, 7) }, () => '<svg width="22" height="22" viewBox="0 0 22 22"><defs><radialGradient id="esb" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#f0a080"/><stop offset=".5" stop-color="#b8402c"/><stop offset="1" stop-color="#6a1c14"/></radialGradient></defs><circle cx="11" cy="11" r="10" fill="url(#esb)"/><circle cx="11" cy="11" r="7.4" fill="none" stroke="#7a2418" stroke-width="1"/><g fill="#3a0f0c"><circle cx="8.7" cy="8.7" r="1.3"/><circle cx="13.3" cy="8.7" r="1.3"/><circle cx="8.7" cy="13.3" r="1.3"/><circle cx="13.3" cy="13.3" r="1.3"/></g></svg>').join('') + (n > 7 ? `<span>+${n - 7}</span>` : ''); };
  function dire(t, d = 3) { E.msg.textContent = t; E.msg.style.opacity = 1; E.msgFin = E.t + d; }

  /* l'âge d'une trace, de 0 (fraîche) à 1 (trois jours) : elle sèche vite, puis lentement */
  const vieux = (ms) => Math.log(1 + ms / 18e4) / Math.log(1 + 2592e5 / 18e4);
  function tracer(e, t) {
    const x0 = e.vue, d = e.bave.ages, n = D.NS, L = e.sol.material.uniforms.uLarge.value;
    for (let i = 0; i < 5; i++) { const q = ES.passage(t, i), b = e.betes[i], esp = ES.formes.ESPECES[b.c.espece]; L[i] = esp.long * .104; for (let k = 0; k < n; k++) { const s = x0 - 620 + 1240 * k / (n - 1), o = (i * n + k) * 4, p = b.p == null ? null : b.p - esp.long * .3; let a = q(s / 1000); if (p != null && b.sens > 0) { if (s > p) a = -1; else if (a < 0) a = 0; } d[o] = a < 0 ? 0 : vieux(a); d[o + 1] = a < 0 ? 0 : 1; } }
    e.bave.tex.needsUpdate = true; e.sol.material.uniforms.uFen.value.set(x0 - 620, 1240); e.trX = x0; e.trT = e.t;
  }

  function offrir(i) {
    const e = E, b = e.betes[i]; if (!b || !b.a || e.chute) return;
    const T = e.T, A = b.a, q = A.peau(.985, .5).p, x = q.x + 7, p = new T.Vector3(x, 0, q.z).applyMatrix4(A.groupe.matrixWorld); e.chute = { t: 0, x: p.x + e.vue, z: p.z, b, y: 70, bu: 0 }; dire(`Une goutte pour ${b.c.nom}`, 3);
  }

  function pas(dt, J) {
    const e = E; e.t += dt; if (e.msgFin && e.t > e.msgFin) { e.msg.style.opacity = 0; e.msgFin = 0; }
    const t = e.maintenant(), etat = ES.etat(t); for (const c of etat.coureurs) e.points[c.i].style.left = (c.s / ES.TOUR * 100) + '%';
    if (!e.pret) return !!e.msgFin;
    const T = e.T, FIN = ES.TOUR * 1000;
    /* où est le regard le long de la moulure */
    const b0 = e.suivi != null ? e.betes[e.suivi] : null, but = b0 ? (b0.p == null ? etat.coureurs[e.suivi].s * 1000 : b0.p) : null;
    if (b0 && !e.geste) { const d = but - e.vue; if (Math.abs(d) > 1500) e.vue = but - Math.sign(d) * 700; e.vue += (but - e.vue) * Math.min(1, dt * 3.2); } else if (!e.geste) { e.vue += e.v * dt; e.v *= Math.exp(-dt * 2.6); if (Math.abs(e.v) < 30) { const p = e.betes.filter((b) => b.a && Math.abs(b.p - e.vue) < 130).sort((a, b) => Math.abs(a.p - e.vue) - Math.abs(b.p - e.vue))[0]; if (p) e.suivi = p.i; } }
    e.vue = borne(e.vue, -60, FIN + 60); e.w += (e.wBut - e.w) * Math.min(1, dt * 2.4);
    const dv = e.vue;

    /* les coureurs */
    e.betes.forEach((b, i) => { const c = etat.coureurs[i], s = c.s * 1000; b.etat = c.fini ? 'arrive' : c.etat; b.dortBut = c.etat === 'sieste' && !c.fini; if (b.p == null || Math.abs(b.p - s) > 400) { b.p = s; b.sens = c.etat === 'demi' ? -1 : 1; b.cap = b.sens > 0 ? 0 : Math.PI; } b.ami = null; });
    for (const b of e.betes) if (b.etat === 'cause') b.ami = e.betes.filter((o) => o !== b && o.etat === 'cause').sort((x, y) => Math.abs(x.p - b.p) - Math.abs(y.p - b.p))[0] || null;
    let pres = 0;
    for (const b of e.betes) {
      const c = etat.coureurs[b.i], s = c.s * 1000, la = ES.formes.ESPECES[b.c.espece].long; b.pres = Math.abs(b.p - dv) < (b.a ? 900 : 620); approcher(b, b.pres); if (!b.a) { b.p = s; continue; } pres++;
      let vise = s, sens = c.etat === 'demi' ? -1 : 1, zz = 0;
      if (b.ami) { const o = b.ami, m = (s + etat.coureurs[o.i].s * 1000) / 2, av = b.p > o.p || (b.p === o.p && b.i > o.i); vise = m + (av ? 1 : -1) * la * .62; sens = av ? -1 : 1; zz = (D.couloir(o.i, m) - D.couloir(b.i, m)) * .42; }
      const marche = b.etat !== 'sieste' && b.etat !== 'arrive' && b.etat !== 'gourmand' && !(b.ami && Math.abs(vise - b.p) < 6);
      const vois = e.betes.filter((o) => o !== b && o.a && Math.abs(o.p - b.p) < 260).sort((x, y) => Math.abs(x.p - b.p) - Math.abs(y.p - b.p))[0], vp = vois ? new T.Vector3().copy(vois.a.tiges[0].centre).applyMatrix4(vois.a.groupe.matrixWorld) : null;
      const al = b.co.pas(dt, { bouge: marche, dort: b.dortBut, profond: b.dortBut, mange: b.etat === 'gourmand', cause: !!b.ami, course: b.etat, oeil: e.yeux, voisin: vp });
      /* il avance au rythme de son pied, sans jamais s'éloigner de sa vraie place */
      const ec = (vise - b.p) * (b.ami ? 1 : sens); b.p += (b.ami ? Math.sign(vise - b.p) * Math.min(Math.abs(vise - b.p), 5 * dt) : sens * al * borne(.9 + ec * .05, .06, 3.2) * dt);
      b.sens = b.ami ? 1 : sens; const capBut = sens > 0 ? 0 : Math.PI; if (!b.pose) { b.pose = 1; b.cap = capBut; b.dz = zz; b.p = vise; } b.cap += borne(capBut - b.cap, -dt * .35, dt * .35); b.dz = mix(b.dz || 0, zz, Math.min(1, dt * .6));
      if (b.vu != null && vois && (b.vu < 0) !== (b.p - vois.p < 0) && b.vuQui === vois.i) { (b.vu < 0 ? vois : b).co.double(vp); } b.vu = vois ? b.p - vois.p : null; b.vuQui = vois ? vois.i : null;
      const z = D.couloir(b.i, b.p) + b.dz; b.a.groupe.position.set(b.p - dv, 0, z); b.a.groupe.rotation.y = -D.cap(b.i, b.p) * Math.cos(b.cap) - b.cap; b.a.groupe.updateMatrixWorld();
      const pari = !!(e.traces.pari && e.traces.pari.i === b.i && e.traces.pari.n === etat.n); if (b.a.pari) { b.cousu = mix(b.cousu == null ? +pari : b.cousu, +pari, Math.min(1, dt * 5)); b.a.pari.visible = b.cousu > .05; b.a.pari.children.forEach((m) => { m.position.y = (1 - b.cousu) * 40; }); }
      for (const m of b.a.mats) m.uniforms.uMouille.value = Math.min(1.25, ES.NUANCES[b.c.espece].peau.mouille + .3 * (b.co.mouille || 0));
    }
    if (e.trX == null || Math.abs(dv - e.trX) > 60 || e.t - e.trT > 1.2) tracer(e, t);

    /* la goutte : elle tombe, s'étale, il la boit */
    if (e.chute) { const g = e.chute, m = e.goutte; g.t += dt; m.visible = true; if (g.y > 0) { g.vy = (g.vy || 0) + 420 * dt; g.y = Math.max(0, g.y - g.vy * dt); if (g.y === 0) { g.pose = 0; g.b.co && g.b.co.goutte(new T.Vector3(g.x - dv, 2, g.z)); } } else { g.pose += dt; if (g.pose > 1.5) g.bu = Math.min(1, g.bu + dt / 7); } const o = g.y > 0 ? 0 : Math.exp(-g.pose * 5) * Math.sin(g.pose * 26) * .35, r0 = 2.6 * Math.cbrt(Math.max(.001, 1 - g.bu)); m.position.set(g.x - dv, g.y > 0 ? g.y : 0, g.z); m.scale.set(r0 * (g.y > 0 ? .82 : 1.25 - o), r0 * (g.y > 0 ? 1.2 : .95 + o * 1.4), r0 * (g.y > 0 ? .82 : 1.25 - o)); m.material.uniforms.uPose.value = g.y > 0 ? 0 : 1; if (g.bu >= 1) { m.visible = false; e.chute = null; } }

    /* ce qui traîne */
    const u = e.sol.material.uniforms; u.uGlisse.value = e.mur.material.uniforms.uGlisse.value = dv;
    e.pous.forEach((m, k) => { const n = Math.floor((dv + 300) / 600) + (k ? (((dv + 300) / 600) % 1 > .5 ? 1 : -1) : 0); m.position.x = n * 600 - dv; });
    const k0 = Math.round(dv / 400); e.clous.forEach((m, k) => { const n = k0 + k - 1; m.position.set(n * 400 + 150 - dv, 0, 78.5 + .6 * Math.sin(n * 7)); m.rotation.y = n * 2.1; m.visible = n * 400 > 0 && n * 400 < FIN; });
    const q0 = Math.round(dv / 1300); e.perdus.forEach((m, k) => { const n = q0 + k - 1, h = Math.sin(n * 12.9898) * 43758.5453, f = h - Math.floor(h); m.position.set(n * 1300 + f * 500 - dv, 0, -74 + f * 12); m.rotation.y = f * 9; m.visible = n > 0 && n * 1300 < FIN - 800; });
    for (const a of e.arches) { a.position.x = a.userData.s - dv; a.visible = Math.abs(a.position.x) < 800; }

    viser(e, dt); mesurer(e, dt); return true;
  }

  /* la caméra : 0 la course, 1 de profil, 2 de face ; elle respire */
  function viser(e, dt) {
    const T = e.T, b = e.suivi != null ? e.betes[e.suivi] : null, la = b ? ES.formes.ESPECES[b.c.espece].long / 98 : .8; e.k = mix(e.k == null ? la : e.k, la, Math.min(1, dt * 2)); const k = e.k, w = e.w, f = doux(1, 2, w), l = doux(1, 0, w), J = e.J;
    const s = Math.cos(b ? b.cap : 0), az = mix(mix(.06, .36, l), .92, f) + .05 * Math.sin(e.t * .13), el = mix(mix(.19, .24, l), .15, f) + .012 * Math.sin(e.t * .19); let d = mix(mix(262 * k, 620, l), 176 * k, f) * (1 + .22 * (e.duo || 0) * (1 - l));
    const zb = b && b.a ? b.a.groupe.position.z : 0, c = e.cible || (e.cible = new T.Vector3()); if (b && b.a) { const h = b.a.peau(.95, .5).p.x / k; e.hx = mix(e.hx == null ? h : e.hx, h, Math.min(1, dt * 2)); } const hx = e.hx == null ? 46 : e.hx; let vx = mix(mix(7 + (hx - 46) * .45, 0, l), .5 * hx + 2, f) * k * s, vy = mix(mix(18 * k, 26, l), 15 * k, f), vz = zb * mix(1, .3, l); const ami = b && b.ami && b.ami.a ? b.ami : null; e.duo = mix(e.duo || 0, ami ? 1 : 0, Math.min(1, dt * 2)); if (ami) { const u = e.duo * (1 - l); vx = mix(vx, (ami.p - b.p) / 2, u); vz = mix(vz, (ami.a.groupe.position.z + zb) / 2, u); }
    if (b && b.a && b.a.tiges[0].centre) { const h = b.a.tiges[0].centre.y; vy += (borne(h, 20 * k, 62 * k) - 38 * k) * .42 * mix(.45, 1, f) * (1 - l); e.haut = mix(e.haut || h, Math.max(h, b.a.tiges[1].centre.y) + 5 * k, Math.min(1, dt * 3)); d *= 1 + .006 / k * Math.max(0, e.haut - 52 * k) * f; vy = Math.max(vy, mix(vy, e.haut - d * Math.tan(e.cam.fov * .00873) * .72, 1 - l)); } c.x = vx; c.y = vy; c.z += (vz - c.z) * Math.min(1, dt * 3); if (dt > .5 || e.im < 2) c.z = vz;
    if (e.cy == null) e.cy = c.y; e.cy = mix(e.cy, c.y, Math.min(1, dt * 1.6)); c.y = e.cy;
    const u2 = (e.duo || 0) * (1 - l), cam = e.cam, ce = Math.cos(el + .36 * u2), A = mix(az * s, .22, u2), a2 = J.L / J.H; cam.position.set(c.x + Math.sin(A) * ce * d, c.y + Math.sin(el + .36 * u2) * d, c.z + Math.cos(A) * ce * d); cam.aspect = a2; cam.fov = mix(19, 22, l) * (2.03 / a2) ** .5; cam.updateProjectionMatrix(); cam.lookAt(c); cam.updateMatrixWorld(); e.yeux.copy(cam.position);
    /* la mise au point : la tête de celui qu'on suit */
    let z = d; if (b && b.a && b.a.tiges[0].centre) { const p = new T.Vector3().copy(b.a.tiges[0].centre).add(b.a.tiges[1].centre).multiplyScalar(.5).applyMatrix4(b.a.groupe.matrixWorld), q = new T.Vector3(c.x, c.y, zb), m = q.lerp(p, mix(.35, .85, f)); z = -m.applyMatrix4(cam.matrixWorldInverse).z; }
    e.z = mix(e.z == null ? z : e.z, z, Math.min(1, dt * 4)); const U = e.obj.U; U.uZ.value = e.z; U.uOuv.value = mix(mix(24, 30, l), 15, f) * (J.H / 657) * PALIERS[e.palier].ech * (J.rendu.getPixelRatio()); U.uMax.value = 11 * Math.max(.6, J.H * J.rendu.getPixelRatio() * PALIERS[e.palier].ech / 657); U.uT.value = e.t;
    /* les bougies : elles suivent le regard avec un peu de retard, et vacillent */
    const fl = (p) => 1 + .035 * Math.sin(e.t * 7.3 + p) + .03 * Math.sin(e.t * 12.1 + p * 2) + .02 * Math.sin(e.t * 3.1 + p), L = e.L, dx = 50 * Math.sin(e.vue * .0021); L.uLP.value[0].set(c.x + 130 + dx, 230, 170 + 2 * Math.sin(e.t * 5)); L.uLC.value[0].set(1, .80, .58).multiplyScalar(30 * fl(0)); L.uLR.value[0] = 14; L.uLP.value[1].set(c.x - 170 + dx * 1.6, 120, -84); L.uLC.value[1].set(1, .66, .36).multiplyScalar(24 * fl(2)); L.uLR.value[1] = 9; L.uLP.value[2].set(c.x + 260 - dx, 92, -82); L.uLC.value[2].set(1, .7, .42).multiplyScalar(16 * fl(4)); L.uLR.value[2] = 8;
  }

  function dessiner(J) {
    const e = E; if (!e || !e.pret) return; const T = e.T, P = PALIERS[e.palier], L = e.L, w = Math.max(64, Math.round(J.toile.width * P.ech)), h = Math.max(32, Math.round(J.toile.height * P.ech)); if (e.obj.w !== w || e.obj.h !== h) e.obj.tailler(w, h);
    /* les boules d'ombre : deux escargots au plus, les plus proches du centre ; les autres ne gardent que leur empreinte */
    const pr = e.betes.filter((b) => b.a).sort((a, b) => Math.abs(a.p - e.vue) - Math.abs(b.p - e.vue)), U = e.sol.material.uniforms; let n = 0; pr.forEach((b, r0) => { const q = new T.Vector3(0, 12, 0).applyMatrix4(b.a.groupe.matrixWorld), dq = q.distanceTo(e.cam.position); q.project(e.cam); b.a.groupe.visible = Math.abs(q.x) < 1 + 75 / (dq * Math.tan(e.cam.fov * .00873) * e.cam.aspect) && q.z < 1; b.a.niveau(dq > 330 || (r0 > 0 && e.w > .5) ? 1 : 0); const B = r0 < 2 ? b.a.boules() : []; while (B.length && B.length < 5) B.push([0, -999, 0, .1]); const o = r0 < 2 ? n : 90; b.a.mCoq.uniforms.uMoi.value.w = o; for (const m of b.a.mats) m.uniforms.uMiens.value = o; B.forEach((v) => L.uOc.value[n++].set(...v)); if (r0 < 2) b.a.pied(6).forEach((v, k) => U.uPied.value[r0 * 6 + k].set(...v)); }); L.uNOc.value = n; U.uNPied.value = Math.min(2, pr.length) * 6;
    const c0 = pr[0]; if (e.im % P.tous === 0 || e.im < 3) { const c = new T.Vector3(c0 ? borne(c0.p - e.vue, -150, 150) : 0, 12, c0 ? c0.a.groupe.position.z : 0); const nv = pr.map((b) => b.a.niveau()); pr.forEach((b) => { b.a.niveau(1); b.a.dos.visible = false; }); e.ombre.rendre(e.S, c, mix(70, 190, doux(1, 0, e.w)), [e.sol, e.fond, e.mur, ...e.pous]); pr.forEach((b, i) => { b.a.niveau(nv[i]); b.a.dos.visible = true; }); }
    e.obj.rendre(e.S, e.cam); J.rendu.setClearColor(0, 0); e.im++;
  }
  /* la tablette suit-elle ? sinon, un palier de moins (les formes changeront à la prochaine visite) */
  function mesurer(e, dt) {
    e.lent += ((dt > .043 ? 1 : 0) - e.lent) * .03; e.vif = (e.vif || 0) + ((dt < .036 ? 1 : 0) - (e.vif || 0)) * .004; if (e.im < 40 || e.J.options.palierFixe) return;
    if (e.lent > .6 && e.palier < 2) changer(e, e.palier + 1); else if (e.vif > .97 && e.palier > 0 && !e.monte) { e.monte = 1; changer(e, e.palier - 1); }
  }
  function changer(e, p) { e.palier = e.traces.palier = p; const P = PALIERS[p]; e.obj.msaa = P.msaa; e.obj.U.uNb.value = P.flou; e.obj.w = 0; e.ombre.oter(); e.ombre = K.ombre(e.T, e.J.rendu, e.L, P.ombre); e.lent = e.vif = 0; e.im = 3; }
  ES.palier = (p) => { if (E && E.pret) changer(E, p); };

  const aEcran = (e, v) => { const p = v.clone().project(e.cam); return { x: (p.x + 1) / 2 * e.J.L, y: (1 - p.y) / 2 * e.J.H }; };
  ES.trouver = (x, y) => { const e = E; let m = null, dm = Math.max(46, e.J.H * .2); for (const b of e.betes) { if (!b.a) continue; const G = b.a.groupe; for (const q of [new e.T.Vector3(0, b.a.e.coq * .45, 0), b.a.tiges[0].centre.clone(), b.a.peau(.9, .5).p]) { const s = aEcran(e, q.applyMatrix4(G.matrixWorld)), d = Math.hypot(s.x - x, s.y - y); if (d < dm) { dm = d; m = b; } } } return m; };
  function toucher(p, J) {
    const e = E; if (!e.pret) return; const b = ES.trouver(p.x, p.y); if (!b) return; const c = b.c, s = JX.son, T = e.T, doigt = new T.Vector3(p.x / J.L * 2 - 1, 1 - p.y / J.H * 2, .5).unproject(e.cam).sub(e.cam.position).normalize().multiplyScalar(e.z * .72).add(e.cam.position);
    if (e.suivi !== b.i) { e.suivi = b.i; e.v = 0; }
    if (ES.parier(e.traces, b.i, e.maintenant())) { compter(); b.cousu = .06; b.co.fier && b.co.fier(); dire(`Un bouton sur ${c.nom}`, 4); s.note({ f: 880, f2: 1320, d: .2, v: .14 }); s.bruit({ f: 1400, q: 6, d: .05, v: .1, type: 'bandpass' }); J.garder(); return; }
    b.co.toucher(doigt); dire(`${c.nom} ${phrase(b.i)}`, 4);
  }

  JX.jeu({
    nom: 'escargots', objet: { dist: .8, el: -15, champ: 24, cible: [0, .058, 0] },
    preparer, pas, dessiner,
    /* glisser de côté : longer la moulure ; de haut en bas : s'approcher ou reculer ; garder le doigt posé : une goutte */
    bas: (p) => { if (!E) return; E.geste = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y, loin: 0, t: performance.now(), t0: performance.now(), w: E.w }; E.v = 0; },
    bouge: (p, J) => { const G = E && E.geste; if (!G || G.id !== p.id || !E.pret) return; const dx = p.x - G.x0, dy = p.y - G.y0; G.loin = Math.max(G.loin, Math.hypot(dx, dy)); if (G.loin < 12) return; if (!G.axe) G.axe = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (G.axe === 'x') { E.suivi = null; const k = mix(1, .35, borne(E.w - .2)) * 620 / J.L, d = -(p.x - G.x) * k, t = performance.now(); E.vue += d; E.v = mix(E.v, d / Math.max(.016, (t - G.t) / 1000), .5); G.t = t; } else E.w = E.wBut = borne(G.w - dy / J.H * 2.6, 0, 2);
      G.x = p.x; G.y = p.y; },
    haut: (p, J) => { const G = E && E.geste; if (!G || G.id !== p.id) return; E.geste = null; if (G.axe === 'y') { E.wBut = Math.round(E.w); return; } if (G.loin < 14) { const b = E.pret && ES.trouver(p.x, p.y); if (performance.now() - G.t0 > 480 && b) { E.suivi = b.i; offrir(b.i); } else toucher(p, J); } },
    etat: () => (E ? E.traces : {}),
    fermer: () => { const e = E; if (!e) return; e.habit.remove(); if (e.pret) { for (const b of e.betes) if (b.a) { e.S.remove(b.a.groupe); b.a.oter(); } e.S.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); for (const c of Object.values(e.C)) if (c.dispose) c.dispose(); for (const c of Object.values(e.C.robes)) c.dispose(); e.L.tEnv.value.dispose(); e.bave.tex.dispose(); e.obj.oter(); e.ombre.oter(); } E = null; }
  });
  ES.courant = () => E;
  /* dans la pièce : pose = un point de la moulure (pos), cap = azimut du regard vers le mur */
  ES.ouvrir = (hote, o = {}) => JX.ouvrir('escargots', hote, Object.assign({ pose: { pos: [0, 0, 0], cap: 0 } }, o));
})(typeof window !== 'undefined' ? window : globalThis);
