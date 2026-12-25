/* Les Îles de la casserole · banc « casserole » : l'eau tourne dans un bassin de verre, la chaleur suit le doigt.
   Calcul : il-convection.js. Image : il-convection-vue.js. */
(function (IL) {
  'use strict';
  const N = IL.noyau, borne = N.borne;

  const DEPARTS = [
    { id: 'ouverture', nom: 'La petite étoile', phrase: 'Une source douce, une étoile de papier, la fin du jour.', loi: { b: 1.0, nu: 0.0010, ka: 0.00042, puissance: 5.5, froid: 0.55 }, sources: [[-0.30, 0.10, 0.20, 1.1]], etoiles: [[-0.02, 0.18, 0.3]], prechauffe: 420 },
    { id: 'calme', nom: 'Un seul grand rouleau', phrase: 'Un liquide épais, une chaleur large : l’eau monte au milieu et redescend au bord.', loi: { b: 0.6, nu: 0.0045, ka: 0.0009, puissance: 2.6, froid: 0.7 }, sources: [[0, 0, 0.42, 0.9]], etoiles: [[0.2, 0.1, 0]], prechauffe: 420 },
    { id: 'panache', nom: 'Le panache', phrase: 'Une flamme étroite : une colonne chaude se dresse et s’ouvre en champignon.', loi: { b: 1.3, nu: 0.0008, ka: 0.0003, puissance: 7, froid: 0.5 }, sources: [[0, 0, 0.13, 1.25]], etoiles: [[0.12, 0.05, 0]], prechauffe: 90 },
    { id: 'rouleaux', nom: 'Les cellules', phrase: 'Tout le fond chauffe : les courants se partagent la place.', loi: { b: 0.8, nu: 0.0018, ka: 0.0006, puissance: 2.4, froid: 0.85 }, sources: [[0, 0, 1.5, 0.95]], etoiles: [[-0.3, 0.2, 0], [0.4, -0.1, 1]], prechauffe: 600 },
    { id: 'duel', nom: 'Deux chaleurs', phrase: 'Deux sources se disputent la même eau.', loi: { b: 1.0, nu: 0.001, ka: 0.0004, puissance: 5, froid: 0.6 }, sources: [[-0.52, 0, 0.2, 1], [0.52, 0.05, 0.2, 1]], etoiles: [[0, 0.1, 0]], prechauffe: 420 },
    { id: 'vif', nom: 'Le grand feu', phrase: 'Une eau très fluide et beaucoup de chaleur : tout se réorganise sans cesse.', loi: { b: 2.0, nu: 0.0006, ka: 0.00025, puissance: 5, froid: 1.1 }, sources: [[0, 0, 0.8, 1.2]], etoiles: [[0.3, 0.3, 0], [-0.4, 0, 1], [0, -0.5, 2]], prechauffe: 420 },
    { id: 'glacon', nom: 'Le glaçon', phrase: 'Un coin de surface très froid : l’eau lourde tombe en rideau.', loi: { b: 1.0, nu: 0.0009, ka: 0.0003, puissance: 3, froid: 0.5 }, sources: [[-0.45, 0.1, 0.25, 0.7]], glace: [0.45, 0.05, 0.22, 1], etoiles: [[0, 0.25, 0]], prechauffe: 300 },
  ];
  const VUES = { table: { azimut: 0.06, elev: 0.222, zoom: 1 }, coupe: { azimut: 0.0, elev: 0.13, zoom: 1.08 }, dessus: { azimut: 0.0, elev: 1.40, zoom: 1.02 } };

  function sources(G, ys) {
    const V = IL.vueB, l = [], p = (k, vs, fs) => l.push([vs, fs, 'casserole ' + k, k]);
      p('optique', null, V.OPTIQUE(G, ys)); p('volume', null, V.VOLUME(G, ys)); p('rayons', null, V.RAYONS(G, ys)); p('nappe', V.NAPPE_V, V.NAPPE_F); p('finale', null, V.FINALE(G, ys)); p('grain', V.GRAIN_V(G, ys), V.GRAIN_F); p('etoile', V.ETOILE_V(ys), V.ETOILE_F(ys)); p('filet', V.FILET_V(G, ys), V.FILET_F); p('buee', V.BUEE_V(ys), V.BUEE_F); p('fxaa', null, V.FXAA); p('flou', null, V.FLOU); p('ciel', null, V.CIEL()); p('dalle', null, V.DALLE());
    return l;
  }
  /* tout ce que le bassin compile, pour le préparer d'avance */
  /* le champ du premier départ, étendu d'avance dans le travailleur */
  const champs = {};
  async function donnees(niveau) {
    const d = IL.departsB && IL.departsB.ouverture, [n, nz] = IL.convection.TAILLES[niveau] || IL.convection.TAILLES.normal, G = IL.convection.commun(n, nz); if (!d || champs[n]) return;
    champs[n] = await N.travail('champ', { n, nz, h: G.h, tx: G.tx, ty: G.ty, etat: { vx: d.vx, vy: d.vy, vz: d.vz, T: d.T } });
  }
  function aPreparer(niveau) { const [n, nz] = IL.convection.TAILLES[niveau] || IL.convection.TAILLES.normal, G = IL.convection.commun(n, nz); return [...IL.convection.programmes(G), ...sources(G.glsl, IL.vueB.YB + nz * G.h), ...N.tirages()].map((x) => x.slice(0, 3)); }

  function creer(hote, ctx) {
    const V = IL.vueB, toile = N.toile(hote, { budget: () => ({ eco: 1.2e6, beau: 2.1e6 })[ctx.qualite.niveau] || 1.5e6 }), canvas = toile.canvas;
    const R = { depart: 'ouverture', vue: 'table', nacre: 0, strio: 1, vitesse: 1, plan: 0, planSuit: true, traceurs: true, promenade: true, voile: 0, filets: true };
    const cam = { cible: [0, 0.52, 0], dist: 6, azimut: VUES.table.azimut, elev: VUES.table.elev, fov: 0.62, decale: 0 };
    let but = null, zoom = 1, C, gl, P, T, S, cibles, texs, vol, taille = { w: 2, h: 2, k: 1 }, vuCss = [390, 844], dort = false, enPause = false, retard = 0, temps = 0, outil = 'chaleur', garde = 0, sauvegarde = null, sen = 0, nappeA = -1;

    function programmes() { P = {}; for (const l of sources(S.glsl, V.YB + S.haut)) P[l[3]] = C.programme(l[0], l[1], l[2]); }
    function decors() {
      texs = { version: 1, bois: C.texture(1, 1, { donnees: new Uint8Array([120, 74, 34, 255]) }), noyer: C.texture(1, 1, { donnees: new Uint8Array([90, 48, 26, 255]) }) };
      for (const [k, n] of [['bois', 'chene'], ['noyer', 'noyer']]) IL.chargerB(n).then((im) => { if (C && !C.perdu && texs) { C.liberer(texs[k]); texs[k] = C.texture(0, 0, { source: im, repete: true, mip: true, aniso: true }); texs.version++; } }).catch(() => {});
      const mip = (c, rep) => { gl.bindTexture(gl.TEXTURE_2D, c.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (rep) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); } };
      texs.ciel = C.cible(2048, 1024, { format: 'rgba16f', repete: true }); C.passe(P.ciel, texs.ciel, {}); mip(texs.ciel);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      texs.dalle = C.cible(1024, 1024, { format: 'rgba8', repete: true }); C.passe(P.dalle, texs.dalle, {}); mip(texs.dalle);
      cibles = { optique: C.cible(S.n * S.tx, S.n * S.ty, { format: 'rgba16f' }), rayons: C.cible(144, 112, { format: 'rgba32f', filtre: 'proche' }), lum: C.cible(640, 640, { format: 'rg16f' }), lumB: C.cible(640, 640, { format: 'rg16f' }) };
    }
    function volume(w, h) { // deux sorties à la fois : lumière + température cumulée, puis transparence
      if (vol) { gl.deleteTexture(vol.a); gl.deleteTexture(vol.b); gl.deleteFramebuffer(vol.f); }
      const tx = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
      vol = { w, h, a: tx(), b: tx(), f: gl.createFramebuffer(), _type: 'cible' };
      gl.bindFramebuffer(gl.FRAMEBUFFER, vol.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, vol.a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, vol.b, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    let etages = null;
    function tampons(w, h) {
      if (etages && etages.w === w && etages.h === h) return;
      if (etages) { C.liberer(etages.scene); C.liberer(etages.ldr); }
      T.taille(w, h); halo = null; etages = { w, h, scene: T.scene(), ldr: C.cible(w, h, { format: 'rgba8' }) };
      const e = ctx.qualite.niveau === 'beau' ? 0.62 : 0.5; volume(Math.max(8, Math.round(w * e)), Math.max(8, Math.round(h * e)));
    }
    function monter() {
      C = window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'casserole', perdu() {}, restaure() { vol = etages = null; vao = null; pose = poseV = ''; halo = null; nappeA = -1; fixes = 0; construire(sauvegarde); } });   // les couches gardées sont perdues aussi
      if (!C) throw new Error('WebGL 2 absent'); gl = C.gl; construire(null);
    }
    function construire(e) {
      gl = C.gl; S = IL.convection.creer(C, { qualite: ctx.qualite.niveau, grains: ctx.qualite.niveau === 'eco' ? 48 : 72, sansDepart: !e }); programmes(); T = window.TIRAGE.creer(C, { niveaux: 6 }); decors();
      if (e) S.restaurer(e); else { appliquer(R.depart); }
    }

    /* un départ : lois, sources, étoiles ; l'histoire d'avant est vraiment calculée (rapidement, sans image), ou reprise d'un calcul fait à l'avance */
    let prechauffe = 0;
    /* la promenade : tant que personne n'y touche, la source glisse lentement sous le bassin (un huit très plat, 50 s) */
    function promener() { if (!R.promenade || !S) return; const a = S.temps / 50 * 6.2831853 + 2.7; const s = S.sources[0]; s[0] = 0.66 * Math.cos(a); s[1] = 0.05 + 0.26 * Math.sin(2 * a); }

    function appliquer(id) {
      const d = DEPARTS.find((x) => x.id === id); if (!d) return; R.depart = id; R.promenade = id === 'ouverture';
      const pret = IL.departsB && IL.departsB[id];
      S.neuf(7, 0.2, !!pret); Object.assign(S.loi, d.loi); S.sources = d.sources.map((s) => s.slice()); S.glace = d.glace ? d.glace.slice() : null; S.effacerEncre(); S.voile = R.voile;
      if (pret) { S.restaurer({ champ: id === 'ouverture' ? champs[S.n] : null, vx: pret.vx, vy: pret.vy, vz: pret.vz, T: pret.T, temps: pret.temps, moyenne: pret.moyenne, sources: pret.sources }); } else prechauffe = d.prechauffe;
      S.semer(7); S.poserEtoiles(pret ? pret.etoiles : d.etoiles.map((e) => ({ x: e[0], z: e[1], a: e[2] })));
      sen = 1; ctx.emettre('neuf'); ctx.emettre('reglages');
    }

    /* ── image ── */
    const uS = new Float32Array(16);
    function cadrer(w, h) {
      const a = w / h, m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 };
      const demi = R.vue === 'dessus' ? 1.30 : 1.13, ty = Math.tan(cam.fov / 2), libre = 1 - (m.haut + m.bas) / Math.max(200, vuCss[1]);
      const dl = demi / (ty * a), dh = (R.vue === 'dessus' ? 1.36 : 1.02) / (ty * Math.max(0.55, libre));
      cam.dist = Math.max(dl, dh) / zoom + (R.vue === 'dessus' ? 0.6 : 0.35); cam.decale = (m.bas - m.haut) / Math.max(200, vuCss[1]) + (R.vue === 'dessus' ? 0 : a < 1 ? -0.10 : 0.02);
      return N.camera(cam, a);
    }
    function lumiere() {
      const SO = V.SOLEIL, u = N.mat.vec.unit([SO[2], 0, -SO[0]]), ch = Math.hypot(SO[0], SO[2]), H = S.haut;
      const cadre = [-1.03, 1.03, -1.03 * SO[1] - 0.02, 1.03 * SO[1] + (H + 0.02) * ch];
      const et = new Float32Array(32); S.etoiles.forEach((e, i) => et.set([e.x, e.z, e.a, 1], i * 4));
      gl.useProgram(P.rayons.p); gl.uniform4fv(P.rayons.u.uEt, et);
      C.passe(P.rayons, cibles.rayons, { uO: S.champ, uDev: 0.20 * R.strio, uTm: S.moyenne, uRe: S.rayonEtoile, uCadre: cadre });
      C.versCible(cibles.lum); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); C.melange('add');
      const g = [cibles.rayons.w, cibles.rayons.h];
      C.utiliser(P.nappe, { uR: cibles.rayons, uG: g, uL: V.LARG, uCadre: cadre, uAire: (V.LARG[2] / cibles.lum.w) * (V.LARG[3] / cibles.lum.h) });
      gl.bindVertexArray(vaoVide()); gl.drawArrays(gl.TRIANGLES, 0, (g[0] - 1) * (g[1] - 1) * 6); C.melange(null);
      C.passe(P.flou, cibles.lumB, { uT: cibles.lum, uTx: [1 / cibles.lum.w, 1 / cibles.lum.h] });
    }
    let vao = null; const vaoVide = () => vao || (vao = gl.createVertexArray());
    /* rectangle de l'image où l'eau, le verre et leur lumière peuvent changer (pixels, origine en bas) */
    function cadreVivant(c, w, h) {
      let x0 = 1, x1 = -1, y0 = 1, y1 = -1; const p = (x, y, z) => { const m = c.vp, q = m[3] * x + m[7] * y + m[11] * z + m[15], X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / q, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / q; if (q < 0.1) { x0 = -1; x1 = 1; y0 = -1; return; } x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); };
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; p(V.RP * 1.35 * Math.cos(a), 0, V.RP * 1.35 * Math.sin(a)); p(1.08 * Math.cos(a), V.YT + 0.03, 1.08 * Math.sin(a)); p(1.14 * Math.cos(a), V.YB + S.haut + 1.28, 1.14 * Math.sin(a)); } p(-1.5, 0, 3.4); p(1.9, 0, 3.4); p(1.9, 0, 1.2);
      const X0 = Math.max(0, Math.floor((x0 * .5 + .5) * w) - 4), Y0 = Math.max(0, Math.floor((y0 * .5 + .5) * h) - 4); return [X0, Y0, Math.min(w, Math.ceil((x1 * .5 + .5) * w) + 4) - X0, Math.min(h, Math.ceil((y1 * .5 + .5) * h) + 4) - Y0];
    }
    /* la bande de l'image où la mer scintille : de l'horizon à 0,3 sous lui (pixels, du bas vers le haut) */
    function bandeMer(c, h) { const y = (s) => { const v = [c.avant[0], 0, c.avant[2]], l = Math.hypot(v[0], v[2]) || 1, d = [v[0] / l * Math.sqrt(1 - s * s), s, v[2] / l * Math.sqrt(1 - s * s)], f = d[0] * c.avant[0] + d[1] * c.avant[1] + d[2] * c.avant[2]; if (f < 0.05) return s < -0.1 ? 0 : h; return ((d[0] * c.haut[0] + d[1] * c.haut[1] + d[2] * c.haut[2]) / f / c.tan[1] + c.decale) * 0.5 * h + 0.5 * h; }; return [borne(Math.floor(y(-0.42)), 0, h), borne(Math.ceil(y(0.03)), 0, h)]; }
    const et32 = new Float32Array(32); let pose = '', poseV = '', feuxV = '', halo = null, fixes = 0, tFond = 0;
    function dessiner(w, h, sortie, k, entier) {
      const c = cadrer(w, h), q = ctx.qualite.niveau, coupe = R.vue === 'coupe' ? 1 : 0, nc = [Math.sin(cam.azimut), 0, Math.cos(cam.azimut)], plan = R.planSuit ? borne(S.sources[0][0] * nc[0] + S.sources[0][1] * nc[2], -0.8, 0.8) : R.plan, camU = { uOeil: c.oeil, uD: c.avant, uX: c.droite, uY: c.haut, uTan: c.tan, uDec: c.decale };
      const ici = [w, h, cam.azimut, cam.elev, cam.dist, cam.decale, R.vue, texs.version].map((v) => (typeof v === 'number' ? v.toFixed(5) : v)).join(), reg = [R.nacre, R.strio, R.voile, S.encreActive, S.tour].join();
      const fixe = !entier && ici === pose; fixes = fixe ? fixes + 1 : 0; const feux = S.sources.map((s) => s[3].toFixed(2)).join(), tout = !fixe || feux !== feuxV; feuxV = feux;   // caméra posée : le bois et le ciel ne se recalculent plus ; la mer, une image sur trois
      const merSeule = !tout && fixes % 3 === 0; if (tout || merSeule) tFond = temps;   // les reflets de la mer avancent d'un bloc : aucune couture au bord du rectangle vivant
      uS.fill(0); S.sources.slice(0, 4).forEach((s, i) => uS.set(s, i * 4)); for (let i = S.sources.length; i < 4; i++) uS[i * 4 + 2] = 1;
      et32.fill(0); S.etoiles.forEach((e, i) => et32.set([e.x, e.z, e.a, 1], i * 4));
      const orient = R.nacre > 0 ? 1 : 0, change = reg !== poseV || !fixe;
      if (orient && change) C.passe(P.optique, cibles.optique, { uQ: S.champ, uOeil: c.oeil });
      if (nappeA < 0 || (nappeA !== S.tour && (q === 'beau' || S.tour % 2 === 0 || Math.abs(S.tour - nappeA) > 1))) { lumiere(); nappeA = S.tour; }
      if (!coupe && change) C.passe(P.volume, vol, Object.assign({ uQ: S.champ, uO: cibles.optique, uE: S.encre || cibles.optique, uEncre: S.encre ? 1 : 0, uNacre: R.nacre, uTm: S.moyenne, uPas: q === 'eco' ? 14 : q === 'beau' ? 30 : 22 }, camU));
      poseV = reg; pose = ici;
      gl.useProgram(P.finale.p); gl.uniform4fv(P.finale.u.uS, uS); gl.uniform4fv(P.finale.u.uEt, et32);
      const uF = Object.assign({ uV0: vol.a, uV1: vol.b, uQ: S.champ, uTxV: [1 / vol.w, 1 / vol.h], uCiel: texs.ciel, uBois: texs.bois, uDalle: texs.dalle, uLum: cibles.lumB, uNoyer: texs.noyer, uRe: S.rayonEtoile, uDev: 0.045 * R.strio, uStrio: R.strio, uCoupe: coupe, uPlan: plan, uNc: nc, uT0: Math.max(0, S.moyenne - 0.16), uT1: S.moyenne + 0.62, uTemps: tFond, uDpx: 2 * c.tan[1] / h }, camU);
      if (tout) C.passe(P.finale, etages.scene, uF);
      else { const r = cadreVivant(c, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(r[0], r[1], r[2], r[3]); C.passe(P.finale, etages.scene, uF); if (merSeule) { const y = bandeMer(c, h); for (const [x0, x1] of [[0, r[0]], [r[0] + r[2], w]]) if (x1 > x0 && y[1] > y[0]) { gl.scissor(x0, y[0], x1 - x0, y[1] - y[0]); C.passe(P.finale, etages.scene, uF); } const ht = Math.max(y[0], r[1] + r[3]); if (y[1] > ht) { gl.scissor(r[0], ht, r[2], y[1] - ht); C.passe(P.finale, etages.scene, uF); } } }
      gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(vaoVide()); C.versCible(etages.scene); C.melange('premult');
      if (R.filets && !coupe) { C.utiliser(P.filet, { uP: S.filets, uVP: c.vp, uOeil: c.oeil, uNc: nc, uPix: [2 / w, 2 / h], uPx: Math.max(0.9, k * 0.85), uCoupe: coupe, uPlan: plan, uVie: 3.2, uTete: S.tete, uM: S.longueur }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (S.longueur - 1) * S.brins); }
      if (R.traceurs) { C.melange('add'); C.utiliser(P.grain, { uP: S.grains, uO: cibles.optique, uOr: orient, uV: S.champ, uVP: c.vp, uOeil: c.oeil, uNc: nc, uPx: Math.max(1, k * (coupe ? 1.1 : 1)), uPix: [2 / w, 2 / h], uTemps: temps, uCoupe: coupe, uPlan: plan, uEclat: orient ? 0.3 + R.nacre : 0.30, uTrait: 0.55, uCote: S.cote }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.cote * S.cote); }
      // étoiles : leur reflet dans l'eau, puis elles-mêmes, devant tout
      C.melange('premult'); for (const s of coupe ? [1] : [-1, 1]) { C.utiliser(P.etoile, { uF: S.flotteurs, uVP: c.vp, uR: S.rayonEtoile, uSens: s, uOeil: c.oeil, uTemps: temps }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, 8); }
      { const s = S.sources[0], fo = borne(S.sources.reduce((m, q) => Math.max(m, q[3]), 0), 0, 1.2); if (!coupe && c.oeil[1] < 3.4 && fo > 0.02) { C.utiliser(P.buee, { uVP: c.vp, uX: c.droite, uDalle: texs.dalle, uTemps: temps, uForce: 0.62 * fo * borne((3.4 - c.oeil[1]) / 1.2, 0, 1), uOu: [s[0] * c.droite[0] + s[1] * c.droite[2], 0] }); gl.bindVertexArray(vaoVide()); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      C.melange(null);
      if (tout || fixes % 2 === 0 || !halo) halo = T.halo(etages.scene, { seuil: [1.2, 3.5] });   // caméra posée : le halo sert deux images
      T.composer(etages.scene, etages.ldr, { courbe: 'aces', expo: 0.62, halo: 0.55, haloCible: halo, vignette: 0.42, t: temps });
      C.passe(P.fxaa, sortie, { uT: etages.ldr, uTx: [1 / w, 1 / h] });
    }

    /* ── gestes ── */
    const doigts = new Map(); let geste = null, ecart = 0;
    function rayon(px, py) { const r = hote.getBoundingClientRect(), x = (px - r.left) / r.width * 2 - 1, y = 1 - (py - r.top) / r.height * 2, c = cadrer(taille.w, taille.h); const d = [0, 1, 2].map((i) => c.avant[i] + c.droite[i] * x * c.tan[0] + c.haut[i] * (y - c.decale) * c.tan[1]); return { o: c.oeil, d }; }
    function surPlan(r, y) { if (Math.abs(r.d[1]) < 1e-4) return null; const t = (y - r.o[1]) / r.d[1]; return t > 0 ? [r.o[0] + r.d[0] * t, r.o[2] + r.d[2] * t] : null; }
    function dansPot(r) { // le rayon touche-t-il le bassin ou la dalle ?
      const s = surPlan(r, V.Y0); if (s && Math.hypot(s[0], s[1]) < V.RP) return true;
      const a = r.d[0] ** 2 + r.d[2] ** 2, b = r.o[0] * r.d[0] + r.o[2] * r.d[2], c = r.o[0] ** 2 + r.o[2] ** 2 - V.RO * V.RO, q = b * b - a * c; if (q < 0) return false; const t = (-b - Math.sqrt(q)) / a, y = r.o[1] + r.d[1] * t; return y > 0 && y < V.YT;
    }
    function borneCercle(p, m) { const l = Math.hypot(p[0], p[1]); return l > m ? [p[0] * m / l, p[1] * m / l] : p; }
    function chauffer(r) { let p = surPlan(r, V.Y0) || [0, -2]; p = borneCercle(p, 0.86); const s = S.sources[0]; s[0] = p[0]; s[1] = p[1]; if (R.promenade) { R.promenade = false; ctx.emettre('reglages'); } }
    function surface(r) { const p = surPlan(r, V.YB + S.haut); return p && Math.hypot(p[0], p[1]) < 1 ? p : null; }
    const bas = (e) => {
      doigts.set(e.pointerId, [e.clientX, e.clientY]); try { hote.setPointerCapture(e.pointerId); } catch (_) {}
      if (doigts.size === 2) { geste = { genre: 'pince' }; const q = [...doigts.values()]; ecart = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); return; }
      if (doigts.size > 2) return;
      const r = rayon(e.clientX, e.clientY); geste = { genre: 'orbite', x: e.clientX, y: e.clientY, bouge: false };
      if (dansPot(r)) {
        const p = surface(r);
        if (outil === 'chaleur') { geste.genre = 'chaleur'; ctx.emettre('geste'); chauffer(r); }
        else if (outil === 'glace' && p) { geste.genre = 'glace'; S.glace = [p[0], p[1], 0.2, 1]; }
        else if (outil === 'encre') { geste.genre = 'encre'; geste.p = p; }
        else if (outil === 'etoile' && p) { const q = borneCercle(p, 0.84); const i = S.etoiles.findIndex((s) => Math.hypot(s.x - q[0], s.z - q[1]) < 0.18); if (i >= 0) geste = Object.assign(geste, { genre: 'etoile', i }); else { const l = S.etoiles.slice(-7); l.push({ x: q[0], z: q[1], a: temps % 6.28 }); S.poserEtoiles(l); geste.genre = 'etoile'; geste.i = l.length - 1; ctx.son.jouer('goutte', { force: 0.5 }); } }
      }
    };
    let couleur = 0; const ENCRES = [[0.25, 3.6, 3.0, 0], [3.2, 2.2, 0.35, 0], [0.10, 1.3, 3.8, 0]];
    const bouge = (e) => {
      const p = doigts.get(e.pointerId); if (!p || !geste) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
      if (geste.genre === 'pince') { const q = [...doigts.values()]; if (q.length < 2) return; const n = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (ecart > 10 && n > 10) zoom = borne(zoom * n / ecart, 0.6, 3.2); ecart = n; cam.azimut -= dx * 0.002; return; }
      if (geste.genre === 'chaleur') chauffer(rayon(e.clientX, e.clientY));
      else if (geste.genre === 'glace') { const s = surface(rayon(e.clientX, e.clientY)); if (s) S.glace = [s[0], s[1], 0.2, 1]; }
      else if (geste.genre === 'encre') geste.p = surface(rayon(e.clientX, e.clientY));
      else if (geste.genre === 'etoile') { const s = surface(rayon(e.clientX, e.clientY)); if (s && S.etoiles[geste.i]) { const q = borneCercle(s, 0.84), l = S.etoiles.slice(); l[geste.i] = { x: q[0], z: q[1], a: l[geste.i].a }; S.poserEtoiles(l); } }
      else { but = null; cam.azimut -= dx * 0.006; cam.elev = borne(cam.elev + dy * 0.004, 0.07, 1.47); }
    };
    const fin = (e) => { if (!doigts.delete(e.pointerId)) return; if (geste && geste.genre === 'glace') S.glace[3] = 0.35; if (geste && geste.genre === 'encre') couleur++; if (geste && geste.genre !== 'orbite' && geste.genre !== 'pince') ctx.emettre('action'); geste = null; };
    const roue = (e) => { e.preventDefault(); zoom = borne(zoom * Math.exp(-e.deltaY * 0.001), 0.6, 3.2); };
    hote.style.touchAction = 'none';
    hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', bouge); hote.addEventListener('pointerup', fin); hote.addEventListener('pointercancel', fin); hote.addEventListener('wheel', roue, { passive: false });

    monter();
    const retirerQ = ctx.qualite.ecouter(() => { etages && (etages.w = -1); });

    const inst = {
      taille(l, h, dpr) { vuCss = [l, h]; taille = toile.tailler(l, h, dpr, ctx.qualite.echelle); if (C && !C.perdu) tampons(taille.w, taille.h); },
      image(t, dt) {
        if (dort || !C || C.perdu) return;
        if (!etages || etages.w !== taille.w) { if (etages) { etages.w = 0; } tampons(taille.w, taille.h); }
        temps = t % 3600;
        if (but) { const a = 1 - Math.exp(-dt * 3.2); cam.azimut += (but.azimut - cam.azimut) * a; cam.elev += (but.elev - cam.elev) * a; zoom += (but.zoom - zoom) * a; if (Math.abs(but.elev - cam.elev) + Math.abs(but.azimut - cam.azimut) + Math.abs(but.zoom - zoom) < 0.002) but = null; }
        if (prechauffe > 0) { const k = Math.min(prechauffe, inst.lotPrechauffe || 6); for (let i = 0; i < k; i++) { promener(); S.avancer(1); } prechauffe -= k; }
        else if (!enPause) { retard = Math.min(retard + dt * R.vitesse, S.pas * Math.max(2.4, 2.4 * R.vitesse)); while (retard >= S.pas) { if (geste && geste.genre === 'encre' && geste.p) S.encrer(geste.p[0], geste.p[1], S.haut * 0.86, 0.085, ENCRES[couleur % 3].map((v) => v * 0.8)); promener(); S.avancer(1); retard -= S.pas; } }
        if (!S.sain) { S.sain = true; console.warn('casserole : calcul relancé'); if (sauvegarde) S.restaurer(sauvegarde); else appliquer(R.depart); }   // garde-fou : un champ abîmé ne reste jamais à l'écran
        dessiner(taille.w, taille.h, null, taille.k);
        if (!garde) garde = t;   // une fois par minute, le bassin se relit sans arrêter la carte
        if (t - garde > 60 && !prechauffe && !geste) { garde = t; S.etatBientot().then((e) => { if (e) sauvegarde = e; }); }
        if (ctx.son.ambiance) { ctx.son.ambiance('eau', enPause ? 0 : borne(0.2 + 0.5 * S.sources.reduce((m, s) => Math.max(m, s[3]), 0), 0, 1)); ctx.son.ambiance('feu', enPause ? 0 : 0.15); }
      },
      pause(o) { enPause = !!o; }, enPause: () => enPause,
      regler(cle, v) {
        if (cle === 'vue') { R.vue = v; but = Object.assign({}, VUES[v] || VUES.table); zoom = zoom || 1; ctx.emettre('reglages'); }
        else if (cle === 'puissanceSource') S.sources.forEach((s) => { s[3] = v; });
        else if (cle === 'largeur') S.sources.forEach((s) => { s[2] = v; });
        else if (cle in S.loi) S.loi[cle] = v; else if (cle === 'nombreSources') { while (S.sources.length > v) S.sources.pop(); while (S.sources.length < v) { const a = S.sources.length * 2.1; S.sources.push([Math.cos(a) * 0.5, Math.sin(a) * 0.5, S.sources[0][2], S.sources[0][3]]); } }
        else if (cle in R) { R[cle] = v; if (cle === 'plan') R.planSuit = false; if (cle === 'voile') S.voile = v; }
      },
      reglages() {
        const L = S.loi, s = S.sources[0]; const c = (cle, nom, min, max, pas, valeur, groupe, unite) => ({ cle, nom, type: 'curseur', min, max, pas, valeur, groupe, unite });
        return [
          { cle: 'vue', nom: 'Regard', type: 'choix', options: [{ id: 'table', nom: 'La table' }, { id: 'coupe', nom: 'La coupe' }, { id: 'dessus', nom: 'Vue de haut' }], valeur: R.vue, groupe: 'principal' },
          c('puissanceSource', 'Chaleur', 0, 1.4, 0.05, s[3], 'principal'), c('nu', 'Épaisseur du liquide', 0.0004, 0.008, 0.0001, L.nu, 'principal'),
          c('largeur', 'Largeur de la source', 0.1, 1.2, 0.02, s[2], 'avance'), c('nombreSources', 'Nombre de sources', 1, 4, 1, S.sources.length, 'avance'), c('froid', 'Fraîcheur de l’air', 0, 2, 0.05, L.froid, 'avance'), c('b', 'Légèreté de l’eau chaude', 0, 2.4, 0.02, L.b, 'avance'), c('ka', 'Diffusion de la chaleur', 0.0001, 0.002, 0.00005, L.ka, 'avance'),
          c('vitesse', 'Vitesse du temps', 0.25, 2, 0.25, R.vitesse, 'temps'), c('voile', 'Voile de nacre au-dessus de la source', 0, 1.5, 0.05, R.voile, 'vue'), c('nacre', 'Nacre dans l’eau', 0, 1.5, 0.05, R.nacre, 'vue'), c('strio', 'Ombres de la chaleur', 0, 2.5, 0.1, R.strio, 'vue'), c('plan', 'Place de la coupe', -0.85, 0.85, 0.01, R.plan, 'vue'), { cle: 'planSuit', nom: 'La coupe suit la chaleur', type: 'bascule', valeur: R.planSuit, groupe: 'vue' }, { cle: 'filets', nom: 'Filets de chaleur', type: 'bascule', valeur: R.filets, groupe: 'vue' }, { cle: 'traceurs', nom: 'Paillettes', type: 'bascule', valeur: R.traceurs, groupe: 'vue' }, { cle: 'promenade', nom: 'La chaleur se promène', type: 'bascule', valeur: R.promenade, groupe: 'avance' },
        ];
      },
      prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase })), appliquer,
      outils: () => [['chaleur', 'Chaleur', '<path d="M12 21c4 0 6-2.6 6-5.8 0-4-3.6-5.6-3.4-10.2C11 6.600 9.500 9.500 9.800 12 8.600 11.500 8.200 10.300 8.200 9.200 6.700 10.900 6 12.900 6 15.200 6 18.400 8 21 12 21Z"/>'], ['etoile', 'Étoile', '<path d="m12 3 2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100L3.200 9.400l6.200-.700Z"/>'], ['encre', 'Encre', '<path d="M12 3c3.500 4.300 5.500 7.300 5.500 10.300a5.500 5.500 0 0 1-11 0C6.500 10.300 8.500 7.300 12 3Z"/>'], ['glace', 'Froid', '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>']].map(([id, nom, d]) => ({ id, nom, actif: outil === id, icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">' + d + '</svg>' })),
      outil(id) { outil = id; },
      legende: () => (R.vue === 'coupe' ? 'Coupe du calcul en trois dimensions : bleu frais, or brûlant' : ''),
      etatBientot: () => (S.etatBientot().then((sim) => (sim ? { v: 1, banc: 'casserole', R: Object.assign({}, R), cam: { azimut: cam.azimut, elev: cam.elev, zoom }, glace: S.glace, sim } : null))),
      etat: () => ({ v: 1, banc: 'casserole', R: Object.assign({}, R), cam: { azimut: cam.azimut, elev: cam.elev, zoom }, glace: S.glace, sim: S.etat() }),
      restaurer(e) { if (!e) return; if (e.R) Object.assign(R, e.R); if (e.cam) { cam.azimut = e.cam.azimut; cam.elev = e.cam.elev; zoom = e.cam.zoom; but = null; } S.glace = e.glace || null; prechauffe = 0; if (e.sim) S.restaurer(e.sim); nappeA = -1; ctx.emettre('neuf'); ctx.emettre('reglages'); },
      actif(o) { dort = !o; },   // pas de relecture en partant : elle retardait le monde suivant
      async photo(l) {
        const w0 = taille.w, h0 = taille.h, w = Math.min(l || 2048, C.caps.maxTexture), h = Math.round(w * h0 / w0), c0 = document.createElement('canvas'); c0.width = w; c0.height = h;
        tampons(w, h); const s = C.cible(w, h, { format: 'rgba8' }); dessiner(w, h, s, taille.k * w / w0, true); pose = ''; const d = C.lire(s), im = new ImageData(w, h); for (let y = 0; y < h; y++) im.data.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
        for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c0.getContext('2d').putImageData(im, 0, 0); C.liberer(s); tampons(w0, h0); return c0;
      },
      detruire() { hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', bouge); hote.removeEventListener('pointerup', fin); hote.removeEventListener('pointercancel', fin); hote.removeEventListener('wheel', roue); retirerQ && retirerQ(); if (C) { if (S) S.detruire(); C.toutLiberer(); const x = gl.getExtension('WEBGL_lose_context'); C.perdu = true; if (C.garde && C.garde.detruire) C.garde.detruire(); x && x.loseContext(); } canvas.remove(); C = null; },
      get sim() { return S; }, get zoom() { return zoom; }, ecran(x, z) { const m = cadrer(taille.w, taille.h).vp, y = V.YB + S.haut, q = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / q * .5 + .5) * vuCss[0], (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / q * .5) * vuCss[1]]; }, get camera() { return cam; }, get gl() { return C; }, regard(v) { Object.assign(cam, { azimut: v.azimut, elev: v.elev }); if (v.zoom) zoom = v.zoom; but = null; },
    };
    return inst;
  }
  IL.bancs.casserole = { id: 'casserole', nom: 'La casserole', phrase: 'Déplace la chaleur sous le verre : l’eau se met à tourner.', creer, contexte: { depth: false }, programmes: aPreparer, donnees };
})(window.IL);
