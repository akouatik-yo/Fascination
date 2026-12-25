/* Les Îles de la casserole · le rendu du paysage (IL.rendu.creer, CONTRAT.md §4).
   Une image : ce qui a changé est recuit (pentes, ombres, lueur de la lave, distance à la côte), puis
   le reflet plan (demi-définition), le relief, la mer, le ciel, la vapeur (quart de définition), les éclats, le halo et le tirage.
   Relief en carreaux instanciés de quatre finesses, avec jupes. Voir il-rendu-glsl.js, -sol.js, -ciel.js, -vapeur.js, -vie.js. */
(function (IL) {
  'use strict';
  const R = (IL.rendu = IL.rendu || {});
  const IMAGES = { basalte: 'images/il-basalte.webp', cordee: 'images/il-cordee.webp', canopee: 'images/il-canopee.webp', arbres: 'images/il-arbres.webp', oiseaux: 'images/il-oiseaux.webp' };
  const chargees = {};
  /* une image, décodée une seule fois pour toute la page */
  R.image = function (nom) {
    return chargees[nom] || (chargees[nom] = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('image absente : ' + nom); ok(null); }; i.src = IMAGES[nom]; }));
  };
  /* pano : finesse des nuages ; reflet, mer : définition relative ; pres : pas de pixel au sol (m) sous lequel la roche est calculée et non relue ;
     cuit : côté des images cuites ; arbre : taille mini à l'écran (px) ; geste : définition pendant que la caméra bouge vite */
  const NIV = {
    eco: { def: 0.76, merPose: 0.6, pano: 2048, fin: 0, reflet: 0.22, mer: 0.42, vapeur: 5, pas: 13, lod: 0.34, halo: 5, pres: 0.35, cuit: 768, arbre: 9, arbres: 5000, geste: 0.55 },
    normal: { merPose: 0.75, pano: 4096, fin: 1, reflet: 0.33, mer: 0.55, vapeur: 4.5, pas: 18, lod: 0.55, halo: 5, pres: 0.7, cuit: 1536, arbre: 6, arbres: 11000, geste: 0.66 },
    beau: { pano: 6144, fin: 2, reflet: 0.5, mer: 0.8, vapeur: 4, pas: 26, lod: 1, halo: 6, pres: 1.3, cuit: 2048, arbre: 4, arbres: 16000, geste: 0.8 }
  };

  /* le temps vrai écoulé entre deux images, d'après l'horloge de la boucle : l'histoire avance au même rythme à 60 ou à 3 images par seconde.
     Après une absence (écran éteint, autre banc), on ne rattrape rien. */
  R.horloge = function () { let a = null; return (t, dt) => { const d = a != null && t > a ? t - a : dt || 0; a = t; return d > 1.5 ? 0.05 : d; }; };

  /* les programmes du paysage : compilés au premier emploi, ou d'avance (R.programmes) */
  const S = (vs, fs, nom) => [vs, fs, nom];
  R.sources = function () { const G = R.G; return {
      sol: S(G.tete + R.VS_SOL, R.fsSol(false), 'relief proche'), loin: S(G.tete + R.VS_SOL, R.fsSol(true), 'relief lointain'), cuire: S(null, R.fsCuire(), 'cuisson du sol'), poser: S(G.tete + R.VS_MER, G.tete + R.FS_POSER, 'mer posée'), mer: S(G.tete + R.VS_MER, R.fsMer(), 'mer'),
      coupe: S(G.tete + R.VS_COUPE, R.fsCoupe(), 'coupe'), ciel: S(window.VGL.VS_PLEIN.replace('vec4(p,0.0,1.0)', 'vec4(p,1.0,1.0)'), G.tete + G.base + G.ciel + '#define uBruit uBruitC\nuniform sampler2D uBruitC; uniform float uSousEau;' + G.sousEau + R.FS_CIEL.replace('uniform sampler2D uBruitC, uClair', 'uniform sampler2D uClair'), 'ciel'), pente: S(null, R.fsPente(), 'pentes'), ombre: S(null, R.fsOmbre(), 'ombres'),
      emis: S(null, R.fsEmission(), 'émission'), meler: S(null, FS_MELER, 'terrain continu'), saut: S(null, G.tete + G.base + R.FS_SAUT, 'côte'), lisse: S(null, G.tete + FS_LISSE, 'lissage'), fin: S(null, G.tete + FS_FIN, 'contours')
  }; };
  /* tard : ce que la nuit de « L'île » ne montre pas tout de suite (arbres, oiseaux, coupe) */
  R.programmes = function (tard) {
    const v = R.sourcesVie(), s = R.sources(), n = [v.a, v.o, s.coupe]; if (tard) return n; delete s.coupe;
    return [...Object.values(R.sourcesCiel()), ...Object.values(s), ...Object.values(R.sourcesVapeur()), ...IL.noyau.tirages()];
  };

  /* pixels au plus selon la qualité : sur une grande tablette, « normal » calcule en 1470 × 880 et l'écran agrandit */
  R.budget = (q) => () => ({ eco: 1.15e6, normal: 1.3e6 })[q.niveau] || 2.4e6;

  R.creer = function (gl, opts) {
    opts = opts || {};
    const N = IL.noyau, B = N.borne, C = N.vgl(gl), G = R.G, qual = opts.qualite || { niveau: 'normal', echelle: 1 };
    let niv = NIV[qual.niveau] || NIV.normal;
    if (opts.pano) niv = Object.assign({}, niv, { pano: opts.pano });
    const tb = R.tables(C), T2 = window.TIRAGE.creer(C, { niveaux: 6 });
    const ciel = R.ciel(C, tb); ciel.taille(niv.pano);
    const P = N.paresseux(C, R.sources());
    const lune = R.lune(C);
    const vapeur = R.vapeur ? R.vapeur(C, tb, R) : null, vie = R.vie ? R.vie(C, tb, R) : null;

    /* maille d'un carreau : (q+1)² sommets et une jupe */
    const FIN = [128, 64, 32, 16], CARREAU = 32; const mailles = FIN.map((q) => {
      const v = [], ix = [], n = q + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v.push(i / q, j / q, 0);
      for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const a = j * n + i; if ((i + j) & 1) ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); else ix.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
      const bord = []; for (let i = 0; i < q; i++) bord.push([i, i + 1]); for (let i = 0; i < q; i++) bord.push([i * n + q, (i + 1) * n + q]); for (let i = q; i > 0; i--) bord.push([q * n + i, q * n + i - 1]); for (let i = q; i > 0; i--) bord.push([i * n, (i - 1) * n]);
      for (const [a, b] of bord) { const k = v.length / 3; v.push(v[a * 3], v[a * 3 + 1], 1, v[b * 3], v[b * 3 + 1], 1); ix.push(a, b, k, b, k + 1, k); }
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), inst = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, 16 * 600, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { vao, inst, n: ix.length, q, liste: [] };
    });
    /* la mer : anneaux serrés près de l'œil, larges à l'horizon ; les sommets proches suivent la houle */
    const nappe = (() => { const NA = 120, NR = 90, v = [], ix = []; for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const R1 = r === 0 ? 0 : 1.6 * Math.pow(1e5, (r - 1) / (NR - 1)); v.push(a / NA * 2 - 1, R1); } for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const k = r * (NA + 1) + a; ix.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); }
      const vao = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: ix.length }; })();

    /* textures photographiques */
    const souffle = () => new Promise((ok) => setTimeout(ok, 20));
    let texA = C.texture(1, 1, { donnees: new Uint8Array([110, 110, 110, 255]) }), texB = C.texture(1, 1, { donnees: new Uint8Array([70, 98, 40, 128]) }), texOK = 0;
    const pretes = Promise.all([R.image('basalte'), R.image('cordee'), R.image('canopee')]).then(async ([a, b, c]) => {   // un travail par image : lecture, mélange, envois
      if (mort || !a || !b || !c) return; const n = 768, k = document.createElement('canvas'); k.width = k.height = n; const x = k.getContext('2d', { willReadFrequently: true });
      x.drawImage(a, 0, 0, n, n); const da = x.getImageData(0, 0, n, n); await souffle(); x.drawImage(b, 0, 0, n, n); const db = x.getImageData(0, 0, n, n).data; for (let i = 0; i < db.length; i += 4) da.data[i + 1] = db[i];
      await souffle(); if (mort) return; C.liberer(texA); texA = C.texture(n, n, { donnees: new Uint8Array(da.data.buffer), repete: true, mip: true });
      await souffle(); if (mort) return; C.liberer(texB); texB = C.texture(0, 0, { source: c, repete: true, mip: true }); texOK = 1; r.images = true;
    });

    /* cibles de cuisson, selon la taille du champ */
    let garde = { pose: '', n: 0, ok: false, scene: null, refl: null, quoi: '' }, K = null, W = 0, H = 0, W0 = 0, H0 = 0, scene = null, refl = null, image = null, flot = null, T = null, mort = false, vu = {};
    function couches(l, h) { return { H: C.texture(l, h, { format: 'r32f', filtre: 'proche' }), L: C.texture(l, h, { format: 'rgba16f' }), V: C.texture(l, h, { format: 'rgba16f' }), S: C.texture(l, h, { format: 'rgba8' }) }; }
    /* de la lave en marche : deux relevés (src) et deux terrains montrés (mel, l'un lu, l'autre écrit) */
    function continu() {
      if (K.src || !C.caps.cible32) return !!K.src; const { l, h } = K;
      K.src = [K.jeu, couches(l, h)]; K.mel = [0, 1].map(() => { const q = couches(l, h), f = q.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); [...'HLVS'].forEach((k, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, q[k].t, 0)); gl.drawBuffers([0, 1, 2, 3].map((i) => gl.COLOR_ATTACHMENT0 + i)); q.w = l; q.h = h; q._type = 'terrain'; return q; });
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) { for (const q of [K.src[1], ...K.mel]) for (const k of 'HLVS') C.liberer(q[k]); K.src = K.mel = null; C.caps.cible32 = false; return false; }
      K.tour = 0; K.m = 0; return true;
    }
    function meler(k, a) {
      const A = K.src[1 - K.tour], B = K.src[K.tour], M = K.mel[K.m], O = K.mel[1 - K.m], F = K.F; if (a >= 1) K.F = null;
      cuire(P.meler, O, { uHa: A.H, uLa: A.L, uVa: A.V, uSa: A.S, uHb: B.H, uLb: B.L, uVb: B.V, uSb: B.S, uHm: M.H, uLm: M.L, uVm: M.V, uSm: M.S, uK: k, uA: a }); K.F = F; K.m = 1 - K.m; for (const q of 'HLVS') K[q] = O[q];
    }
    function cuves(c) {
      if (K && K.l === c.l && K.h === c.h) return K;
      if (K) { for (const k in K) if (K[k] && K[k]._type) C.liberer(K[k]); if (K.src) for (const q of [...K.src, ...K.mel]) { for (const k of 'HLVS') C.liberer(q[k]); if (q.f) gl.deleteFramebuffer(q.f); } }
      const l = c.l, h = c.h, n = l * h;
      K = { l, h, jeu: couches(l, h),
        N: C.cible(l, h, { format: 'rgba16f' }), O: C.cible(l, h, { format: 'rgba8' }), E: C.cible(256, 256, { format: 'rgba16f' }), G: C.cible(256, 256, { format: 'rgba16f' }), G2: C.cible(256, 256, { format: 'rgba16f' }), J: C.double(256, 256, { format: 'rgba32f', filtre: 'proche' }), C: C.cible(256, 256, { format: 'rgba16f' }) };
      Object.assign(K, K.jeu); K.tH = new Float32Array(n); T2.taille(256, 256); vu = {};
      return K;
    }
    const dom = (c) => [c.x0 - c.cote / 2, c.z0 - c.cote / 2, 1 / (c.l * c.cote), 1 / (c.h * c.cote)];
    let feuPos = [0, 0, 0, 0];
    /* le champ → textures ; après un premier envoi complet, seule la fenêtre qui change (champ.plus.fenetre) est relue et renvoyée */
    function verser(c, lave) {
      const n = c.l * c.h, { tH } = K, L = lave, D = c.cote, F = K.plein === c && c.plus.fenetre ? c.plus.fenetre : [0, 0, c.l - 1, c.h - 1], w = F[2] - F[0] + 1, hh = F[3] - F[1] + 1, m = w * hh; let sx = 0, sy = 0, sz = 0, sw = 0, brule = false;
      if (!K.pq || K.pq.m !== m) K.pq = { m, H: new Float32Array(m), L: new Float32Array(m * 4), V: new Float32Array(m * 4), S: new Uint8Array(m * 4) };
      const rv = c.plus.riviere || null, pH = K.pq.H, tL = K.pq.L, tV = K.pq.V, tS = K.pq.S; let q = 0;
      for (let j = F[1]; j <= F[3]; j++) for (let i = F[0]; i <= F[2]; i++, q++) {
        const k = j * c.l + i, a = q * 4, lv = c.lave[k], y = c.fond[k] + c.roche[k] + c.sable[k] + c.recif[k] + lv; tH[k] = y; pH[q] = y; if (lv > 0) brule = true;
        tL[a] = lv; if (L) { const re = L.reste[k], ou = L.ouvert[k]; tL[a + 1] = L.T[k] * 0.001; tL[a + 2] = ou; tL[a + 3] = L.peau[k] > 9e5 ? 2.76 : Math.log(1 + L.peau[k]) * 0.2; tV[a] = L.vx[k]; tV[a + 1] = L.vz[k]; tV[a + 2] = re; const p = (lv > 0.2 ? 0.15 + ou : 0) + re * 0.1; if (p > 0.02 && y > c.mer - 6) { sw += p; sx += p * (c.x0 + i * D); sz += p * (c.z0 + j * D); sy += p * y; } }
        else { tL[a + 1] = c.chaleur[k] * 0.001; tL[a + 2] = lv > 0 ? 0.95 : 0; tL[a + 3] = 1; tV[a] = tV[a + 1] = tV[a + 2] = 0; }
        tV[a + 3] = rv ? rv[k] : 0; tS[a] = Math.min(255, c.foret[k] * 255); tS[a + 1] = c.sable[k] > 0 ? Math.min(255, c.sable[k] * 110) : 0; tS[a + 2] = Math.min(255, c.recif[k] * 90);
        tS[a + 3] = c.roche[k] + c.sable[k] > 0.01 ? 255 * Math.exp(-Math.max(0, c.an - c.ne[k]) / 14000) : (c.an > 5e4 ? 0 : 200);
      }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const vers = K.src ? K.src[K.tour] : K.jeu; for (const [t, f, ty, d] of [[vers.H, gl.RED, gl.FLOAT, pH], [vers.L, gl.RGBA, gl.FLOAT, tL], [vers.V, gl.RGBA, gl.FLOAT, tV], [vers.S, gl.RGBA, gl.UNSIGNED_BYTE, tS]]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, F[0], F[1], w, hh, f, ty, d); }
      K.F = m === n ? null : [F[0], F[1], w, hh]; K.plein = c; K.brule = brule;
      feuPos = sw > 0.5 ? [sx / sw, sy / sw + 20, sz / sw, Math.min(1, sw / 260)] : [0, 0, 0, 0];
    }
    /* une passe de cuisson, limitée à la fenêtre qui a changé */
    function cuire(P2, cible, u) { if (K.F) { gl.enable(gl.SCISSOR_TEST); gl.scissor(K.F[0], K.F[1], K.F[2], K.F[3]); } C.passe(P2, cible, u); gl.disable(gl.SCISSOR_TEST); }

    /* carreaux visibles, par finesse */
    let minmax = null;
    function bornes(c) { const nx = Math.ceil(c.l / CARREAU), ny = Math.ceil(c.h / CARREAU); const neuf = !minmax || minmax.nx !== nx || minmax.ny !== ny || !K.F, F = neuf ? null : [K.F[0], K.F[1], K.F[0] + K.F[2], K.F[1] + K.F[3]]; if (neuf) minmax = { nx, ny, a: new Float32Array(nx * ny * 2) }; for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) { if (F && ((u + 1) * CARREAU < F[0] || u * CARREAU > F[2] || (v + 1) * CARREAU < F[1] || v * CARREAU > F[3])) continue; let mi = 1e9, mx = -1e9; for (let j = v * CARREAU; j <= Math.min(c.h - 1, (v + 1) * CARREAU); j += 2) for (let i = u * CARREAU; i <= Math.min(c.l - 1, (u + 1) * CARREAU); i += 2) { const y = K.tH[j * c.l + i]; if (y < mi) mi = y; if (y > mx) mx = y; } minmax.a[(v * nx + u) * 2] = mi; minmax.a[(v * nx + u) * 2 + 1] = mx; } }
    function choisir(c, cam, exag, miroir, sousEau) {
      for (const m of mailles) m.liste.length = 0; const S = CARREAU * c.cote, vp = cam.vp, D = dom(c), ko = (miroir ? 0.45 : 1) * niv.lod * Math.min(1.5, 0.75 / Math.max(0.2, cam.tan[1] * 2)) * (c.cote / 12), pixel = 2 * cam.tan[1] / H;
      for (let v = 0; v < minmax.ny; v++) for (let u = 0; u < minmax.nx; u++) {
        const mi = (minmax.a[(v * minmax.nx + u) * 2] - c.mer) * exag + c.mer, mx = (minmax.a[(v * minmax.nx + u) * 2 + 1] - c.mer) * exag + c.mer + 14; if (mx < c.mer - 1.5 && !sousEau) continue;
        const x = D[0] + u * S, z = D[1] + v * S; let dehors = false; for (let p = 0; p < 5 && !dehors; p++) { let tous = true; for (let q = 0; q < 8 && tous; q++) { const X = x + (q & 1) * S, Y0 = q & 2 ? mx : mi, Y = miroir ? 2 * c.mer - Y0 : Y0, Z = z + (q >> 2) * S; const cx = vp[0] * X + vp[4] * Y + vp[8] * Z + vp[12], cy = vp[1] * X + vp[5] * Y + vp[9] * Z + vp[13], w = vp[3] * X + vp[7] * Y + vp[11] * Z + vp[15]; tous = p === 0 ? cx < -w : p === 1 ? cx > w : p === 2 ? cy < -w : p === 3 ? cy > w : w < 0; } dehors = tous; }
        if (dehors) continue; const dx = Math.max(x - cam.oeil[0], 0, cam.oeil[0] - x - S), dz = Math.max(z - cam.oeil[2], 0, cam.oeil[2] - z - S), dy = Math.max(mi - cam.oeil[1], 0, cam.oeil[1] - mx), d = Math.hypot(dx, dy, dz) / ko;
        const q0 = d < 560 ? 0 : d < 1300 ? 1 : d < 3200 ? 2 : 3, q = miroir ? Math.max(2, q0) : q0, vrai = Math.hypot(dx, dy, dz);
        mailles[q].liste.push({ x, z, S, f: S / FIN[q], d: vrai, pres: !miroir && vrai * pixel < niv.pres });
      }
      for (const m of mailles) m.liste.sort((a, b) => a.d - b.d);   // d'avant en arrière : ce qui est caché n'est pas calculé
    }
    function tirerSol(U) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      for (const pres of [true, false]) { let lie = false; for (const m of mailles) { const L = m.liste.filter((q) => q.pres === pres), n = L.length; if (!n) continue; if (!lie) { C.utiliser(pres ? P.sol : P.loin, U); lie = true; } const v = new Float32Array(n * 4); L.forEach((q, i) => v.set([q.x, q.z, q.S, q.f], i * 4)); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n); } }
      gl.bindVertexArray(null);
    }

    /* ── la matière cuite : teinte et relief fin de la fenêtre de l'île, calculés une fois puis relus.
       D'abord d'un coup en petit, puis repris en fin par tuiles ; avec de la lave en marche, les tuiles tournent sans fin ── */
    let cuit = null;
    function platCuit(n) { const t = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(n)) + 1, gl.RGBA8, n, n); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w: n, h: n, _type: 'mrt', jeter() { t.forEach((x) => gl.deleteTexture(x)); gl.deleteFramebuffer(f); } }; }
    function cuireSol(c, U, cle, sansFin, tuiles) {
      const F = c.plus.fenetre || [0, 0, c.l - 1, c.h - 1], fen = [c.x0 + (F[0] - 0.5) * c.cote, c.z0 + (F[1] - 0.5) * c.cote, (F[2] - F[0] + 1) * c.cote, (F[3] - F[1] + 1) * c.cote];
      if (!cuit || cuit.gros.w !== niv.cuit) { if (cuit) { cuit.gros.jeter(); cuit.petit.jeter(); } cuit = { gros: platCuit(niv.cuit), petit: platCuit(384), cle: null, i: 0 }; }
      const u = (n) => Object.assign({}, U, { uFen: fen, uTexel: fen[2] / n * 0.8 }), mips = () => cuit.gros.t.forEach((x) => { gl.bindTexture(gl.TEXTURE_2D, x); gl.generateMipmap(gl.TEXTURE_2D); }), NT = 8; cuit.fen = fen;
      if (cuit.cle !== cle) {
        cuit.cle = cle; cuit.i = 0; C.passe(P.cuire, cuit.petit, u(384));
        /* agrandi dans la grande image, une couche après l'autre */
        const a = gl.createFramebuffer(), b = gl.createFramebuffer(); for (let q = 0; q < 2; q++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cuit.petit.t[q], 0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cuit.gros.t[q], 0); gl.blitFramebuffer(0, 0, 384, 384, 0, 0, niv.cuit, niv.cuit, gl.COLOR_BUFFER_BIT, gl.LINEAR); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(a); gl.deleteFramebuffer(b); mips(); return true;
      }
      if (cuit.i >= NT * NT && !sansFin) return false; let fait = false;
      for (let q = 0; q < tuiles; q++) { const k = cuit.i % (NT * NT), T = niv.cuit / NT, m = (k * 27) % 64; gl.enable(gl.SCISSOR_TEST); gl.scissor((m % NT) * T, ((m / NT) | 0) * T, T, T);
        if (sansFin && cuit.i >= NT * NT) { C.versCible(cuit.gros); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.45); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.disable(gl.DEPTH_TEST); C.utiliser(P.cuire, u(niv.cuit)); C.plein(); gl.disable(gl.BLEND); } else C.passe(P.cuire, cuit.gros, u(niv.cuit));   // repris sans fin : fondu, pas remplacé d'un coup
        gl.disable(gl.SCISSOR_TEST); cuit.i++; if (cuit.i % (NT * NT) === 0) { mips(); fait = true; if (!sansFin) break; } }
      return fait;
    }

    /* la face de la coupe : colonnes lues dans le champ, du fond à la surface (ou à la mer) */
    let bande = null;
    function tranche(c, o, U, cam) {
      const n = o.coupe.normale, d = o.coupe.d, L = c.l * c.cote / 2, pas = c.cote * 0.5, m = Math.floor(2 * L / pas), v = new Float32Array((m + 1) * 2 * 6), bas = c.mer - (o.coupe.prof || 460); let k = 0;
      const lire = (t, x, z) => N.lireChamp(c, t, x, z);
      for (let i = 0; i <= m; i++) { const s = -L + i * pas, x = n[0] * d - n[1] * s, z = n[1] * d + n[0] * s, f0 = lire(c.fond, x, z), r1 = f0 + lire(c.roche, x, z), f = o.coupe.plancher ? Math.min(r1, lire(o.coupe.plancher, x, z) + (o.coupe.dec || 0)) : f0, t = r1 + lire(c.sable, x, z) + lire(c.recif, x, z) + lire(c.lave, x, z), h = Math.max(t, c.mer); for (const y of [bas, h]) { v[k++] = x; v[k++] = y; v[k++] = z; v[k++] = f; v[k++] = r1; v[k++] = t; } }
      if (!bande) { bande = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(bande.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bande.b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); }
      gl.bindVertexArray(bande.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bande.b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); const co = new Float32Array(16); (o.coupe.conduits || []).slice(0, 4).forEach((q, i) => co.set([q.x, q.z, q.y, q.k], i * 4));
      gl.enable(gl.DEPTH_TEST); C.utiliser(P.coupe, Object.assign({}, U, { uVP: cam.vp, uConduits: co, uNorm: n })); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (m + 1) * 2); gl.bindVertexArray(null);
    }

    /* trois jeux de cibles : 0 réduit pendant un geste, 1 courant, 2 le plus fin quand la caméra est posée ; chacun garde ses couches */
    const jeux = []; let courant = -1, mobile = { t: -9, oeil: null };
    function jeter(q) { for (const c of [q.scene, q.refl, q.image, q.flot, q.garde.scene, q.garde.refl]) if (c) C.liberer(c); q.T.liberer(); q.vap && q.vap.forEach((c) => C.liberer(c)); }
    function prendre(i) {
      if (courant >= 0 && jeux[courant]) jeux[courant].garde = garde; const k = i === 2 ? 1 : i ? niv.def || 1 : niv.geste, me = i === 2 ? niv.merPose : niv.mer;
      if (!jeux[i]) { const w = Math.max(2, Math.round(W0 * k)), h = Math.max(2, Math.round(H0 * k)), f = { format: 'rgba16f', profondeur: true }; const q = jeux[i] = { w, h, mer: me, scene: C.cible(w, h, f), image: C.cible(w, h, { format: 'rgba8' }), refl: C.cible(Math.round(w * niv.reflet), Math.round(h * niv.reflet), f), flot: C.cible(Math.round(w * me), Math.round(h * me), { format: 'rgba16f' }), T: window.TIRAGE.creer(C, { niveaux: niv.halo }), garde: { pose: '', n: 0, ok: false, scene: null, refl: null, quoi: '' } }; q.T.taille(w, h); if (vapeur) q.vap = vapeur.cibles(w, h, niv); }
      const q = jeux[i]; courant = i; W = q.w; H = q.h; scene = q.scene; image = q.image; refl = q.refl; flot = q.flot; T = q.T; garde = q.garde; if (vapeur) vapeur.prendre(q.vap, niv);
    }

    const r = {
      images: false, pretes, ciel, tables: tb, C, vapeur, vie, stats: {},
      taille(w, h, jeu) { if (w === W0 && h === H0) return; W0 = w; H0 = h; for (const q of jeux) if (q) jeter(q); jeux.length = 0; prendre(jeu === 2 && niv.merPose ? 2 : 1); },
      niveau(n) { niv = Object.assign({}, NIV[n] || NIV.normal, opts.pano ? { pano: opts.pano } : {}); ciel.taille(niv.pano); const w = W0, h = H0; W0 = 0; if (w) r.taille(w, h); },
      /* tout le ciel d'un coup (photo, essais) ; sinon il se cuit par tuiles au fil des images */
      cielPret() { ciel.tout(); },
      /* (photo, essais) finit d'un coup la cuisson du sol à la prochaine image ; rend vrai quand tout est fin */
      cuire() { if (!cuit || cuit.i >= 64) return true; vu.presse = 1; return false; },
      oublier() { vu = {}; if (cuit) cuit.cle = null; for (const q of jeux) if (q) { q.garde.ok = false; q.garde.pose = ''; } garde.ok = false; garde.pose = ''; if (K) K.plein = null; }, cuves: () => K,
      dessiner(o) {
        const chr = o.chrono; let tc = 0; const top = (n) => { if (!chr) return; const fl = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) !== gl.UNSIGNED_BYTE; gl.readPixels(0, 0, 1, 1, gl.RGBA, fl ? gl.FLOAT : gl.UNSIGNED_BYTE, fl ? unPf : unPx); const t2 = performance.now(); if (n) chr[n] = (chr[n] || 0) + t2 - tc; tc = t2; };
        const c = o.champ, lave = o.lave || null, exag = o.exag || 1, t = o.t || 0; cuves(c);
        /* un geste ou un vol rapide : l'image se fait plus petite ; elle redevient fine un quart de seconde après l'arrêt */
        { const q = N.camera(o.cam, W0 / H0), av = mobile.oeil, d = av ? Math.hypot(q.oeil[0] - av[0], q.oeil[1] - av[1], q.oeil[2] - av[2]) / (o.cam.dist || 1000) + Math.hypot(q.avant[0] - mobile.avant[0], q.avant[1] - mobile.avant[1], q.avant[2] - mobile.avant[2]) : 0, pas = Math.max(0.016, Math.min(1, o.dt || 0.016)); if (o.geste || d / pas > 0.09 && o.dt > 0) mobile.t = t; if (o.geste || d > 1e-5 || !(t >= mobile.p)) mobile.p = t; mobile.oeil = q.oeil; mobile.avant = q.avant; const petit = o.finesse === 'geste' || !o.finesse && t >= mobile.t && t - mobile.t < 0.25 && niv.geste < 1; const v = petit ? 0 : niv.merPose && (o.finesse === 'posee' || !o.finesse && t - mobile.p > 0.6) ? 2 : 1; if (v !== courant) prendre(v); }
        const cam = N.camera(o.cam, W / H), heure = o.heure != null ? o.heure : 18.5; let A = R.heure(heure);
        if (o.cam.sol !== false && !o.sousMer) { const y = N.lireChamp(c, K.tH, cam.oeil[0], cam.oeil[2]) * exag; const bas = Math.max(y + 6, c.mer + 1.6); if (vu.v != null && cam.oeil[1] < bas && !o.sousMer) { const e = Object.assign({}, o.cam); e.cible = [o.cam.cible[0], o.cam.cible[1] + (bas - cam.oeil[1]) * 1.02, o.cam.cible[2]]; Object.assign(cam, N.camera(e, W / H)); } }
        top();
        /* 1. ce qui a changé */
        const D = dom(c), clef0 = c.version + ':' + (lave ? lave.version : 0), coule = !!lave && o.rythme == null && continu(); let recuit = false, clef = clef0;
        if (vu.v !== clef0 && (vu.quand == null || t - vu.quand >= (o.rythme != null ? o.rythme : coule ? 0.2 : 0.07) || t < vu.quand)) {
          const neuf = K.plein !== c || vu.quand == null || t < vu.quand; if (coule) { if (!neuf) K.tour = 1 - K.tour; vu.duree = neuf ? 0 : B(t - vu.quand, 0.05, 0.6); vu.pose = neuf; }
          verser(c, lave); vu.v = clef0; vu.quand = t; if (!coule) { recuit = true; cuire(P.pente, K.N, { uH: K.H, uGrille: [c.l, c.h, c.cote] }); } bornes(c);
        }
        /* le terrain qui coule : chaque image le rapproche du calcul, à la même vitesse quelle que soit la cadence */
        if (coule) {
          const pas = t - (vu.tM == null ? t : vu.tM), k = vu.duree ? Math.min(1, (t - vu.quand) / vu.duree) : 1; vu.tM = t; vu.serieM = vu.serieM || 0;
          if (vu.pose) { meler(1, 1); meler(1, 1); vu.pose = false; recuit = true; }
          else if (pas > 0 && t - vu.quand < 4) { meler(k, 1 - Math.exp(-pas / 0.38)); recuit = true; }
          if (recuit) { vu.serieM++; cuire(P.pente, K.N, { uH: K.H, uGrille: [c.l, c.h, c.cote] }); } clef = 'm' + vu.serieM;
        }
        const commun = { uH: K.H, uBruit: tb.bruit, uDom: D, uGrille: [c.l, c.h, c.cote], uExag: exag, uMer: c.mer, uKN: K.N, uKL: K.L, uKV: K.V, uKS: K.S, uKO: K.O, uCN: tb.cn, uTemps: t, uCour: t * (o.courant != null ? o.courant : 1) };
        const cielCle = JSON.stringify([heure, o.couv, o.voile, o.graine]);
        if (vu.heure !== cielCle) { vu.heure = cielCle; ciel.demander({ heure, couv: o.couv, voile: o.voile, graine: o.graine }); }
        if (ciel.enCours()) ciel.avancer(o.tuiles || 1); A = ciel.astres;   // la lumière est celle du ciel en place : ils changent ensemble
        const cleOmbre = Math.round(A.astre[0] * 200) + ',' + Math.round(A.astre[1] * 200) + ',' + exag;
        const mer0 = () => C.passe(P.saut, K.J, { uQuoi: 0, uKN: K.N, uMer: c.mer, uDom: D, uS: K.C }), saut = (p) => C.passe(P.saut, K.J, { uQuoi: 1, uS: K.J.lire, uPas: p, uKN: K.N });
        if (coule && vu.tOmbre != null && vu.cleOmbre === cleOmbre && vu.champO === c && t >= vu.tOmbre) {
          /* ombres et distance à la côte : reprises en douze petites étapes, une par image, au lieu d'un coup de frein deux fois par seconde */
          const e = vu.etape || 0; if (e || recuit && t - vu.tOmbre > 0.5) {
            if (e === 0) vu.tOmbre = t;
            if (e < 4) { const F = K.F || [0, 0, c.l, c.h], h0 = Math.floor(F[3] * e / 4), h1 = Math.floor(F[3] * (e + 1) / 4); gl.enable(gl.SCISSOR_TEST); gl.scissor(F[0], F[1] + h0, F[2], h1 - h0); C.passe(P.ombre, K.O, { uKN: K.N, uDom: D, uL: A.astre, uExag: exag, uMer: c.mer, uPas: c.cote }); gl.disable(gl.SCISSOR_TEST); }
            else if (e === 4) { mer0(); saut(128); } else if (e < 8) { const p = 1024 >> (2 * e - 6); saut(p); if (p > 1) saut(p >> 1); } else if (e === 8) saut(1);
            else { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, (e - 9) * 86, 256, 86); C.passe(P.saut, K.C, { uQuoi: 2, uS: K.J.lire, uKN: K.N, uMer: c.mer, uDom: D }); gl.disable(gl.SCISSOR_TEST); }
            vu.etape = (e + 1) % 12; }
        } else if ((recuit && (vu.tOmbre == null || t - vu.tOmbre > 0.6 || t < vu.tOmbre || o.rythme === 0)) || vu.cleOmbre !== cleOmbre || vu.ombreV !== clef && t - vu.tOmbre > 0.6) {
          vu.etape = 0; const F0 = K.F; if (vu.cleOmbre !== cleOmbre || vu.champO !== c) K.F = null; vu.champO = c; vu.tOmbre = t; vu.cleOmbre = cleOmbre; vu.ombreV = clef; cuire(P.ombre, K.O, { uKN: K.N, uDom: D, uL: A.astre, uExag: exag, uMer: c.mer, uPas: c.cote }); K.F = F0;
          mer0(); for (let p = 128; p >= 1; p >>= 1) saut(p); C.passe(P.saut, K.C, { uQuoi: 2, uS: K.J.lire, uKN: K.N, uMer: c.mer, uDom: D });
        }
        if (vu.lueur == null || recuit && (!coule || (vu.serieM & 1))) { vu.lueur = 1; C.passe(P.emis, K.E, commun); const f = T2.halo(K.E, { seuil: [0, 0], poids: [1.5, 1.1, 0.42, 0.11, 0.02, 0.0] }); C.passe(P.lisse, K.G, { uT: f }); }
        top('cuisson');
        /* 2. lumières */
        const feuK = (o.feu != null ? o.feu : 1) * (0.72 * A.nuit + 0.55 * (1 - A.nuit)) / A.expo * (A.nuit > 0.5 ? 2.9 : 1.7);
        const brume = o.brume != null ? o.brume : 1, vallee = o.vallee || 0;
        const U = Object.assign(commun, {
          uPano: ciel.pano, uPanoT: ciel.T, uSol: [...A.astre, 1], uSolC: A.couleur, uNuit: A.nuit, uBrume: [2.6e-5 * brume, 260, vallee, 90], uLueur: K.G, uFeu: [feuPos[0], feuPos[1], feuPos[2], feuPos[3] * feuK * 0.11 * brume],
          uAmb: [0.74, 0.97, 1.36].map((v) => 1 + (v * (1.35 + 1.5 * (1 - N.doux(0.04, 0.42, A.soleil[1]))) - 1) * (1 - A.nuit)), uTexA: texA, uTexB: texB, uTexOK: texOK, uFeuK: feuK, uOeil: cam.oeil, uPixel: 2 * cam.tan[1] / H, uCoupe: o.coupe ? [o.coupe.normale[0], o.coupe.normale[1], o.coupe.d, 1] : [0, 0, 0, 0]
        });
        const dec = cam.decale; const dz = cam.avant.map((v, i) => v - cam.haut[i] * dec * cam.tan[1]), dx = cam.droite.map((v) => v * cam.tan[0]), dy = cam.haut.map((v) => v * cam.tan[1]);
        const vuCiel = { uOeil: cam.oeil, uDx: dx, uDy: dy, uDz: dz, uSoleil: A.soleil, uLune: A.lune, uBruitC: tb.bruit, uClair: ciel.clair, uNues: ciel.nues, uMaxN: ciel.max, uCoupeOn: o.coupe ? 1 : 0, uLuneT: lune };
        /* la matière du sol : relue au loin, calculée seulement tout près */
        const brule = !!lave || K.brule; U.uLaveOn = brule ? 1 : 0; U.uCascOn = c.plus.cascades && c.plus.cascades.length ? 1 : 0;
        const frais = cuireSol(c, U, (c.plus.graine || 0) + '|' + (c.plus.semis || '') + '|' + texOK + '|' + exag + '|' + (lave ? 'l' + (vu.serie || 0) : c.plus.semis ? '' : c.version), !!lave, vu.presse ? (vu.presse = 0, 64) : o.tuilesSol || (lave ? 1 : 2)); if (frais && !lave) garde.ok = false;
        U.uCuitA = { t: cuit.gros.t[0] }; U.uCuitB = { t: cuit.gros.t[1] }; U.uFen = cuit.fen; top('sol cuit');
        /* ce qui ne bouge pas se garde : caméra posée, même terrain, même heure → relief et arbres (couleur et profondeur) et reflet
           du relief sont repris d'une image à l'autre ; avec de la lave en marche, ils sont redessinés une image sur trois */
        const pose = [cam.oeil, cam.avant].map((v) => v.map((x) => x.toFixed(o.lent ? 2 : 3)).join()).join() + cam.proj[5].toFixed(4) + dec.toFixed(4) + cielCle + ciel.astres.h + texOK + (vie ? vie.pret() : 0) + JSON.stringify(o.coupe || 0), memePose = garde.pose === pose && !o.sansGarde; garde.pose = pose; garde.n = memePose ? garde.n + 1 : 0; if (!memePose) garde.ok = false;
        const vivant = garde.quoi !== clef, refaire = !memePose || !garde.ok || vivant && (coule ? garde.n % 2 === 0 : garde.n % 3 === 0), refaireR = !memePose || (coule ? garde.n === 1 || vivant && garde.n % 2 === 1 : refaire);   // le terrain qui coule : le relief une image sur deux, son reflet l'autre ; la charge reste égale
        const sousEau = cam.oeil[1] < c.mer - 0.2; U.uSousEau = sousEau ? 1 : 0;
        /* 3. reflet plan */
        const vpm = N.mat.mul(cam.vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * c.mer, 0, 1])), garder = memePose && garde.n >= 1;
        const vider = (f, a) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.viewport(0, 0, f.w, f.h); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clearColor(0, 0, 0, a); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
        const copier = (de, vers, bits) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, de.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, vers.f); gl.blitFramebuffer(0, 0, de.w, de.h, 0, 0, vers.w, vers.h, bits, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, vers.f); };
        if (garder && !garde.scene) { garde.scene = C.cible(W, H, { format: 'rgba16f', profondeur: true }); garde.refl = C.cible(refl.w, refl.h, { format: 'rgba16f' }); }
        if (refaireR || !garder) { vider(refl, 0); if (!sousEau) { choisir(c, cam, exag, true, false); tirerSol(Object.assign({}, U, { uVP: cam.vp, uMiroir: 1 })); } if (garder && !coule) copier(refl, garde.refl, gl.COLOR_BUFFER_BIT); }
        else copier(garde.refl, refl, gl.COLOR_BUFFER_BIT);
        const fog = { cam, vuCiel, A, feuK, U, champ: c, nuitK: A.nuit, posee: memePose, reprendre: coule && garder && refaire && garde.n > 9 };   // reprendre : le panache d'avant sert encore à cette image, le relief a pris la place
        if (vapeur && !sousEau && (!coule || refaireR || !garder)) { vapeur.dansReflet(refl, o, fog); if (coule && garder) copier(refl, garde.refl, gl.COLOR_BUFFER_BIT); }
        top('reflet');
        /* 4. la scène */
        if (refaire || !garder) {
          vider(scene, 6e4); choisir(c, cam, exag, false, o.sousMer || sousEau); tirerSol(Object.assign({}, U, { uVP: cam.vp, uMiroir: 0 })); top('relief');
          if (vie) vie.arbres(o, fog, niv); if (o.coupe) tranche(c, o, U, cam); top('arbres');
          if (garder) { copier(scene, garde.scene, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); garde.ok = true; garde.quoi = clef; }
        } else { copier(garde.scene, scene, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); top('relief'); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
        const fo = new Float32Array(32); (o.foyers || []).slice(0, 8).forEach((f, i) => fo.set([f.x, f.z, f.r || 60, f.q], i * 4));
        const UM = Object.assign({}, U, vuCiel, { uVP: cam.vp, uMer0: c.mer, uReflet: refl, uCote: K.C, uVPm: vpm, uHoule: o.houle != null ? o.houle : 1, uFoyers: fo, uTurb: o.trouble || [0, 0, 0], uFin: niv.fin });
        const nappeTirer = () => { gl.bindVertexArray(nappe.vao); gl.drawElements(gl.TRIANGLES, nappe.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); };
        if (jeux[courant].mer < 1) {   // calculée en petit, posée en grand
          gl.bindFramebuffer(gl.FRAMEBUFFER, flot.f); gl.viewport(0, 0, flot.w, flot.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); C.utiliser(P.mer, Object.assign(UM, { uTaille: [flot.w, flot.h], uCache: scene, uCacheOn: 1, uPixel: U.uPixel / jeux[courant].mer })); nappeTirer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); C.utiliser(P.poser, Object.assign(UM, { uTaille: [W, H], uFlot: flot })); nappeTirer();
        } else { C.utiliser(P.mer, Object.assign(UM, { uTaille: [W, H], uCache: K.O, uCacheOn: 0 })); nappeTirer(); }
        top('mer');
        /* le ciel derrière tout */
        gl.depthMask(false); C.utiliser(P.ciel, Object.assign({}, U, vuCiel)); gl.depthFunc(gl.LEQUAL); C.plein(); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); top('ciel');
        if (vie) vie.oiseaux(scene, o, fog);
        /* 5. vapeur, éclats */
        if (vapeur) vapeur.dessiner(scene, cam.oeil[1] < c.mer - 1 && o.panaches ? Object.assign({}, o, { panaches: [] }) : o, fog);   // sous l'eau, le panache reste au-dessus de la surface
        gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
        top('vapeur');
        /* 6. le tirage */
        const halo = memePose && garde.n % 2 && garde.halo ? garde.halo : (garde.halo = T.halo(scene, { seuil: [0, 0], poids: [0.5, 0.8, 1, 1.1, 1.1, 1] }));   // le halo sert deux images quand la caméra est posée
        T.composer(scene, image, { courbe: A.nuit > 0.5 ? 'aces' : 'agx', expo: A.expo * (o.expo || 1) * (A.nuit > 0.5 ? 1 : 1.75), halo: o.halo != null ? o.halo : 0.85, haloCible: halo, seuil: [0, 0], poids: [0.5, 0.8, 1, 1.1, 1.1, 1], vignette: o.vignette != null ? o.vignette : 0.42, grain: 1.2 / 255, t: t % 100 });
        C.passe(P_fin(), o.sortie || null, { uT: image, uTx: [1 / W, 1 / H], uGrade: [1.10 + 0.16 * (1 - A.nuit), 0.10 + 0.55 * (1 - A.nuit)] });
        top('tirage');
        r.stats = { carreaux: mailles.map((m) => m.liste.length), def: [W, H], feu: feuPos };
      },
      hauteur(x, z) { return K ? K.tH[0] !== undefined ? N.lireChamp(dernierChamp || { x0: 0, z0: 0, cote: 1, l: K.l, h: K.h }, K.tH, x, z) : 0 : 0; },
      detruire() { mort = true; C.toutLiberer(); const e = gl.getExtension('WEBGL_lose_context'); if (e && !opts.partage) e.loseContext(); }, get definition() { return [W, H]; }
    };
    let dernierChamp = null; const unPx = new Uint8Array(4), unPf = new Float32Array(4);
    function P_fin() { return P.fin; }
    if (qual.ecouter) r.retirer = qual.ecouter(() => { if (!mort) r.niveau(qual.niveau); });
    return r;
  };
  /* le terrain montré : entre les deux derniers relevés du calcul, puis adouci dans le temps (uA) ; il coule au lieu de sauter d'un relevé à l'autre */
  const FS_MELER = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uHa, uLa, uVa, uSa, uHb, uLb, uVb, uSb, uHm, uLm, uVm, uSm; uniform float uK, uA; layout(location=0) out vec4 oH; layout(location=1) out vec4 oL; layout(location=2) out vec4 oV; layout(location=3) out vec4 oS;
vec4 m(sampler2D a, sampler2D b, sampler2D c){ ivec2 q = ivec2(gl_FragCoord.xy); vec4 x = mix(texelFetch(a, q, 0), texelFetch(b, q, 0), uK); return uA >= 1. ? x : mix(texelFetch(c, q, 0), x, uA); }
void main(){ oH = m(uHa, uHb, uHm); oL = m(uLa, uLb, uLm); oV = m(uVa, uVb, uVm); oS = m(uSa, uSb, uSm); }`;
  const FS_LISSE = `in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ vec2 e = 1. / vec2(textureSize(uT, 0)); vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uT, vUv + vec2(x, y) * e * 1.3).rgb; o = vec4(c / 9., 1.); }`;
  /* contours adoucis : d'après le principe de FXAA (Lottes 2009), version courte réécrite */
  const FS_FIN = `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uTx; uniform vec2 uGrade; float l(vec3 c){ return dot(c, vec3(.299, .587, .114)); } vec3 teinte(vec3 c){ c = clamp(mix(vec3(l(c)), c, uGrade.x), 0., 1.); return mix(c, c * c * (3. - 2. * c), uGrade.y); }
void main(){ vec3 m = texture(uT, vUv).rgb; float M = l(m), a = l(texture(uT, vUv + uTx * vec2(-1., -1.)).rgb), b = l(texture(uT, vUv + uTx * vec2(1., -1.)).rgb), c = l(texture(uT, vUv + uTx * vec2(-1., 1.)).rgb), d = l(texture(uT, vUv + uTx).rgb);
  float mi = min(M, min(min(a, b), min(c, d))), mx = max(M, max(max(a, b), max(c, d))); if (mx - mi < max(.03, mx * .10)){ o = vec4(teinte(m), 1.); return; }
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03125, .0078)); g = clamp(g * k, -6., 6.) * uTx;
  vec3 A = .5 * (texture(uT, vUv - g * .1667).rgb + texture(uT, vUv + g * .1667).rgb), B = A * .5 + .25 * (texture(uT, vUv - g * .5).rgb + texture(uT, vUv + g * .5).rgb); float lb = l(B); o = vec4(teinte(lb < mi || lb > mx ? A : B), 1.); }`;
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
