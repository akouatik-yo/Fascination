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
  const NIV = {
    eco: { pano: 2048, fin: 0, reflet: 0.33, vapeur: 5, pas: 22, lod: 0.6, halo: 5 },
    normal: { pano: 4096, fin: 1, reflet: 0.5, vapeur: 4, pas: 30, lod: 1, halo: 6 },
    beau: { pano: 6144, fin: 2, reflet: 0.5, vapeur: 3, pas: 40, lod: 1.35, halo: 6 }
  };

  R.creer = function (gl, opts) {
    opts = opts || {};
    const N = IL.noyau, C = N.vgl(gl), G = R.G, qual = opts.qualite || { niveau: 'normal', echelle: 1 };
    let niv = NIV[qual.niveau] || NIV.normal;
    if (opts.pano) niv = Object.assign({}, niv, { pano: opts.pano });
    const tb = R.tables(C), T = window.TIRAGE.creer(C, { niveaux: niv.halo }), T2 = window.TIRAGE.creer(C, { niveaux: 6 });
    const ciel = R.ciel(C, tb); ciel.taille(niv.pano);
    const P = {
      sol: C.programme(G.tete + R.VS_SOL, R.fsSol(), 'relief'), mer: C.programme(G.tete + R.VS_MER, R.fsMer(), 'mer'),
      coupe: C.programme(G.tete + R.VS_COUPE, R.fsCoupe(), 'coupe'), ciel: C.programme(window.VGL.VS_PLEIN.replace('vec4(p,0.0,1.0)', 'vec4(p,1.0,1.0)'), G.tete + G.base + G.ciel + '#define uBruit uBruitC\nuniform sampler2D uBruitC; uniform float uSousEau;' + G.sousEau + R.FS_CIEL.replace('uniform sampler2D uBruitC, uClair', 'uniform sampler2D uClair'), 'ciel'), pente: C.programme(null, R.fsPente(), 'pentes'), ombre: C.programme(null, R.fsOmbre(), 'ombres'),
      emis: C.programme(null, R.fsEmission(), 'émission'), saut: C.programme(null, G.tete + G.base + R.FS_SAUT, 'côte'), lisse: C.programme(null, G.tete + FS_LISSE, 'lissage')
    };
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
    let texA = C.texture(1, 1, { donnees: new Uint8Array([110, 110, 110, 255]) }), texB = C.texture(1, 1, { donnees: new Uint8Array([70, 98, 40, 128]) }), texOK = 0;
    const pretes = Promise.all([R.image('basalte'), R.image('cordee'), R.image('canopee')]).then(([a, b, c]) => {
      if (mort || !a || !b || !c) return; const n = 768, k = document.createElement('canvas'); k.width = k.height = n; const x = k.getContext('2d', { willReadFrequently: true });
      x.drawImage(a, 0, 0, n, n); const da = x.getImageData(0, 0, n, n); x.drawImage(b, 0, 0, n, n); const db = x.getImageData(0, 0, n, n).data; for (let i = 0; i < db.length; i += 4) da.data[i + 1] = db[i];
      C.liberer(texA); texA = C.texture(n, n, { donnees: new Uint8Array(da.data.buffer), repete: true, mip: true, aniso: true });
      C.liberer(texB); texB = C.texture(0, 0, { source: c, repete: true, mip: true, aniso: true }); texOK = 1; r.images = true;
    });

    /* cibles de cuisson, selon la taille du champ */
    let garde = { pose: '', n: 0, ok: false, scene: null, refl: null, quoi: '' }, K = null, W = 0, H = 0, scene = null, refl = null, image = null, mort = false, vu = {};
    function cuves(c) {
      if (K && K.l === c.l && K.h === c.h) return K;
      if (K) for (const k in K) if (K[k] && K[k]._type) C.liberer(K[k]);
      const l = c.l, h = c.h, n = l * h;
      K = { l, h, H: C.texture(l, h, { format: 'r32f', filtre: 'proche' }), L: C.texture(l, h, { format: 'rgba16f' }), V: C.texture(l, h, { format: 'rgba16f' }), S: C.texture(l, h, { format: 'rgba8' }),
        N: C.cible(l, h, { format: 'rgba16f' }), O: C.cible(l, h, { format: 'rgba8' }), E: C.cible(256, 256, { format: 'rgba16f' }), G: C.cible(256, 256, { format: 'rgba16f' }), G2: C.cible(256, 256, { format: 'rgba16f' }), J: C.double(256, 256, { format: 'rgba32f', filtre: 'proche' }), C: C.cible(256, 256, { format: 'rgba16f' }) };
      K.tH = new Float32Array(n); T2.taille(256, 256); vu = {};
      return K;
    }
    const dom = (c) => [c.x0 - c.cote / 2, c.z0 - c.cote / 2, 1 / (c.l * c.cote), 1 / (c.h * c.cote)];
    let feuPos = [0, 0, 0, 0];
    /* le champ → textures ; après un premier envoi complet, seule la fenêtre qui change (champ.plus.fenetre) est relue et renvoyée */
    function verser(c, lave) {
      const n = c.l * c.h, { tH } = K, L = lave, D = c.cote, F = K.plein === c && c.plus.fenetre ? c.plus.fenetre : [0, 0, c.l - 1, c.h - 1], w = F[2] - F[0] + 1, hh = F[3] - F[1] + 1, m = w * hh; let sx = 0, sy = 0, sz = 0, sw = 0;
      if (!K.pq || K.pq.m !== m) K.pq = { m, H: new Float32Array(m), L: new Float32Array(m * 4), V: new Float32Array(m * 4), S: new Uint8Array(m * 4) };
      const rv = c.plus.riviere || null, pH = K.pq.H, tL = K.pq.L, tV = K.pq.V, tS = K.pq.S; let q = 0;
      for (let j = F[1]; j <= F[3]; j++) for (let i = F[0]; i <= F[2]; i++, q++) {
        const k = j * c.l + i, a = q * 4, lv = c.lave[k], y = c.fond[k] + c.roche[k] + c.sable[k] + c.recif[k] + lv; tH[k] = y; pH[q] = y;
        tL[a] = lv; if (L) { const re = L.reste[k], ou = L.ouvert[k]; tL[a + 1] = L.T[k] * 0.001; tL[a + 2] = ou; tL[a + 3] = L.peau[k] > 9e5 ? 2.76 : Math.log(1 + L.peau[k]) * 0.2; tV[a] = L.vx[k]; tV[a + 1] = L.vz[k]; tV[a + 2] = re; const p = (lv > 0.2 ? 0.15 + ou : 0) + re * 0.1; if (p > 0.02 && y > c.mer - 6) { sw += p; sx += p * (c.x0 + i * D); sz += p * (c.z0 + j * D); sy += p * y; } }
        else { tL[a + 1] = c.chaleur[k] * 0.001; tL[a + 2] = lv > 0 ? 0.3 : 0; tL[a + 3] = 1; tV[a] = tV[a + 1] = tV[a + 2] = 0; }
        tV[a + 3] = rv ? rv[k] : 0; tS[a] = Math.min(255, c.foret[k] * 255); tS[a + 1] = c.sable[k] > 0 ? Math.min(255, c.sable[k] * 110) : 0; tS[a + 2] = Math.min(255, c.recif[k] * 90);
        tS[a + 3] = c.roche[k] + c.sable[k] > 0.01 ? 255 * Math.exp(-Math.max(0, c.an - c.ne[k]) / 14000) : (c.an > 5e4 ? 0 : 200);
      }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (const [t, f, ty, d] of [[K.H, gl.RED, gl.FLOAT, pH], [K.L, gl.RGBA, gl.FLOAT, tL], [K.V, gl.RGBA, gl.FLOAT, tV], [K.S, gl.RGBA, gl.UNSIGNED_BYTE, tS]]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, F[0], F[1], w, hh, f, ty, d); }
      K.F = m === n ? null : [F[0], F[1], w, hh]; K.plein = c;
      feuPos = sw > 0.5 ? [sx / sw, sy / sw + 20, sz / sw, Math.min(1, sw / 260)] : [0, 0, 0, 0];
    }
    /* une passe de cuisson, limitée à la fenêtre qui a changé */
    function cuire(P2, cible, u) { if (K.F) { gl.enable(gl.SCISSOR_TEST); gl.scissor(K.F[0], K.F[1], K.F[2], K.F[3]); } C.passe(P2, cible, u); gl.disable(gl.SCISSOR_TEST); }

    /* carreaux visibles, par finesse */
    let minmax = null;
    function bornes(c) { const nx = Math.ceil(c.l / CARREAU), ny = Math.ceil(c.h / CARREAU); minmax = { nx, ny, a: new Float32Array(nx * ny * 2) }; for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) { let mi = 1e9, mx = -1e9; for (let j = v * CARREAU; j <= Math.min(c.h - 1, (v + 1) * CARREAU); j += 2) for (let i = u * CARREAU; i <= Math.min(c.l - 1, (u + 1) * CARREAU); i += 2) { const y = K.tH[j * c.l + i]; if (y < mi) mi = y; if (y > mx) mx = y; } minmax.a[(v * nx + u) * 2] = mi; minmax.a[(v * nx + u) * 2 + 1] = mx; } }
    function choisir(c, cam, exag, miroir, sousEau) {
      for (const m of mailles) m.liste.length = 0; const S = CARREAU * c.cote, vp = cam.vp, D = dom(c), ko = (miroir ? 0.45 : 1) * niv.lod * Math.min(1.5, 0.75 / Math.max(0.2, cam.tan[1] * 2)) * (c.cote / 12);
      for (let v = 0; v < minmax.ny; v++) for (let u = 0; u < minmax.nx; u++) {
        const mi = (minmax.a[(v * minmax.nx + u) * 2] - c.mer) * exag + c.mer, mx = (minmax.a[(v * minmax.nx + u) * 2 + 1] - c.mer) * exag + c.mer + 14; if (mx < c.mer - 1.5 && !sousEau) continue;
        const x = D[0] + u * S, z = D[1] + v * S; let dehors = false; for (let p = 0; p < 5 && !dehors; p++) { let tous = true; for (let q = 0; q < 8 && tous; q++) { const X = x + (q & 1) * S, Y0 = q & 2 ? mx : mi, Y = miroir ? 2 * c.mer - Y0 : Y0, Z = z + (q >> 2) * S; const cx = vp[0] * X + vp[4] * Y + vp[8] * Z + vp[12], cy = vp[1] * X + vp[5] * Y + vp[9] * Z + vp[13], w = vp[3] * X + vp[7] * Y + vp[11] * Z + vp[15]; tous = p === 0 ? cx < -w : p === 1 ? cx > w : p === 2 ? cy < -w : p === 3 ? cy > w : w < 0; } dehors = tous; }
        if (dehors) continue; const dx = Math.max(x - cam.oeil[0], 0, cam.oeil[0] - x - S), dz = Math.max(z - cam.oeil[2], 0, cam.oeil[2] - z - S), dy = Math.max(mi - cam.oeil[1], 0, cam.oeil[1] - mx), d = Math.hypot(dx, dy, dz) / ko;
        const q = d < 560 ? 0 : d < 1300 ? 1 : d < 3200 ? 2 : 3; mailles[miroir ? Math.max(1, q) : q].liste.push(x, z, S, S / FIN[miroir ? Math.max(1, q) : q]);
      }
    }
    function tirerSol(U) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); C.utiliser(P.sol, U);
      for (const m of mailles) { const n = m.liste.length / 4; if (!n) continue; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(m.liste)); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n); }
      gl.bindVertexArray(null);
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

    const r = {
      images: false, pretes, ciel, tables: tb, C, vapeur, vie, stats: {},
      taille(w, h) {
        if (w === W && h === H) return; W = w; H = h; for (const c of [scene, refl, image, garde.scene, garde.refl]) if (c) C.liberer(c); garde = { pose: '', n: 0, ok: false, scene: null, refl: null, quoi: '' };
        scene = C.cible(w, h, { format: 'rgba16f', profondeur: true }); image = C.cible(w, h, { format: 'rgba8' });
        refl = C.cible(Math.round(w * niv.reflet), Math.round(h * niv.reflet), { format: 'rgba16f', profondeur: true }); T.taille(w, h); if (vapeur) vapeur.taille(w, h, niv);
      },
      niveau(n) { niv = Object.assign({}, NIV[n] || NIV.normal, opts.pano ? { pano: opts.pano } : {}); ciel.taille(niv.pano); const w = W, h = H; W = 0; if (w) r.taille(w, h); },
      /* tout le ciel d'un coup (photo, essais) ; sinon il se cuit par tuiles au fil des images */
      cielPret() { ciel.tout(); },
      oublier() { vu = {}; garde.ok = false; garde.pose = ''; if (K) K.plein = null; }, cuves: () => K,
      dessiner(o) {
        const chr = o.chrono; let tc = 0; const top = (n) => { if (!chr) return; const fl = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) !== gl.UNSIGNED_BYTE; gl.readPixels(0, 0, 1, 1, gl.RGBA, fl ? gl.FLOAT : gl.UNSIGNED_BYTE, fl ? unPf : unPx); const t2 = performance.now(); if (n) chr[n] = (chr[n] || 0) + t2 - tc; tc = t2; };
        const c = o.champ, lave = o.lave || null, exag = o.exag || 1, t = o.t || 0; cuves(c); const cam = N.camera(o.cam, W / H), A = R.heure(o.heure != null ? o.heure : 18.5);
        if (o.cam.sol !== false && !o.sousMer) { const y = N.lireChamp(c, K.tH, cam.oeil[0], cam.oeil[2]) * exag; const bas = Math.max(y + 6, c.mer + 1.6); if (vu.v != null && cam.oeil[1] < bas && !o.sousMer) { const e = Object.assign({}, o.cam); e.cible = [o.cam.cible[0], o.cam.cible[1] + (bas - cam.oeil[1]) * 1.02, o.cam.cible[2]]; Object.assign(cam, N.camera(e, W / H)); } }
        top();
        /* 1. ce qui a changé */
        const D = dom(c), clef = c.version + ':' + (lave ? lave.version : 0); let recuit = false;
        if (vu.v !== clef && (vu.quand == null || t - vu.quand >= (o.rythme != null ? o.rythme : 0.07) || t < vu.quand)) { verser(c, lave); recuit = true; vu.v = clef; vu.quand = t; cuire(P.pente, K.N, { uH: K.H, uGrille: [c.l, c.h, c.cote] }); bornes(c); }
        const commun = { uH: K.H, uBruit: tb.bruit, uDom: D, uGrille: [c.l, c.h, c.cote], uExag: exag, uMer: c.mer, uKN: K.N, uKL: K.L, uKV: K.V, uKS: K.S, uKO: K.O, uCN: tb.cn, uTemps: t, uCour: t * (o.courant != null ? o.courant : 1) };
        const cielCle = JSON.stringify([o.heure, o.couv, o.voile, o.graine]);
        if (vu.heure !== cielCle) { vu.heure = cielCle; ciel.demander({ heure: o.heure, couv: o.couv, voile: o.voile, graine: o.graine }); }
        if (ciel.enCours()) ciel.avancer(o.tuiles || 1);
        const cleOmbre = Math.round(A.astre[0] * 200) + ',' + Math.round(A.astre[1] * 200) + ',' + exag;
        if ((recuit && (vu.tOmbre == null || t - vu.tOmbre > 0.6 || t < vu.tOmbre || o.rythme === 0)) || vu.cleOmbre !== cleOmbre || vu.ombreV !== clef && t - vu.tOmbre > 0.6) {
          const F0 = K.F; if (vu.cleOmbre !== cleOmbre || vu.champO !== c) K.F = null; vu.champO = c; vu.tOmbre = t; vu.cleOmbre = cleOmbre; vu.ombreV = clef; cuire(P.ombre, K.O, { uKN: K.N, uDom: D, uL: A.astre, uExag: exag, uMer: c.mer, uPas: c.cote }); K.F = F0;
          C.passe(P.saut, K.J, { uQuoi: 0, uKN: K.N, uMer: c.mer, uDom: D, uS: K.C }); for (let p = 128; p >= 1; p >>= 1) C.passe(P.saut, K.J, { uQuoi: 1, uS: K.J.lire, uPas: p, uKN: K.N }); C.passe(P.saut, K.C, { uQuoi: 2, uS: K.J.lire, uKN: K.N, uMer: c.mer, uDom: D });
        }
        if (recuit || vu.lueur == null) { vu.lueur = 1; C.passe(P.emis, K.E, commun); const f = T2.halo(K.E, { seuil: [0, 0], poids: [1.5, 1.1, 0.42, 0.11, 0.02, 0.0] }); C.passe(P.lisse, K.G, { uT: f }); }
        top('cuisson');
        /* 2. lumières */
        const feuK = (o.feu != null ? o.feu : 1) * (0.72 * A.nuit + 0.55 * (1 - A.nuit)) / A.expo * (A.nuit > 0.5 ? 2.9 : 1.7);
        const brume = o.brume != null ? o.brume : 1, vallee = o.vallee || 0;
        const U = Object.assign(commun, {
          uPano: ciel.pano, uPanoT: ciel.T, uSol: [...A.astre, 1], uSolC: A.couleur, uNuit: A.nuit, uBrume: [2.6e-5 * brume, 260, vallee, 90], uLueur: K.G, uFeu: [feuPos[0], feuPos[1], feuPos[2], feuPos[3] * feuK * 0.11 * brume],
          uAmb: [0.86, 0.98, 1.22].map((v) => 1 + (v * (1.35 + 1.5 * (1 - N.doux(0.04, 0.42, A.soleil[1]))) - 1) * (1 - A.nuit)), uTexA: texA, uTexB: texB, uTexOK: texOK, uFeuK: feuK, uOeil: cam.oeil, uPixel: 2 * cam.tan[1] / H, uCoupe: o.coupe ? [o.coupe.normale[0], o.coupe.normale[1], o.coupe.d, 1] : [0, 0, 0, 0]
        });
        const dec = cam.decale; const dz = cam.avant.map((v, i) => v - cam.haut[i] * dec * cam.tan[1]), dx = cam.droite.map((v) => v * cam.tan[0]), dy = cam.haut.map((v) => v * cam.tan[1]);
        const vuCiel = { uOeil: cam.oeil, uDx: dx, uDy: dy, uDz: dz, uSoleil: A.soleil, uLune: A.lune, uBruitC: tb.bruit, uClair: ciel.clair, uNues: ciel.nues, uMaxN: ciel.max, uCoupeOn: o.coupe ? 1 : 0, uLuneT: lune };
        /* ce qui ne bouge pas se garde : caméra posée, même terrain, même heure → relief et arbres (couleur et profondeur) et reflet
           du relief sont repris d'une image à l'autre ; avec de la lave en marche, ils sont redessinés une image sur trois */
        const pose = [cam.oeil, cam.avant].map((v) => v.map((x) => x.toFixed(3)).join()).join() + cam.proj[5].toFixed(4) + dec.toFixed(4) + cielCle + ciel.astres.h + texOK + (vie ? vie.pret() : 0) + JSON.stringify(o.coupe || 0), memePose = garde.pose === pose && !o.sansGarde; garde.pose = pose; garde.n = memePose ? garde.n + 1 : 0;
        const vivant = garde.quoi !== clef, refaire = !memePose || (vivant && garde.n % 3 === 0) || !garde.ok;
        const sousEau = cam.oeil[1] < c.mer - 0.2; U.uSousEau = sousEau ? 1 : 0; U.uLaveOn = lave ? 1 : 0;
        /* 3. reflet plan */
        const vpm = N.mat.mul(cam.vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * c.mer, 0, 1])), garder = memePose && garde.n >= 1;
        const vider = (f, a) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.viewport(0, 0, f.w, f.h); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clearColor(0, 0, 0, a); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
        const copier = (de, vers, bits) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, de.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, vers.f); gl.blitFramebuffer(0, 0, de.w, de.h, 0, 0, vers.w, vers.h, bits, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, vers.f); };
        if (garder && !garde.scene) { garde.scene = C.cible(W, H, { format: 'rgba16f', profondeur: true }); garde.refl = C.cible(refl.w, refl.h, { format: 'rgba16f' }); }
        if (refaire || !garder) { vider(refl, 0); if (!sousEau) { choisir(c, cam, exag, true, false); tirerSol(Object.assign({}, U, { uVP: cam.vp, uMiroir: 1 })); } if (garder) copier(refl, garde.refl, gl.COLOR_BUFFER_BIT); }
        else copier(garde.refl, refl, gl.COLOR_BUFFER_BIT);
        const fog = { cam, vuCiel, A, feuK, U, champ: c, nuitK: A.nuit };
        if (vapeur && !sousEau) vapeur.dansReflet(refl, o, fog);
        top('reflet');
        /* 4. la scène */
        if (refaire || !garder) {
          vider(scene, 6e4); choisir(c, cam, exag, false, o.sousMer || sousEau); tirerSol(Object.assign({}, U, { uVP: cam.vp, uMiroir: 0 })); top('relief');
          if (vie) vie.arbres(o, fog); if (o.coupe) tranche(c, o, U, cam); top('arbres');
          if (garder) { copier(scene, garde.scene, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); garde.ok = true; garde.quoi = clef; }
        } else { copier(garde.scene, scene, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); top('relief'); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
        const fo = new Float32Array(32); (o.foyers || []).slice(0, 8).forEach((f, i) => fo.set([f.x, f.z, f.r || 60, f.q], i * 4));
        C.utiliser(P.mer, Object.assign({}, U, vuCiel, { uVP: cam.vp, uMer0: c.mer, uTaille: [W, H], uReflet: refl, uCote: K.C, uVPm: vpm, uHoule: o.houle != null ? o.houle : 1, uFoyers: fo, uTurb: o.trouble || [0, 0, 0], uFin: niv.fin }));
        gl.bindVertexArray(nappe.vao); gl.drawElements(gl.TRIANGLES, nappe.n, gl.UNSIGNED_INT, 0); top('mer');
        /* le ciel derrière tout */
        gl.depthMask(false); C.utiliser(P.ciel, Object.assign({}, U, vuCiel)); gl.depthFunc(gl.LEQUAL); C.plein(); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); top('ciel');
        if (vie) vie.oiseaux(scene, o, fog);
        /* 5. vapeur, éclats */
        if (vapeur) vapeur.dessiner(scene, o, fog);
        gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
        top('vapeur');
        /* 6. le tirage */
        T.composer(scene, image, { courbe: A.nuit > 0.5 ? 'aces' : 'agx', expo: A.expo * (o.expo || 1) * (A.nuit > 0.5 ? 1 : 1.75), halo: o.halo != null ? o.halo : 0.85, seuil: [0, 0], poids: [0.5, 0.8, 1, 1.1, 1.1, 1], vignette: o.vignette != null ? o.vignette : 0.42, grain: 1.2 / 255, t: t % 100 });
        C.passe(P_fin(), o.sortie || null, { uT: image, uTx: [1 / W, 1 / H], uGrade: [1.10 + 0.16 * (1 - A.nuit), 0.10 + 0.55 * (1 - A.nuit)] });
        top('tirage');
        r.stats = { carreaux: mailles.map((m) => m.liste.length / 4), feu: feuPos };
      },
      hauteur(x, z) { return K ? K.tH[0] !== undefined ? N.lireChamp(dernierChamp || { x0: 0, z0: 0, cote: 1, l: K.l, h: K.h }, K.tH, x, z) : 0 : 0; },
      detruire() { mort = true; C.toutLiberer(); const e = gl.getExtension('WEBGL_lose_context'); if (e && !opts.partage) e.loseContext(); }
    };
    let dernierChamp = null, pfin = null; const unPx = new Uint8Array(4), unPf = new Float32Array(4);
    function P_fin() { return pfin || (pfin = C.programme(null, G.tete + FS_FIN, 'contours')); }
    if (qual.ecouter) r.retirer = qual.ecouter(() => { if (!mort) r.niveau(qual.niveau); });
    return r;
  };
  const FS_LISSE = `in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ vec2 e = 1. / vec2(textureSize(uT, 0)); vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uT, vUv + vec2(x, y) * e * 1.3).rgb; o = vec4(c / 9., 1.); }`;
  /* contours adoucis : d'après le principe de FXAA (Lottes 2009), version courte réécrite */
  const FS_FIN = `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uTx; uniform vec2 uGrade; float l(vec3 c){ return dot(c, vec3(.299, .587, .114)); } vec3 teinte(vec3 c){ c = clamp(mix(vec3(l(c)), c, uGrade.x), 0., 1.); return mix(c, c * c * (3. - 2. * c), uGrade.y); }
void main(){ vec3 m = texture(uT, vUv).rgb; float M = l(m), a = l(texture(uT, vUv + uTx * vec2(-1., -1.)).rgb), b = l(texture(uT, vUv + uTx * vec2(1., -1.)).rgb), c = l(texture(uT, vUv + uTx * vec2(-1., 1.)).rgb), d = l(texture(uT, vUv + uTx).rgb);
  float mi = min(M, min(min(a, b), min(c, d))), mx = max(M, max(max(a, b), max(c, d))); if (mx - mi < max(.03, mx * .10)){ o = vec4(teinte(m), 1.); return; }
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03125, .0078)); g = clamp(g * k, -6., 6.) * uTx;
  vec3 A = .5 * (texture(uT, vUv - g * .1667).rgb + texture(uT, vUv + g * .1667).rgb), B = A * .5 + .25 * (texture(uT, vUv - g * .5).rgb + texture(uT, vUv + g * .5).rgb); float lb = l(B); o = vec4(teinte(lb < mi || lb > mx ? A : B), 1.); }`;
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
