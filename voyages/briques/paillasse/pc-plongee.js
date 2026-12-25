/* Paillasse & Compagnie · pc-plongee.js : on entre par l'oculaire. 0,95 s : le disque rejoint l'oculaire, la caméra s'y penche, le dessin pâlit, l'image réelle s'ouvre jusqu'aux bords ; deux molettes de la machine restent, en 3D.
 *  PC.plongee.brancher(V, A)            A = PC.microscope.poser(…)
 *  await PC.plongee.entrer() · await PC.plongee.sortir() · PC.plongee.etat : 'dehors' | 'entre' | 'dedans' | 'sort'
 *  PC.plongee.pas(dt)                   à chaque image, avant PC.rendu.image
 *  PC.plongee.prendre(px, py) → 'macro' | 'micro' | 'image' · .glisser(px, py) · .lacher() · .pincer(f)       le doigt, une fois dedans
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, T = R.THREE, PI = Math.PI; let V, A, O, t = 0, sens = 0, dep = null, fini = null, mol = null, tenue = null, entree = 0, plein = null; const DUREE = .95;
const AX = new T.Vector3(1, 0, 0), N = new T.Vector3(); const lerp = (a, b, k) => a + (b - a) * k, seg = (x, a, b) => PC.doux((x - a) / (b - a));
const P = PC.plongee = { etat: 'dehors',
  brancher(v, a) { V = v; A = a; O = a.O; const sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = O.plan({ plein: true }); sc.add(m); plein = { sc, cam, m }; 
    /* les deux molettes : la même pièce que sur la machine, seule, loin de toute ombre */
    const s2 = new T.Scene(), c2 = new T.PerspectiveCamera(26, 1, 10, 400), faire = (r, n) => { const f = GR.forme(); f.lisse(true); PC.machines.crantee(f, r, 3.4, n, { repere: 1, cotes: 72 }); const g = PC.rendu.maillage(PC.rendu.solideLisse(f.fin())), h = new T.Group(); h.add(g); h.tourne = g; s2.add(h); return h; }; mol = { sc: s2, cam: c2, macro: faire(8.2, 44), micro: faire(6.2, 34) }; },
  /* tout ce qui doit l'être est compilé et envoyé avant le premier mouvement */
  async preparer() { const g = V.gl, rt = new T.WebGLRenderTarget(16, 16); await Promise.race([Promise.all([g.compileAsync(plein.sc, plein.cam), g.compileAsync(mol.sc, mol.cam)]), new Promise((r) => setTimeout(r, 8000))]).catch(() => {}); g.setRenderTarget(rt); g.render(plein.sc, plein.cam); await PC.souffle(); g.render(mol.sc, mol.cam); g.setRenderTarget(null); rt.dispose(); },
  cadre() { const l = A.l, h = A.h, k = Math.min(R.devicePixelRatio || 1, 2, Math.sqrt(1.05e6 / (l * h))) || 1, L_ = Math.round(l * Math.max(k, .8)), H_ = Math.round(h * Math.max(k, .8)); return { l: L_, h: H_, n: Math.round(Math.hypot(L_, H_) * 1.06) }; },
  entrer() { if (P.etat !== 'dehors') return Promise.resolve(false); P.etat = 'entre'; sens = 1; t = 0; dep = Object.assign({}, V.camera.etat); PC.bus.dire('plongee', { app: 'droit', sens: 1 }); return new Promise((ok) => { fini = ok; }); },
  sortir() { if (P.etat !== 'dedans') return Promise.resolve(false); P.etat = 'sort'; sens = -1; t = 1; tenue = null; O.cadre(null); O.rendre(); PC.rendu.plein = null; V.taille(); V.perdreTout(); PC.bus.dire('plongee', { app: 'droit', sens: -1 }); return new Promise((ok) => { fini = ok; }); },
  pas(dt) { if (P.etat === 'dedans') { entree = Math.min(1, entree + dt * 3.2); return; } if (!sens) return; dt = Math.min(dt, .05); t = PC.borne(t + sens * dt / (sens > 0 ? DUREE : .75), 0, 1);
    const oc = A.oculaire(), c = V.camera, k = seg(t, .04, .80), azF = dep.az - .42, elF = 1.02, distF = 5.2, champF = 30, k2 = seg(t, .0, .62), D = A.disque;
    const e = { x: lerp(dep.x, oc.p[0], k2), y: lerp(dep.y, oc.p[1], k2), z: lerp(dep.z, oc.p[2], k2), dist: Math.exp(lerp(Math.log(dep.dist), Math.log(distF), k)), az: lerp(dep.az, azF, k), el: lerp(dep.el, elF, seg(t, .04, .70)), champ: lerp(dep.champ, champF, k) }; Object.assign(c.etat, e); Object.assign(c.but, e); c.suivi = null; c.repos = 0;
    V.U.uVoile.value.set(1.0, .985, .93, seg(t, .52, .97) * .92);
    P.suite = () => { /* après la caméra : l'image suit l'oculaire */ const q = V.projeter(oc.p[0], oc.p[1], oc.p[2]), h2 = A.h / 2 / Math.tan(c.etat.champ * PI / 360), dd = Math.hypot(c.oeil.x - oc.p[0], c.oeil.y - oc.p[1], c.oeil.z - oc.p[2]), rl = oc.r / dd * h2, rf = Math.hypot(A.l, A.h) * .5 * 1.06 * .965, a = seg(t, 0, .42), b = seg(t, .60, 1), x = q ? q.x : A.l / 2, y = q ? q.y : A.h / 2;
      const X = lerp(lerp(D.x, x, a), A.l / 2, b), Y = lerp(lerp(D.y, y, a), A.h / 2, b), r = Math.exp(lerp(lerp(Math.log(D.r), Math.log(Math.max(2, rl)), a), Math.log(rf), b)); A.poserDisque(X, Y, r); A.plan.U.uBord.value = .022 * (1 - b); A.plan.U.uLueur.value = 1 - .8 * seg(t, .1, .5); };
    if (t >= 1 && sens > 0) { sens = 0; P.suite(); P.dernier = true; } else if (t <= 0 && sens < 0) { sens = 0; V.U.uVoile.value.w = 0; Object.assign(c.etat, dep); Object.assign(c.but, dep); P.suite = null; A.placer(A.l, A.h); A.plan.U.uBord.value = .022; A.plan.U.uLueur.value = 1; P.etat = 'dehors'; V.perdreTout(); if (fini) { fini(true); fini = null; } } },
  /* appelé par la page juste après V.dessiner : la dernière image de la descente laisse la place, à l'image suivante, au plein écran */
  apres() { if (P.dernier) { P.dernier = false; P.suite = null; O.cadre(P.cadre()); O.rendre(); entree = 0; V.U.uVoile.value.w = 0; V.canvasPlein = true; PC.rendu.plein = P.dessiner; P.etat = 'dedans'; if (fini) { fini(true); fini = null; } } },
  dessiner() { const g = V.gl, c = g.domElement, W = c.width, H = c.height; if (c.style.transform !== 'none') c.style.transform = 'none'; g.setRenderTarget(null); g.setScissorTest(false); g.setViewport(0, 0, W, H); g.render(plein.sc, plein.cam);
    const a = A.l / A.h, cam = mol.cam, d = 110; cam.aspect = a; cam.position.set(0, 900, d); cam.lookAt(0, 900, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const h = Math.tan(13 * PI / 180) * d, l = h * a, r = 1 - PC.doux(entree), S = O.S; mol.h = h; mol.l = l;
    const tenir = (o, x, n) => { o.position.set(x, 900 - h * .30, 0); o.quaternion.setFromUnitVectors(AX, N.set(...n).normalize()); }; /* faces tournées vers l'œil et vers le haut : elles prennent la lumière */
    tenir(mol.macro, -l + 1.6 - r * 14, [.34, .52, .78]); mol.macro.tourne.rotation.x = S.macro / 2000 * PI * 2; tenir(mol.micro, l - 1.2 + r * 14, [-.42, .40, .82]); mol.micro.tourne.rotation.x = -S.micro / 100 * PI * 2;
    V.U.uOeil.value.copy(cam.position); V.U.uEcran.value.set(W, H); V.U.uTrait.value.set(PC.borne(H / 800 * 1.6, 1, 3), 2); V.U.uNL.value = 0; g.clearDepth(); g.render(mol.sc, cam); },
  prendre(px, py) { const u = (id) => { const s = A.h / 2 / mol.h, x = A.l / 2 + mol[id].position.x * s, y = A.h / 2 - (mol[id].position.y - 900) * s, r = (id === 'macro' ? 9.5 : 7.6) * s; return Math.abs(px - x) < Math.max(56, r * .8) && Math.abs(py - y) < Math.max(50, r); }; tenue = { id: u('macro') ? 'macro' : u('micro') ? 'micro' : 'image', x: px, y: py, chemin: 0 }; return tenue.id; },
  glisser(px, py) { if (!tenue) return; const dx = px - tenue.x, dy = py - tenue.y; tenue.x = px; tenue.y = py; tenue.chemin += Math.hypot(dx, dy); if (tenue.id === 'image') { const k = O.champ / (Math.hypot(A.l, A.h) * 1.06); O.deplacer(-dx * k, -dy * k); O.poussee = [-dx, -dy]; } else { const c = O.commandes[tenue.id], r = (tenue.id === 'macro' ? 8.2 : 6.2) * A.h / 2 / mol.h; c.bouger(-dy / r / (PI * 2) * c.parTour); } },
  lacher() { const q = tenue; tenue = null; return q; },
  /* pincer : l'objectif suivant ou précédent, comme si on tournait la tourelle sans quitter l'oculaire */
  pincer(f) { P.zoom = (P.zoom || 1) * f; const r = O.commandes.revolver; if (P.zoom > 1.45) { if (r.valeur() < 3 && !r.enTransit) r.aller(r.valeur() + 1); P.zoom = 1; } else if (P.zoom < .69) { if (r.valeur() > 0 && !r.enTransit) r.aller(r.valeur() - 1); P.zoom = 1; } },
  get t() { return t; } };
})(typeof window !== 'undefined' ? window : globalThis);
