/* pi-jeu.js : « la pince trop tendre » posée dans la pièce (contrat JX). Glisser pour placer, toucher pour descendre. */
(function (r) {
  'use strict';
  const PI = r.PI = r.PI || {};
  let T, M, mach, peaux = {}, file = [], scene = null, doigt = null, S;
  const tous = () => PI.PELUCHES.map((d) => d.id), def = (id) => PI.PELUCHES.find((d) => d.id === id), base = (id) => id.replace(/2$/, '');
  /* paliers de fourrure : [coques devant, coques au milieu, combien devant, combien au milieu] */
  const PALIERS = [[4, 2, 8, 0], [3, 2, 7, 0], [2, 2, 0, 0]];

  const voix = (P, n = 2, monte = 1.25) => { const f = P.def.voix; for (let i = 0; i < n; i++) S.note({ f: f * (1 + i * .12), f2: f * monte * (1 + i * .12), d: .13, v: .09, forme: 'triangle', retard: i * .11 }); };
  const ronron = () => { S.note({ f: 92, f2: 86, d: .14, v: .035, forme: 'sawtooth' }); S.bruit({ f: 900, q: 6, d: .08, v: .015 }); };
  const jingle = (n) => [0, 4, 7, 12, 16, 19].slice(0, 3 + n).forEach((d, i) => S.note({ f: 523 * Math.pow(2, d / 12), d: .5, v: .1, retard: i * .09 }));

  function evenements(J) {
    for (const e of M.ev) {
      if (e.k === 'descend') { mach.t = 0; mach.piece.visible = true; S.note({ f: 1760, d: .25, v: .07 }); S.note({ f: 2637, d: .3, v: .05, retard: .07 }); voix({ def: { voix: 300 } }, 1); }
      else if (e.k === 'serre') S.bruit({ f: 300, f2: 180, d: .3, v: .1, type: 'lowpass' });
      else if (e.k === 'pris') voix(e.P, 1, 1.5);
      else if (e.k === 'vide') S.note({ f: 330, f2: 250, d: .25, v: .07 });
      else if (e.k === 'decroche') { S.bruit({ f: 2200, q: 3, d: .05, v: .08 }); voix(e.P, 1, .7); }
      else if (e.k === 'morte') S.note({ f: 240, f2: 90, d: .55, v: .1, forme: 'triangle' });
      else if (e.k === 'pousse') voix(e.P, 2, 1.1);
      else if (e.k === 'lache') S.bruit({ f: 600, f2: 200, d: .2, v: .06 });
      else if (e.k === 'gagne') gagner(J, e.P);
    }
    M.ev.length = 0;
  }
  function gagner(J, P) {
    if (J.gagnes.includes(P.id)) return;
    J.gagnes.push(P.id); const m = peaux[P.id]; delete peaux[P.id]; if (!m) return;
    J.objet.remove(m); m.userData.liberer(); file.push({ id: P.id, def: P.def }); J.garder();
  }

  /* ── son moment à elle : en gros plan devant nous, elle s'ébroue, nous regarde, fait ce qu'elle seule sait faire ── */
  function fete(J) {
    const F = {}, fond = new T.Mesh(new T.PlaneGeometry(6, 4), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
    const c = document.createElement('canvas'); c.width = 512; c.height = 342; const x = c.getContext('2d');
    const g = x.createRadialGradient(256, 180, 10, 256, 180, 190); g.addColorStop(0, 'rgba(255,190,120,.92)'); g.addColorStop(.28, 'rgba(120,56,80,.88)'); g.addColorStop(1, 'rgba(8,8,26,.86)'); x.fillStyle = g; x.fillRect(0, 0, 512, 342);
    x.save(); x.translate(256, 180); x.fillStyle = 'rgba(255,220,150,.08)'; for (let i = 0; i < 18; i++) { x.rotate(Math.PI / 9); x.beginPath(); x.moveTo(0, 0); x.lineTo(200, -14); x.lineTo(200, 14); x.fill(); } x.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; fond.material.map = t; fond.renderOrder = 8; fond.visible = false; J.scene.add(fond);
    const n = 60, pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); pg.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [[1, .8, .3], [1, .5, .55], [.6, .85, 1]][i % 3]).flat(), 3));
    const e = document.createElement('canvas'); e.width = e.height = 32; const y = e.getContext('2d'); y.fillStyle = '#fff'; y.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, d = i % 2 ? 4 : 15; y.lineTo(16 + Math.cos(q) * d, 16 + Math.sin(q) * d); } y.fill();
    const pluie = new T.Points(pg, new T.PointsMaterial({ size: .03, vertexColors: true, map: new T.CanvasTexture(e), transparent: true, depthWrite: false })); pluie.renderOrder = 9; pluie.frustumCulled = false; pluie.visible = false; J.scene.add(pluie);
    const lum = new T.PointLight(0xffdcb0, 0, 1.6, 2); J.scene.add(lum);
    F.fond = fond; F.pluie = pluie; F.lum = lum; F.cours = null;
    /* pendant le gros plan la machine ne bouge plus pour nos yeux : une seule image d'elle, posée derrière */
    const image = document.createElement('canvas'), vue = new T.CanvasTexture(image); vue.premultiplyAlpha = true; vue.generateMipmaps = false; vue.minFilter = T.LinearFilter;
    const plan = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: vue } }, depthTest: false, depthWrite: false, blending: T.NoBlending,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}' }));
    plan.frustumCulled = false; plan.renderOrder = -20; plan.visible = false; J.scene.add(plan); F.caches = [];
    F.figer = () => {
      J.rendu.render(J.scene, J.cam); image.width = J.toile.width; image.height = J.toile.height; image.getContext('2d').drawImage(J.toile, 0, 0); vue.dispose(); vue.needsUpdate = true;
      J.objet.traverse((o) => { if ((o.isMesh || o.isPoints) && o.visible) { o.visible = false; F.caches.push(o); } }); plan.visible = true;     /* les lampes, elles, restent */
    };
    F.rendre = () => { for (const o of F.caches) o.visible = true; F.caches = []; plan.visible = false; };
    return F;
  }
  const doux = (v) => v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v);
  function jouerFete(J, dt) {
    const F = J.fete;
    if (!F.cours) {
      if (!file.length || M.pince.etat === 'lache') return false;
      F.figer();
      const s = file.shift(), m = PI.peluche(T, s.def, 22, true); m.material.userData.jx = 1; m.renderOrder = 8.5; J.scene.add(m);
      F.cours = { ...s, m, t: 0, k: J.gagnes.length }; F.fond.visible = F.pluie.visible = true; jingle(2);
    }
    const s = F.cours, m = s.m, t = s.t += dt, cam = J.cam, id = base(s.id);
    cam.updateMatrixWorld(); const avant = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion.setFromRotationMatrix(cam.matrixWorld)), haut = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), droite = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const ty = 1 / cam.projectionMatrix.elements[5], d = .52 / (2 * ty * .78), centre = cam.position.clone().addScaledVector(avant, d);
    /* arrivée par le bas avec un petit dépassement, puis départ vers sa place */
    const a = doux(t / .55), rebond = Math.sin(Math.min(1, t / .55) * Math.PI) * .25, part = doux((t - 4.3) / .8);
    const pos = centre.clone().addScaledVector(haut, -(1 - a) * d * ty * 1.9 + rebond * .09 - .015).addScaledVector(haut, -part * d * ty * .72).addScaledVector(droite, part * d * ty * 1.75);
    let tx = 0, tyy = 0, cli = (t % 1.9) < .12 ? 1 : 0, roule = 0, tang = 0, vire = 0, saut = 0, ex = 1, ey = 1; const D = [];
    const K = PI.TAILLE, vers = (i, x, y, z, q = 1) => { D[i] = [x * K * q, y * K * q, z * K * q]; };
    if (t > .55 && t < 1.5) { const u = (t - .55) / .95, q = Math.sin(u * Math.PI); roule = Math.sin(t * 34) * .34 * q; tx = Math.sin(t * 34 + 1.2) * .5 * q; cli = 1; ex = 1 + Math.sin(t * 68) * .05 * q; ey = 2 - ex; for (const i of [2, 3, 4]) vers(i, Math.sin(t * 34 - 1 + i) * .022 * q, Math.cos(t * 30 + i) * .012 * q, 0); }
    else if (t >= 1.5 && t < 2.3) { tyy = .16; tx = Math.sin((t - 1.5) * 3.9) * .14; roule = .1 * Math.sin((t - 1.5) * 3); cli = (t > 1.95 && t < 2.08) ? 1 : 0; }
    else if (t >= 2.3 && t < 4.3) {
      const u = t - 2.3, q = doux(u / .35) * (1 - doux((u - 1.65) / .35));
      if (id === 'dragon') { roule = 1.45 * q; tyy = -.4 * q; cli = (u > .5 && u < 1.2) ? 1 : 0; saut = -.04 * q; }                     /* elle fait la morte */
      else if (id === 'chouette') { cli = q > .4 ? 1 : 0; tyy = (-.22 + .08 * Math.sin(u * 5)) * q; roule = .14 * Math.sin(u * 2.4) * q; }  /* et se rendort */
      else if (id === 'mouton' || id === 'blaireau') { const k = id === 'mouton' ? 1 : 1; vers(2, .022, .13, .035, q * k); vers(3, -.022, .13, .035, q * k); cli = q > .5 ? 1 : 0; tyy = -.2 * q; vire = Math.sin(u * 7) * .08 * q; }  /* elle se cache les yeux */
      else if (id === 'nouk') { const b = Math.abs(Math.sin(u * 6.2)); saut = b * .1 * q; ey = 1 + (b - .5) * .22 * q; ex = 2 - ey; tyy = .15 * q; vire = Math.sin(u * 3.1) * .25 * q; vers(4, Math.sin(u * 12) * .03, 0, 0, q); }
      else if (id === 'machin') { tyy = (u < .8 ? -.35 : .3) * q; cli = u < .8 ? 1 : 0; saut = u > .9 ? Math.abs(Math.sin((u - .9) * 7)) * .08 * q : 0; vire = u > .9 ? (u - .9) * 6.28 * 1.25 : 0; if (u > 1.9) vire = 0; }   /* timide, puis folle de joie */
      else if (id === 'escargot') { const r2 = doux(u / .5) * (1 - doux((u - 1.1) / .15)); vers(1, 0, -.035, -.075, r2); vers(4, -.02, -.1, -.09, r2); cli = r2 > .6 ? 1 : 0; saut = u > 1.15 && u < 1.5 ? Math.sin((u - 1.15) * 9) * .05 : 0; }
      else if (id === 'kraken' || id === 'meduse') { for (let i = 2; i < 7; i++) vers(i, Math.cos(u * 7 + i) * .025, (Math.sin(u * 9 + i * 1.7) * .03 + .025), Math.sin(u * 7 + i) * .025, q); vire = Math.sin(u * 2.2) * .5 * q; saut = (.03 + Math.sin(u * 4) * .02) * q; }
      else if (id === 'dinde') { vers(4, 0, .04, .01, q); vire = Math.sin(u * 3) * .75 * q; tx = Math.sin(u * 17) * .22 * q; }                   /* il fait la roue */
      else if (id === 'baleine') { vers(4, 0, .03 + Math.sin(u * 14) * .025, 0, q); tang = -.25 * q; saut = (.04 + Math.sin(u * 3.4) * .025) * q; }   /* la queue bat, le jet monte */
      else if (id === 'galet') { vire = doux(u / 1.5) * Math.PI * 2; saut = Math.sin(Math.min(1, u / 1.5) * Math.PI) * .08; }                  /* il tourne comme un caillou content */
    }
    if (t > .55 && !s.dit1) { s.dit1 = 1; S.bruit({ f: 1500, q: .8, d: .7, v: .07 }); }
    if (t > 1.55 && !s.dit2) { s.dit2 = 1; voix({ def: s.def }, 3); }
    if (t > 2.4 && !s.dit3) { s.dit3 = 1; voix({ def: s.def }, 2, id === 'dragon' || id === 'chouette' ? .5 : 1.5); }
    const az = (J.vue.az - J.pose.cap) * Math.PI / 180, face = -az - J.pose.cap * Math.PI / 180;
    m.userData.poser(tx, tyy, cli, D);
    m.position.copy(pos).addScaledVector(haut, saut);
    m.rotation.set(J.vue.el * Math.PI / 180 * .7 + tang, face - .18 + vire, roule, 'YXZ');
    m.scale.set(ex, ey, ex).multiplyScalar((.35 + .65 * a) * (1 - .8 * part));
    F.fond.position.copy(cam.position).addScaledVector(avant, d + .4); F.fond.quaternion.copy(cam.quaternion);
    F.fond.scale.setScalar((d + .4) * ty * 2.1 / 2.2); F.fond.material.opacity = doux(t / .4) * (1 - doux((t - 4.2) / .6));
    F.lum.position.copy(centre).addScaledVector(avant, -.4).addScaledVector(haut, .28).addScaledVector(droite, -.3); F.lum.intensity = .8 * F.fond.material.opacity;
    const p = F.pluie.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const h = (i * 2.399963) % 6.283, u = ((t * .35 + i * .618) % 1), R = .12 + .36 * u; const w = centre.clone().addScaledVector(droite, Math.cos(h) * R * 1.3).addScaledVector(haut, Math.sin(h) * R * .8 - u * u * .05).addScaledVector(avant, .06);
      if (id === 'baleine' && t > 2.3 && t < 4.1 && i < 30) { const v = (t * 1.6 + i / 30) % 1; w.copy(pos).addScaledVector(haut, saut + .15 + v * .3 - v * v * .22).addScaledVector(droite, (i % 2 ? 1 : -1) * v * .1 * ((i % 5) / 5 + .4)); }
      p.setXYZ(i, w.x, w.y, w.z); }
    p.needsUpdate = true; F.pluie.material.opacity = F.fond.material.opacity;
    if (t > 4.5 && F.caches.length) F.rendre();      /* le voile se lève sur la machine redevenue vivante */
    if (t > 5.1) { F.rendre(); J.scene.remove(m); m.userData.liberer(); F.cours = null; F.fond.visible = F.pluie.visible = false; F.lum.intensity = 0; if (J.options.assise) J.options.assise(s.id); }
    return true;
  }

  function habiller(J) {
    for (const P of M.P) if (!peaux[P.id]) { const m = PI.peluche(T, P.def); m.material.userData.jx = 1; JX.cachable(m.material); m.material.customProgramCacheKey = () => 'pi-velours-jx'; J.objet.add(m); peaux[P.id] = m; }
  }
  /* devant et dessus : tout le poil ; derrière : deux coques */
  function paliers(J) {
    const [a, b, na, nb] = PALIERS[J.palier];
    [...M.P].sort((P, Q) => (Q.c[2] + Q.c[1] * 1.3) - (P.c[2] + P.c[1] * 1.3)).forEach((P, i) => { const tenu = M.pince.pris.some((k) => k.P === P); peaux[P.id].userData.niveau(tenu || i < na ? a : i < na + nb ? b : 2); });
  }
  const montrer = (J) => { const v = PI.FOSSE.z + .018; for (const P of M.P) peaux[P.id].userData.suivre(P, v); paliers(J); mach.suivre(M, !!J.fete.cours); };

  JX.jeu({
    nom: 'pince', objet: { dist: 2.5, el: -16, champ: 32, cible: [0, -.12, 0] },
    preparer(J) {
      T = r.THREE; S = JX.son; peaux = {}; file = [];
      const e = J.lire() || {}; J.gagnes = (e.gagnes || []).filter(def); J.palier = 0; J.lent = 0;
      mach = PI.machine(J, T, J.options.meuble !== false); mach.t = 9; mach.k = 0;
      M = J.monde = PI.monde(); let ids = tous().filter((i) => !J.gagnes.includes(i));
      if (ids.length < 5) ids = tous();      /* quand presque toutes sont parties, la machine se remplit de nouveau */
      M.parties = e.parties || 0; M.ignore = e.ignore || 0; M.remplir(ids, e.v === 2 ? e.reste : null); habiller(J); J.fete = fete(J); montrer(J);
      J.ombre = J.ombres(64); J.minuteur = 0;
    },
    reveiller(J) { M.calme = 0; const batt = () => { J.minuteur = r.setTimeout(() => { if (!J.eveil) return; J.vivre = 1.2; mach.k++; mach.clignoter(mach.k); J.demander(); batt(); }, 2600 + Math.random() * 2500); }; batt(); J.vivre = 2; },
    endormir(J) { r.clearTimeout(J.minuteur); doigt = null; },
    etat: (J) => ({ v: 2, gagnes: J.gagnes, reste: M.places(), parties: M.parties, ignore: M.ignore }),
    pas(dt, J) {
      const C = M.pince, avant = C.etat, t0 = performance.now();
      M.pas(dt); evenements(J); const fetes = jouerFete(J, dt);
      const roule = Math.hypot(C.vX, C.vZ) > .05 || (C.etat !== 'libre' && C.etat !== 'lache' && C.etat !== 'serre');
      J.son = (J.son || 0) - dt; if (roule && J.son < 0) { J.son = .13; ronron(); }
      mach.t += dt; if (mach.piece.visible) { const k = mach.t / .5; mach.piece.position.y = PI.FOSSE.sol - .02 - k * .17; mach.piece.rotation.z = k * 7; if (k > 1) mach.piece.visible = false; }
      if (avant !== C.etat && C.etat === 'libre') J.garder();
      J.vivre = Math.max(0, (J.vivre || 0) - dt);
      J.bat = (J.bat || 0) + dt; if ((fetes || C.etat !== 'libre') && J.bat > .22) { J.bat = 0; mach.clignoter(++mach.k, fetes); }
      /* palier automatique : si les images tardent, moins de coques */
      const ecart = J.dernier ? t0 - J.dernier : 33; J.dernier = t0;
      if (ecart < 250) { J.lent += ((ecart > 48 ? 1 : 0) - J.lent) * .04; if (J.lent > .7 && J.palier < 2) { J.palier++; J.lent = 0; } }
      return M.agit() || fetes || !!doigt || J.vivre > 0;
    },
    dessiner(J) {
      montrer(J); let i = 0; const F = PI.FOSSE;
      for (const P of M.P) for (const p of P.pts) { const sol = F.hauteur(p.z), h = p.y - p.r - sol; if (i < 64 && h < .07 && h > -.05 && !(p.x > F.trou.x && p.z > F.trou.z)) J.ombre.poser(i++, p.x, sol + .004, p.z, p.r * 1.35, 1 - Math.max(0, h) * 8); }
      for (; i < 64; i++) J.ombre.oter(i);
    },
    fermer() { peaux = {}; file = []; },
    bas(p, J) { if (J.fete.cours) { if (J.fete.cours.t > 1.2 && J.fete.cours.t < 4.3) J.fete.cours.t = 4.3; return; } if (doigt) return; doigt = { id: p.id, x: p.x, y: p.y, tx: M.pince.tx, tz: M.pince.tz, glisse: false }; M.calme = 0; J.demander(); },
    bouge(p, J) {
      if (!doigt || p.id !== doigt.id) return; const dx = p.x - doigt.x, dy = p.y - doigt.y;
      if (Math.hypot(dx, dy) > 12) doigt.glisse = true; if (!doigt.glisse) return;
      const a = (J.vue.az - J.pose.cap) * Math.PI / 180, o = J.projeter(0, -.3, 0), u = J.projeter(Math.cos(a), -.3, Math.sin(a)), px = Math.max(100, Math.hypot(u.x - o.x, u.y - o.y));
      /* glisser à droite : vers la droite de l'écran ; vers le bas : vers nous */
      const du = dx / px * 1.15, dv = dy / px * 2.1;
      M.viser(doigt.tx + du * Math.cos(a) - dv * Math.sin(a), doigt.tz + du * Math.sin(a) + dv * Math.cos(a)); M.calme = 0; J.demander();
    },
    haut(p, J, annule) {
      if (!doigt || p.id !== doigt.id) return; const d = doigt; doigt = null;
      if (!d.glisse && !annule && !M.descendre()) voix({ def: { voix: 440 } }, 1);
      M.calme = 0; J.demander();
    },
  });
  PI.gagnes = () => { try { return (JSON.parse(r.localStorage.getItem('jx.pince')) || {}).gagnes || []; } catch (e) { return []; } };
  /* la vue de trois quarts (page seule, ou pièce qui veut la reprendre) */
  PI.vue = (pose) => JX.vueUsage({ pos: pose.pos, cap: pose.cap + 17 }, JX.jeux.pince.objet);
})(typeof window !== 'undefined' ? window : globalThis);
