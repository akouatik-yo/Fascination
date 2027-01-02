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
    const e = E = { J, T, t: 0, maintenant, traces: visite.traces, depuis: visite.depuis, v: 0, geste: null, vise: null, suivi: null, w: 0, wBut: 0, sol0: 0, orbite: 0, doigts: new Map(), betes: [], pret: false, lent: 0, im: 0, palier: borne(visite.traces.palier == null ? 1 : visite.traces.palier, 0, 2), yeux: new T.Vector3() };
    const etat = ES.etat(maintenant()), moi = e.traces.pari ? e.traces.pari.i : etat.coureurs.slice().sort((a, b) => b.s - a.s)[0].i;
    e.suivi = moi; e.vue = etat.coureurs[moi].s * 1000;
    habillage(J);
    if (visite.gain) dire(visite.gain.gagne ? `${ES.COUREURS[visite.gain.vainqueur].nom} a gagné : cinq boutons pour vous` : `La dernière course : victoire de ${ES.COUREURS[visite.gain.vainqueur].nom}`, 7);
    else dire(e.traces.pari ? 'Le vôtre a fait du chemin' : 'Touchez un coureur pour aller le voir', 6);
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
    e.clous = [0, 1, 2].map(() => { const m = D.clou(T, L, C); S.add(m); return m; }); e.bougies = D.bougies(T); S.add(e.bougies); e.perdus = ['#d8cdbb', '#3f6b7c', '#9c3a2e'].map((c) => { const m = D.bouton(T, L, C, { c }); S.add(m); return m; });
    e.goutte = D.goutte(T, L); e.goutte.visible = false; S.add(e.goutte); e.arches = [0, ES.TOUR * 1000].map((s) => { const a = D.arche(T, L, C); a.userData.s = s; S.add(a); return a; });
    e.betes = ES.COUREURS.map((c, i) => ({ i, c, a: null, p: null, cap: 0, dort: 0 }));
    e.ecran.material.dispose(); e.ecran.material = e.obj.quad; e.pret = true; J.demander();
  }
  /* les cinq restent là (formes et robes allégées) ; la robe entière ne vient que pour celui qu'on regarde de près */
  function approcher(b, pres) {
    const e = E, T = e.T;
    if (!b.a && !b.charge && !e.betes.some((o) => o.charge)) { b.charge = true; image('coquille-' + b.c.espece).then((im) => { b.charge = false; if (E !== e || b.a) return; const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0, 1024, 1024); e.C.robes[b.c.espece] = K.carte(T, c); b.a = ES.acteur(T, e.L, e.C, Object.assign({ espece: b.c.espece }, ES.NUANCES[b.c.espece]), PALIERS[e.palier].geo); b.co = ES.comedie(T, b.a, b.c.caractere, b.i + 2); b.co.son = bruiter; e.S.add(b.a.groupe); for (let k = 0; k < 20; k++) b.co.pas(.1, { bouge: false, dort: b.dortBut, profond: b.dortBut }); e.J.demander(); }).catch(() => { b.charge = false; }); }
    if (!b.a) return; const u = b.a.mCoq.uniforms.tA;
    if (pres && !b.fine && !b.fin) { b.fin = true; image('coquille-' + b.c.espece).then((im) => { b.fin = false; if (E !== e || !b.a) return; b.fine = K.carte(T, im); b.a.mCoq.uniforms.tA.value = b.fine; }).catch(() => {}); }
    if (!pres && b.fine) { u.value = e.C.robes[b.c.espece]; b.fine.dispose(); b.fine = null; }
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
      d.addEventListener('click', () => { if (e.suivi === i) { e.wBut = e.wBut > 1.5 ? 0 : Math.round(e.wBut) + 1; } else { suivre(i); e.wBut = Math.max(1, e.wBut); } dire(`${c.nom} ${phrase(i)}`, 3); J.demander(); }); p.appendChild(d); return d; });
    e.msg = h.querySelector('.m'); e.sac = h.querySelector('.b'); h.querySelector('.g').addEventListener('click', () => offrir(e.suivi)); e.bg = h.querySelector('.g');
    e.bl = document.createElement('button'); e.bl.style.cssText = 'pointer-events:auto;position:absolute;right:76px;bottom:12px;width:52px;height:52px;border:0;border-radius:50%;background:#15101f99;cursor:pointer;padding:0'; e.bl.innerHTML = '<svg width="52" height="52" viewBox="0 0 52 52" fill="none" stroke="#f0dcb0" stroke-width="2" stroke-linecap="round"><path d="M9 35h34" stroke="#c9a860"/>' + [[16, 29, 4.2], [26, 26.5, 6.6], [37, 29, 4.2]].map(([x, y, q]) => `<path d="M${x + q} ${y}a${q} ${q} 0 1 0-${q} ${q}M${x + q * .45} ${y}a${q * .45} ${q * .45} 0 1 0-${q * .45} ${q * .45}"/>`).join('') + '</svg>'; e.bl.addEventListener('click', () => { e.wBut = e.wBut < .5 ? 1 : 0; J.demander(); }); h.appendChild(e.bl);
    e.noms = ES.COUREURS.map((c) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:0;top:0;opacity:0;font-size:14px;line-height:22px;width:22px;height:22px;text-align:center;border-radius:50%;background:#15101fb0;box-shadow:0 0 0 1.5px ${c.filet};will-change:transform`; d.appendChild(document.createTextNode('')); h.appendChild(d); return d; });
    J.hote.appendChild(h); e.habit = h; compter();
  }
  const phrase = (i) => { const b = E.betes[i]; if (b && b.co && b.co.acte && SCENE[b.co.humeur]) return SCENE[b.co.humeur]; const c = ES.etat(E.maintenant()).coureurs[i]; return HUMEUR[c.etat] || HUMEUR.avance; };
  const compter = () => { const n = E.traces.boutons; E.sac.innerHTML = Array.from({ length: Math.min(n, 7) }, () => '<svg width="22" height="22" viewBox="0 0 22 22"><defs><radialGradient id="esb" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#f0a080"/><stop offset=".5" stop-color="#b8402c"/><stop offset="1" stop-color="#6a1c14"/></radialGradient></defs><circle cx="11" cy="11" r="10" fill="url(#esb)"/><circle cx="11" cy="11" r="7.4" fill="none" stroke="#7a2418" stroke-width="1"/><g fill="#3a0f0c"><circle cx="8.7" cy="8.7" r="1.3"/><circle cx="13.3" cy="8.7" r="1.3"/><circle cx="8.7" cy="13.3" r="1.3"/><circle cx="13.3" cy="13.3" r="1.3"/></g></svg>').join('') + (n > 7 ? `<span>+${n - 7}</span>` : ''); };
  function dire(t, d = 3) { E.msg.textContent = t; E.msg.style.opacity = 1; E.msgFin = E.t + d; }

  /* l'âge d'une trace, de 0 (fraîche) à 1 (trois jours) : elle sèche vite, puis lentement */
  const vieux = (ms) => Math.log(1 + ms / 18e4) / Math.log(1 + 2592e5 / 18e4);
  function tracer(e, t) {
    const U = e.sol.material.uniforms, xc = e.cible ? e.cible.x : 0, d = e.bave.ages, n = D.NS, L = U.uLarge.value, l = 1400; e.trDec = U.uDec.value.slice();
    for (let i = 0; i < 5; i++) { const q = ES.passage(t, i), b = e.betes[i], esp = ES.formes.ESPECES[b.c.espece], s0 = xc - l / 2 + e.dv + e.trDec[i], p = b.p == null ? null : b.p - esp.long * .3; L[i] = esp.long * .104; for (let k = 0; k < n; k++) { const s = s0 + l * k / (n - 1), o = (i * n + k) * 4; let a = q(s / 1000); if (p != null && b.sens > 0) { if (s > p) a = -1; else if (a < 0 && s > 0) a = 0; } d[o] = a < 0 ? 0 : vieux(a); d[o + 1] = a < 0 ? 0 : 1; } }
    e.bave.tex.needsUpdate = true; U.uFen.value.set(xc - l / 2, l); e.trX = e.dv; e.trC = xc; e.trT = e.t;
  }
  /* ——— le plan large : l'ordre exact, les écarts réduits d'un même facteur, et de quoi ne pas se marcher dessus ——— */
  const ECART = 34, ETENDUE = 340;
  function ranger(e, etat, dt) {
    const o = e.betes.slice().sort((a, b) => { const A = etat.coureurs[a.i], B = etat.coureurs[b.i]; return (A.rang || 9) - (B.rang || 9) || b.p - a.p || a.i - b.i; }), fini = (b) => etat.coureurs[b.i].fini, g = o.slice(1).map((b, k) => Math.max(0, o[k].p - b.p)), jeu = g.map((x, k) => ECART * (1 - Math.exp(-x / 60)) + (!fini(o[k]) ? 0 : fini(o[k + 1]) ? 26 : 62)), T = g.reduce((a, b) => a + b, 0), k = T > 0 ? Math.min(1, (ETENDUE - jeu.reduce((a, b) => a + b, 0)) / T) : 0;
    let x = 0; const q = o.map((b, n) => (x -= n ? g[n - 1] * k + jeu[n - 1] : 0)), m = (q[0] + q[4]) / 2; o.forEach((b, n) => { b.rang = n + 1; const v = q[n] - m; b.q = b.q == null ? v : mix(b.q, v, Math.min(1, dt * .8)); }); e.ordre = o; e.ech = k;
    /* les fanions, s'ils sont à portée */
    e.arches[1].userData.q = fini(o[0]) ? o.filter(fini).pop().q - ES.formes.ESPECES[o.filter(fini).pop().c.espece].long * .5 - 8 : o[0].q + 70 + k * (ES.TOUR * 1000 - o[0].p); e.arches[0].userData.q = o[4].q - 60 - k * o[4].p;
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
    /* W : part du plan large ; le sol glisse avec celui qu'on suit, sans jamais sauter */
    const W = e.W = doux(1, .12, e.w); ancre(e);

    const dv = e.dv = e.vue + e.sol0, dec = e.sol.material.uniforms.uDec.value;
    /* les coureurs */
    e.betes.forEach((b, i) => { const c = etat.coureurs[i], s = c.s * 1000; b.etat = c.fini ? 'arrive' : c.etat; b.dortBut = c.etat === 'sieste' && !c.fini; if (b.p == null || Math.abs(b.p - s) > 400) { b.p = s; b.sens = c.etat === 'demi' ? -1 : 1; b.cap = b.sens > 0 ? 0 : Math.PI; } b.ami = null; });
    for (const b of e.betes) if (b.etat === 'cause') b.ami = e.betes.filter((o) => o !== b && o.etat === 'cause').sort((x, y) => Math.abs(x.p - b.p) - Math.abs(y.p - b.p))[0] || null;
    ranger(e, etat, e.im < 2 ? 9 : dt);
    const F = e.suivi != null ? e.betes[e.suivi] : null, ax = e.ax = F ? F.q : 0; e.betes.forEach((b) => { b.x = mix(b.p - e.vue, b.q - ax, W); });
    let pres = 0;
    for (const b of e.betes) {
      const c = etat.coureurs[b.i], s = c.s * 1000, la = ES.formes.ESPECES[b.c.espece].long; approcher(b, b === F && e.w > .45); if (!b.a) { b.p = s; continue; } pres++;
      let vise = s, sens = c.etat === 'demi' ? -1 : 1, zz = 0;
      if (b.ami) { const o = b.ami, m = (s + etat.coureurs[o.i].s * 1000) / 2, av = b.p > o.p || (b.p === o.p && b.i > o.i); vise = m + (av ? 1 : -1) * la * .62; sens = av ? -1 : 1; zz = (D.couloir(o.i, m) - D.couloir(b.i, m)) * .42; }
      const marche = b.etat !== 'sieste' && b.etat !== 'arrive' && b.etat !== 'gourmand' && !(b.ami && Math.abs(vise - b.p) < 6);
      if (W < .02 && Math.abs(b.x) > 900 && !b.ami) { b.p = s; b.sens = sens; b.cap = sens > 0 ? 0 : Math.PI; dec[b.i] = b.p - dv - b.x; b.a.groupe.position.x = b.x; b.a.groupe.updateMatrixWorld(); continue; }
      const vois = e.betes.filter((o) => o !== b && o.a && Math.abs(o.x - b.x) < 260).sort((x, y) => Math.abs(x.x - b.x) - Math.abs(y.x - b.x))[0], vp = vois ? new T.Vector3().copy(vois.a.tiges[0].centre).applyMatrix4(vois.a.groupe.matrixWorld) : null;
      const al = b.co.pas(dt, { bouge: marche, dort: b.dortBut, profond: b.dortBut, mange: b.etat === 'gourmand', cause: !!b.ami, course: b.etat, oeil: e.yeux, voisin: vp });
      /* il avance au rythme de son pied, sans jamais s'éloigner de sa vraie place */
      const ec = (vise - b.p) * (b.ami ? 1 : sens); b.p += (b.ami ? Math.sign(vise - b.p) * Math.min(Math.abs(vise - b.p), 5 * dt) : sens * al * borne(.9 + ec * .05, .06, 3.2) * dt);
      b.sens = b.ami ? 1 : sens; const capBut = sens > 0 ? 0 : Math.PI; if (!b.pose) { b.pose = 1; b.cap = capBut; b.dz = zz; b.p = vise; } b.cap += borne(capBut - b.cap, -dt * .35, dt * .35); b.dz = mix(b.dz || 0, zz, Math.min(1, dt * .6));
      if (b.vu != null && vois && (b.vu < 0) !== (b.p - vois.p < 0) && b.vuQui === vois.i) { (b.vu < 0 ? vois : b).co.double(vp); } b.vu = vois ? b.p - vois.p : null; b.vuQui = vois ? vois.i : null;
      const z = D.couloir(b.i, b.p) + b.dz; b.x = mix(b.p - e.vue, b.q - ax, W); dec[b.i] = b.p - dv - b.x; b.a.groupe.position.set(b.x, 0, z); b.a.groupe.rotation.y = -D.cap(b.i, b.p) * Math.cos(b.cap) - b.cap; b.a.groupe.updateMatrixWorld();
      const pari = !!(e.traces.pari && e.traces.pari.i === b.i && e.traces.pari.n === etat.n); if (b.a.pari) { b.cousu = mix(b.cousu == null ? +pari : b.cousu, +pari, Math.min(1, dt * 5)); b.a.pari.visible = b.cousu > .05; b.a.pari.children.forEach((m) => { m.position.y = (1 - b.cousu) * 40; }); }
      for (const m of b.a.mats) m.uniforms.uMouille.value = Math.min(1.25, ES.NUANCES[b.c.espece].peau.mouille + .3 * (b.co.mouille || 0));
    }
    if (e.trX == null || Math.abs(dv - e.trX) > 60 || e.t - e.trT > 1.2 || Math.abs((e.cible ? e.cible.x : 0) - e.trC) > 60 || dec.some((v, i) => Math.abs(v - e.trDec[i]) > 2)) tracer(e, t); else e.sol.material.uniforms.uFen.value.x = e.trC - 700 + e.trX - dv;

    /* la goutte : elle tombe, s'étale, il la boit */
    if (e.chute) { const g = e.chute, m = e.goutte; g.t += dt; m.visible = true; if (g.y > 0) { g.vy = (g.vy || 0) + 420 * dt; g.y = Math.max(0, g.y - g.vy * dt); if (g.y === 0) { g.pose = 0; g.b.co && g.b.co.goutte(new T.Vector3(g.x - dv, 2, g.z)); } } else { g.pose += dt; if (g.pose > 1.5) g.bu = Math.min(1, g.bu + dt / 7); } const o = g.y > 0 ? 0 : Math.exp(-g.pose * 5) * Math.sin(g.pose * 26) * .35, r0 = 2.6 * Math.cbrt(Math.max(.001, 1 - g.bu)); m.position.set(g.x - dv, g.y > 0 ? g.y : 0, g.z); m.scale.set(r0 * (g.y > 0 ? .82 : 1.25 - o), r0 * (g.y > 0 ? 1.2 : .95 + o * 1.4), r0 * (g.y > 0 ? .82 : 1.25 - o)); m.material.uniforms.uPose.value = g.y > 0 ? 0 : 1; if (g.bu >= 1) { m.visible = false; e.chute = null; } }

    /* ce qui traîne */
    const u = e.sol.material.uniforms; u.uGlisse.value = e.mur.material.uniforms.uGlisse.value = dv;
    e.pous.forEach((m, k) => { const n = Math.floor((dv + 300) / 600) + (k ? (((dv + 300) / 600) % 1 > .5 ? 1 : -1) : 0); m.position.x = n * 600 - dv; });
    const k0 = Math.round(dv / 400); e.clous.forEach((m, k) => { const n = k0 + k - 1; m.position.set(n * 400 + 150 - dv, 0, 78.5 + .6 * Math.sin(n * 7)); m.rotation.y = n * 2.1; });
    const q0 = Math.round(dv / 1300); e.perdus.forEach((m, k) => { const n = q0 + k - 1, h = Math.sin(n * 12.9898) * 43758.5453, f = h - Math.floor(h); m.position.set(n * 1300 + f * 500 - dv, 0, -74 + f * 12); m.rotation.y = f * 9; });
    for (const a of e.arches) { a.position.x = mix(a.userData.s - e.vue, a.userData.q - ax, W); a.visible = Math.abs(a.position.x) < 800; }

    viser(e, dt); nommer(e); mesurer(e, dt); return true;
  }

  /* changer de coureur : de loin, tout glisse d'un bloc avec la caméra, on n'y voit rien ; de près, on va le voir */
  function ancre(e) { if (e.suivi == null && e.w < .9) { const p = e.betes.slice().sort((a, b) => Math.abs(a.p - e.vue) - Math.abs(b.p - e.vue))[0]; if (p && p.p != null) { e.suivi = p.i; } } }
  function suivre(i) {
    const e = E, b = e.betes[i], a = e.suivi != null ? e.betes[e.suivi] : null; e.v = 0; if (!b || e.suivi === i) { e.suivi = i; return; }
    if (e.pret && a && b.q != null && (e.W || 0) > .9) { const avant = e.vue + e.sol0; e.vue = b.p; e.sol0 = avant + b.q - a.q - e.vue; } e.suivi = i;
  }
  /* la caméra : 0 la course (longue focale, les cinq), 1 de profil, 2 de face ; elle respire */
  function viser(e, dt) {
    const T = e.T, b = e.suivi != null ? e.betes[e.suivi] : null, la = b ? ES.formes.ESPECES[b.c.espece].long / 98 : .8; e.k = mix(e.k == null ? la : e.k, la, Math.min(1, dt * 2)); const k = e.k, w = e.w, f = doux(1, 2, w), l = e.W, J = e.J, a2 = J.L / J.H;
    const s = Math.cos(b ? b.cap : 0), az = mix(.06, .92, f) + .05 * Math.sin(e.t * .13), el0 = mix(.19, .15, f) + .012 * Math.sin(e.t * .19); let d = mix(262 * k, 176 * k, f) * (1 + .22 * (e.duo || 0));
    const fv0 = 19 * (2.03 / a2) ** .5, zb = b && b.a ? b.a.groupe.position.z : 0, c = e.cible || (e.cible = new T.Vector3()); if (b && b.a) { const h = b.a.peau(.95, .5).p.x / k; e.hx = mix(e.hx == null ? h : e.hx, h, Math.min(1, dt * 2)); } const hx = e.hx == null ? 46 : e.hx; let vx = mix(7 + (hx - 46) * .45, .5 * hx + 2, f) * k * s, vy = mix(18 * k, 15 * k, f), vz = zb; const ami = b && b.ami && b.ami.a ? b.ami : null; e.duo = mix(e.duo || 0, ami ? 1 : 0, Math.min(1, dt * 2)); if (ami) { vx = mix(vx, (ami.x - b.x) / 2, e.duo); vz = mix(vz, (ami.a.groupe.position.z + zb) / 2, e.duo); }
    if (b && b.a && b.a.tiges[0].centre) { const h = b.a.tiges[0].centre.y; vy += (borne(h, 20 * k, 62 * k) - 38 * k) * .42 * mix(.45, 1, f); e.haut = mix(e.haut || h, Math.max(h, b.a.tiges[1].centre.y) + 5 * k, Math.min(1, dt * 3)); d *= 1 + .006 / k * Math.max(0, e.haut - 52 * k) * f; vy = Math.max(vy, e.haut - d * Math.tan(fv0 * .00873) * .72); }
    e.cy = mix(e.cy == null ? vy : e.cy, vy, Math.min(1, dt * 1.6)); e.cz = mix(e.cz == null || e.im < 2 ? vz : e.cz, vz, Math.min(1, dt * 3)); const u2 = e.duo || 0;
    /* du large au gros plan : la hauteur du cadre et la focale glissent ensemble, sans coupure */
    const hp = 2 * d * Math.tan(fv0 * .00873), hl = Math.max(226, 500 / a2), h = Math.exp(mix(Math.log(hp), Math.log(hl), l)), fov = mix(fv0, 11, l); d = h / 2 / Math.tan(fov * .00873);
    c.set(mix(vx, -(e.ax || 0) + 2, l), mix(e.cy, 24, l), mix(e.cz, -4, l)); const el = mix(el0 + .36 * u2, .40, l), A = mix(mix(az * s, .22, u2), .56 + e.orbite + .03 * Math.sin(e.t * .11), l), ce = Math.cos(el), cam = e.cam; cam.position.set(c.x + Math.sin(A) * ce * d, c.y + Math.sin(el) * d, c.z + Math.cos(A) * ce * d); cam.aspect = a2; cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(c); cam.updateMatrixWorld(); e.yeux.copy(cam.position);
    /* la mise au point : la tête de celui qu'on suit */
    let z = d; if (b && b.a && b.a.tiges[0].centre) { const p = new T.Vector3().copy(b.a.tiges[0].centre).add(b.a.tiges[1].centre).multiplyScalar(.5).applyMatrix4(b.a.groupe.matrixWorld), q = new T.Vector3(c.x, c.y, zb), m = q.lerp(p, mix(.35, .85, f)); z = mix(-m.applyMatrix4(cam.matrixWorldInverse).z, d, l); }
    e.z = l > .01 || e.z == null ? z : mix(e.z, z, Math.min(1, dt * 4)); const U = e.obj.U; U.uZ.value = e.z; U.uOuv.value = mix(mix(24, 15, f), 26, l) * (J.H / 657) * PALIERS[e.palier].ech * (J.rendu.getPixelRatio()); U.uMax.value = 11 * Math.max(.6, J.H * J.rendu.getPixelRatio() * PALIERS[e.palier].ech / 657); U.uT.value = e.t; e.bougies.material.uniforms.k.value = .8 * l * l; e.mur.material.uniforms.uDoux.value = l; e.bougies.material.uniforms.t.value = e.t; e.bougies.position.x = c.x; e.bougies.visible = l > .02;
    /* les bougies : elles suivent le regard avec un peu de retard, et vacillent */
    const fl = (p) => 1 + .035 * Math.sin(e.t * 7.3 + p) + .03 * Math.sin(e.t * 12.1 + p * 2) + .02 * Math.sin(e.t * 3.1 + p), L = e.L, dx = 50 * Math.sin(e.dv * .0021), g = mix(1, 1.9, l), g2 = mix(1, 3.4, l); L.uLP.value[0].set(c.x + (130 + dx) * g, 230 * g, (170 + 2 * Math.sin(e.t * 5)) * g); L.uLC.value[0].set(1, .80, .58).multiplyScalar(30 * fl(0) * g2); L.uLR.value[0] = 14 * g; L.uLP.value[1].set(c.x - 170 * g + dx * 1.6, 120, -84); L.uLC.value[1].set(1, .66, .36).multiplyScalar(24 * fl(2) * mix(1, 1.5, l)); L.uLR.value[1] = 9; L.uLP.value[2].set(c.x + 260 * mix(1, 1.15, l) - dx, 92, -82); L.uLC.value[2].set(1, .7, .42).multiplyScalar(16 * fl(4) * mix(1, 1.4, l)); L.uLR.value[2] = 8;
  }

  /* de loin, un petit rang au-dessus de chacun */
  function nommer(e) {
    const o = doux(.5, .95, e.W); e.noms.forEach((d, i) => { const b = e.betes[i]; d.style.opacity = b.a ? o : 0; if (o < .01 || !b.a) return; const q = aEcran(e, new e.T.Vector3(-6, b.a.e.coq * .98 + 9, 0).applyMatrix4(b.a.groupe.matrixWorld)); d.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`; if (d.r !== b.rang) { d.r = b.rang; d.firstChild.textContent = b.rang; } });
    const g = e.wBut < .5; if (e.hgu !== g) { e.hgu = g; e.bg.style.display = g ? 'none' : ''; e.bl.setAttribute('aria-label', g ? 'S’approcher' : 'Voir toute la course'); e.bl.firstChild.style.opacity = g ? .45 : 1; }
  }
  const metres = (mm) => mm < 1000 ? Math.round(mm / 10) + ' cm' : (mm / 1000).toFixed(mm < 1e4 ? 1 : 0).replace('.', ',') + ' m';
  const place = (b) => { const o = E.ordre, n = b.rang, v = n > 1 ? o[n - 2] : o[1], d = Math.abs(v.p - b.p), c = b.c.nom, A = ES.etat(E.maintenant()).coureurs[b.i]; if (A.fini) return `${c} est arrivé${n > 1 ? `, ${n}e` : ' le premier'}`; return d < 25 ? `${c}, côte à côte avec ${v.c.nom}` : n === 1 ? `${c} en tête, ${metres(d)} devant ${v.c.nom}` : `${c}, ${n}e, à ${metres(d)} de ${v.c.nom}`; };

  function dessiner(J) {
    const e = E; if (!e || !e.pret) return; const T = e.T, P = PALIERS[e.palier], L = e.L, w = Math.max(64, Math.round(J.toile.width * P.ech)), h = Math.max(32, Math.round(J.toile.height * P.ech)); if (e.obj.w !== w || e.obj.h !== h) e.obj.tailler(w, h);
    /* les boules d'ombre : de près deux escargots détaillés, de loin les cinq, plus simplement */
    const pr = e.betes.filter((b) => b.a).sort((a, b) => Math.abs(a.x) - Math.abs(b.x)), U = e.sol.material.uniforms, large = e.W > .5, nb = large ? 5 : 2, nc = large ? 1 : 4, np = large ? 3 : 6; U.uPas.value = np; let n = 0;
    pr.forEach((b, r0) => {
      const q = new T.Vector3(0, 12, 0).applyMatrix4(b.a.groupe.matrixWorld), dq = q.distanceTo(e.cam.position); q.project(e.cam); b.a.groupe.visible = Math.abs(q.x) < 1 + 75 / (dq * Math.tan(e.cam.fov * .00873) * e.cam.aspect) && q.z < 1; b.a.niveau(dq > 560 || r0 > 0 || large ? 1 : 0);
      let B = r0 < nb ? b.a.boules() : []; if (large && B.length > 2) B = [B[0], B[3]]; while (B.length && B.length < nc + 1) B.push([0, -999, 0, .1]);
      const o = r0 < nb ? n : 90; b.a.mCoq.uniforms.uMoi.value.w = o; for (const m of b.a.mats) { m.uniforms.uMiens.value = o; m.uniforms.uCorps.value = nc; } B.forEach((v) => L.uOc.value[n++].set(...v)); if (r0 < nb) b.a.pied(np).forEach((v, k) => U.uPied.value[r0 * np + k].set(...v));
    }); L.uNOc.value = n; U.uNPied.value = Math.min(nb, pr.length) * np;
    const c0 = pr[0]; if (e.im % P.tous === 0 || e.im < 3) { const c = new T.Vector3(mix(c0 ? borne(c0.x, -150, 150) : 0, e.cible.x, e.W), 12, (c0 ? c0.a.groupe.position.z : 0) * (1 - e.W)), nv = pr.map((b) => b.a.niveau()); pr.forEach((b) => { b.a.niveau(1); b.a.ombrer(true); }); e.ombre.rendre(e.S, c, mix(70, 265, e.W), [e.sol, e.fond, e.mur, e.bougies, ...e.pous, ...(large ? e.clous.concat(e.perdus) : [])]); pr.forEach((b, i) => { b.a.niveau(nv[i]); b.a.ombrer(false); }); }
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
    if (e.w < .6) { suivre(b.i); e.wBut = 1; dire(place(b) + (!(e.traces.pari && e.traces.pari.n === ES.numero(e.maintenant())) && e.traces.boutons > 0 && !e.betes.some((o) => o.etat === 'arrive') ? ' · touchez-le pour parier un bouton' : ''), 6); s.note({ f: 520, f2: 660, d: .12, v: .05 }); return; }
    if (e.suivi !== b.i) suivre(b.i);
    if (ES.parier(e.traces, b.i, e.maintenant())) { compter(); b.cousu = .06; b.co.fier && b.co.fier(); dire(`Un bouton sur ${c.nom}`, 4); s.note({ f: 880, f2: 1320, d: .2, v: .14 }); s.bruit({ f: 1400, q: 6, d: .05, v: .1, type: 'bandpass' }); J.garder(); return; }
    b.co.toucher(doigt); dire(`${c.nom} ${phrase(b.i)}`, 4);
  }

  JX.jeu({
    nom: 'escargots', objet: { dist: .8, el: -15, champ: 24, cible: [0, .058, 0] },
    preparer, pas, dessiner,
    /* glisser de côté : longer la moulure (de loin : tourner un peu autour) ; pincer, ou de haut en bas : s'approcher ou reculer ; garder le doigt posé : une goutte */
    bas: (p) => { if (!E) return; E.doigts.set(p.id, p); if (E.doigts.size === 2) { const [a, b] = [...E.doigts.values()]; E.geste = null; E.pince = { d: Math.hypot(a.x - b.x, a.y - b.y), w: E.w }; return; } if (E.pince) return; E.geste = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y, loin: 0, t: performance.now(), t0: performance.now(), w: E.w }; E.v = 0; },
    bouge: (p, J) => { if (E && E.doigts.has(p.id)) E.doigts.set(p.id, p); if (E && E.pince && E.doigts.size > 1) { const [a, b] = [...E.doigts.values()]; E.w = E.wBut = borne(E.pince.w + Math.log2(Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(20, E.pince.d)) * 1.25, 0, 2); return; } const G = E && E.geste; if (!G || G.id !== p.id || !E.pret) return; const dx = p.x - G.x0, dy = p.y - G.y0; G.loin = Math.max(G.loin, Math.hypot(dx, dy)); if (G.loin < 12) return; if (!G.axe) G.axe = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (G.axe === 'x' && E.w < .5) { E.orbite = borne(E.orbite + (p.x - G.x) / J.L * -.9, -.5, .55); } else if (G.axe === 'x') { E.suivi = null; const k = mix(1, .35, borne(E.w - .2)) * 620 / J.L, d = -(p.x - G.x) * k, t = performance.now(); E.vue += d; E.v = mix(E.v, d / Math.max(.016, (t - G.t) / 1000), .5); G.t = t; } else E.w = E.wBut = borne(G.w - dy / J.H * 2.6, 0, 2);
      G.x = p.x; G.y = p.y; },
    haut: (p, J) => { if (E) { E.doigts.delete(p.id); if (E.pince) { if (!E.doigts.size) { E.pince = null; E.wBut = Math.round(E.w); } return; } } const G = E && E.geste; if (!G || G.id !== p.id) return; E.geste = null; if (G.axe === 'y') { E.wBut = Math.round(E.w); return; } if (G.loin < 14) { const b = E.pret && ES.trouver(p.x, p.y); if (performance.now() - G.t0 > 480 && b && E.w > .6) { suivre(b.i); offrir(b.i); } else toucher(p, J); } },
    etat: () => (E ? E.traces : {}),
    fermer: () => { const e = E; if (!e) return; e.habit.remove(); if (e.pret) { for (const b of e.betes) if (b.a) { e.S.remove(b.a.groupe); b.a.oter(); if (b.fine) b.fine.dispose(); } e.S.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); for (const c of Object.values(e.C)) if (c.dispose) c.dispose(); for (const c of Object.values(e.C.robes)) c.dispose(); e.L.tEnv.value.dispose(); e.bave.tex.dispose(); e.obj.oter(); e.ombre.oter(); } E = null; }
  });
  ES.courant = () => E;
  /* dans la pièce : pose = un point de la moulure (pos), cap = azimut du regard vers le mur */
  ES.ouvrir = (hote, o = {}) => JX.ouvrir('escargots', hote, Object.assign({ pose: { pos: [0, 0, 0], cap: 0 } }, o));
})(typeof window !== 'undefined' ? window : globalThis);
