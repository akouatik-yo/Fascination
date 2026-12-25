/* Le Blob · le vrai Physarum, dessiné tel que le corps le calcule (WebGL2, sans bibliothèque).
 * v = BL.vrai(gl, {l, p}) ; v.recevoir(c) (corps, ou image reçue d'un travailleur) ; v.dessiner({camera:{x,z,largeur,penche?}, dt, opacite, mucus, dessous}) ; v.pret()
 * Passes : sol (gardé tant que la vue ne bouge pas) · voile · veines · granules · flou (1/4) · image. */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};
  const borne = (v, a, b) => v < a ? a : v > b ? b : v;

  /* Bruit de valeur à quatre canaux, répété tous les 256 : une seule petite texture pour tout le décor. */
  /* un canal à la fois : la page peut le préparer par tranches (BL.bruitVrai() rend true quand tout est là) */
  let bruitD = null, bruitH = null, bruitK = 0; BL.bruitVrai = function () {
    const n = 256, d = bruitD || (bruitD = new Float32Array(n * n * 4)), h = bruitH || (bruitH = BL.hasard(4242));
    if (bruitK < 4) { const k = bruitK++;
      const s = new Float32Array(n * n); let amp = 1, tot = 0;
      for (let per = 16; per <= 128; per *= 2) { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = h.f(); tot += amp;
        for (let y = 0; y < n; y++) { const v = y * per / n, y0 = v | 0, fy = v - y0, wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), y1 = (y0 + 1) % per; for (let x = 0; x < n; x++) { const u = x * per / n, x0 = u | 0, fx = u - x0, wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), x1 = (x0 + 1) % per; s[y * n + x] += amp * ((g[y0 * per + x0] * (1 - wx) + g[y0 * per + x1] * wx) * (1 - wy) + (g[y1 * per + x0] * (1 - wx) + g[y1 * per + x1] * wx) * wy); } }
        amp *= 0.5; }
      let mi = 9, ma = 0; for (const v of s) { if (v < mi) mi = v; if (v > ma) ma = v; } for (let i = 0; i < s.length; i++) d[i * 4 + k] = (s[i] - mi) / (ma - mi);
    } return bruitK > 3; };
  function texBruit(gl) { const n = 256; while (!BL.bruitVrai()); const d = bruitD;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t;
  }
  function inverse3(m) { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A / D, (c * h - b * i) / D, (b * f - c * e) / D, B / D, (a * i - c * g) / D, (c * d - a * f) / D, C / D, (b * g - a * h) / D, (a * e - b * d) / D]; }
  const colonnes = (m) => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);

  BL.vrai = function (gl, o) {
    const G = BL.VRAI_GLSL, l = o.l, p = o.p, flottant = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), para = gl.getExtension('KHR_parallel_shader_compile');
    if (!flottant) throw new Error('cibles flottantes absentes');
    const prog = {}, DEF = { sol: [G.PLEIN, G.SOL], voile: [G.PLEIN, G.VOILE], ruban: [G.RUBAN_V, G.RUBAN_F], grain: [G.GRAIN_V, G.GRAIN_F], flou: [G.PLEIN, G.FLOU], image: [G.PLEIN, G.IMAGE] };
    for (const k in DEF) { const P = gl.createProgram(), sh = DEF[k].map((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); return s; }); gl.linkProgram(P); prog[k] = { P, sh, u: null }; }
    let faits = false;
    function pret() {
      if (faits) return true; if (para) for (const k in prog) if (!gl.getProgramParameter(prog[k].P, para.COMPLETION_STATUS_KHR)) return false;
      for (const k in prog) { const q = prog[k]; if (q.u) continue; if (!gl.getProgramParameter(q.P, gl.LINK_STATUS)) throw new Error(k + ' : ' + q.sh.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(q.P)); q.u = {}; const n = gl.getProgramParameter(q.P, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.P, i).name; q.u[a.replace('[0]', '')] = gl.getUniformLocation(q.P, a); } if (!para) break; /* sans compilation parallèle : un programme par image */ }
      return (faits = Object.values(prog).every((q) => q.u));
    }
    const bruit = texBruit(gl), vide = gl.createVertexArray();
    const tex = (filtre) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filtre], [gl.TEXTURE_MAG_FILTER, filtre], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
    const ch1 = tex(gl.LINEAR), ch2 = tex(gl.LINEAR); let gx = 0, gz = 0, tam1, tam2;
    let L = 0, H = 0, matVide = false; const cib = {};
    function cible(nom, w, h, filtre) { const c = cib[nom] || (cib[nom] = { t: tex(filtre), f: gl.createFramebuffer() }); c.w = w; c.h = h; gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0); }
    function tailler(w, h) { if (w === L && h === H) return; L = w; H = h; cible('sol', w, h, gl.NEAREST); cible('mat', w, h, gl.LINEAR); const a = Math.max(1, w >> 2), b = Math.max(1, h >> 2), a2 = Math.max(1, w >> 4), b2 = Math.max(1, h >> 4); cible('d1', a, b, gl.LINEAR); cible('d2', a, b, gl.LINEAR); cible('e1', a2, b2, gl.LINEAR); cible('e2', a2, b2, gl.LINEAR); cleSol = ''; matVide = false; }

    /* une image peinte (carte, émail) couvre le bois : {image: canvas, hauteurs?: canvas (rouge), relief: mm} ; front : rayon du bois découvert autour de centre */
    let pl = null; const uni = (px) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px)); return t; }, blanc = uni([255, 255, 255, 255]);
    const deposer = (img, fmt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const planche = (q) => { if (pl) { gl.deleteTexture(pl.t); if (pl.h) gl.deleteTexture(pl.h); } pl = q ? { t: deposer(q.image, gl.SRGB8_ALPHA8), h: q.hauteurs ? deposer(q.hauteurs, gl.RGBA8) : null, relief: q.hauteurs ? q.relief || 1 : 0 } : null; version++; };
    // rubans et granules
    const bufR = gl.createBuffer(), vaoR = gl.createVertexArray(); gl.bindVertexArray(vaoR); gl.bindBuffer(gl.ARRAY_BUFFER, bufR); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    const NG = o.granules || 7000, bufG = gl.createBuffer(), vaoG = gl.createVertexArray(), dG = new Float32Array(NG * 4); gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, bufG); gl.bufferData(gl.ARRAY_BUFFER, dG.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    let T = null, nbT = 0, liens = null, ligneDe = null, debN = null, voisN = null, taille = 0, cleSol = '', version = 0, flo = [], fam1 = '', nbPts = 0;
    const gE = new Int32Array(NG).fill(-1), gU = new Float32Array(NG), gV = new Float32Array(NG), gT = new Float32Array(NG), gS = new Float32Array(NG), h = BL.hasard(99);
    for (let i = 0; i < NG; i++) { gT[i] = Math.pow(h.f(), 2.2); gS[i] = 0.5 + 0.5 * h.f(); }

    /* c : le corps lui-même, ou {nx,nz,voile,trace,sel,lumiere,interdit,flocons,tubes:{nb,donnees,liens}, points, aretes} venu d'un travailleur */
    function recevoir(c) {
      const N = c.nx * c.nz; if (c.nx !== gx || c.nz !== gz) { gx = c.nx; gz = c.nz; tam1 = new Float32Array(N * 4); tam2 = new Uint8Array(N * 4); }
      for (let i = 0, k = 0; i < N; i++, k += 4) { tam1[k] = c.voile[i]; tam1[k + 1] = c.trace[i]; tam1[k + 3] = c.lumiere[i]; }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.bindTexture(gl.TEXTURE_2D, ch1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, gx, gz, 0, gl.RGBA, gl.FLOAT, tam1);
      let s = 0; for (let i = 0; i < N; i += 7) s += c.sel[i] * (i % 97 + 1) + c.interdit[i] * (i % 89 + 1); const cle = s.toFixed(3) + (v.sansMurs ? 'n' : '');
      if (cle !== fam1) { fam1 = cle; for (let i = 0, k = 0; i < N; i++, k += 4) { tam2[k] = v.sansMurs ? 0 : c.interdit[i] * 255; tam2[k + 1] = c.sel[i] * 255; } gl.bindTexture(gl.TEXTURE_2D, ch2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gx, gz, 0, gl.RGBA, gl.UNSIGNED_BYTE, tam2); version++; }
      flo = c.flocons.slice(0, 24).map((f) => ({ x: f.x, z: f.z, r: f.r, reste: f.reste, num: f.num || 1 }));
      const t = typeof c.tubes === 'function' ? c.tubes() : c.tubes; T = t.donnees; liens = t.liens; nbT = t.nb; const npt = c.maille ? c.maille.n : c.points, nar = c.maille ? c.maille.ne : c.aretes;
      if (!ligneDe || ligneDe.length !== nar) { ligneDe = new Int32Array(nar); debN = new Int32Array(npt + 2); voisN = new Int32Array(nar * 2); } nbPts = npt;
      ligneDe.fill(-1); debN.fill(0); for (let i = 0; i < nbT; i++) { ligneDe[liens[i * 3 + 2]] = i; debN[liens[i * 3] + 2]++; debN[liens[i * 3 + 1] + 2]++; } for (let i = 2; i < npt + 2; i++) debN[i] += debN[i - 1]; for (let i = 0; i < nbT; i++) { voisN[debN[liens[i * 3] + 1]++] = i; voisN[debN[liens[i * 3 + 1] + 1]++] = i; }
      gl.bindBuffer(gl.ARRAY_BUFFER, bufR); if (T.byteLength > taille) { taille = Math.ceil(T.byteLength * 1.5); gl.bufferData(gl.ARRAY_BUFFER, taille, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, T);
    }

    /* Vitesse au centre d'un tube (cm/s à l'écran) : même débit que le dessin, bornée pour rester suivable à l'œil. */
    const vit = (i) => { const r = (Math.abs(T[i * 12 + 8]) + Math.abs(T[i * 12 + 9])) * 0.5, x = T[i * 12 + 10] * 0.0011 / (r * r + 1e-4); return 0.62 * x / (0.35 + Math.abs(x)); };
    let cumul = new Float32Array(4096);
    function granules(dt, vue, ech) {
      if (!T || !nbT) return 0; if (cumul.length < nbT) cumul = new Float32Array(nbT + 1000); let tot = 0;
      for (let i = 0; i < nbT; i++) { const o = i * 12, r = (Math.abs(T[o + 8]) + Math.abs(T[o + 9])) * 0.5, x = (T[o] + T[o + 2]) * 0.5, z = (T[o + 1] + T[o + 3]) * 0.5; if (r > 0.03 && x > vue[0] - 0.4 && x < vue[2] + 0.4 && z > vue[1] - 0.4 && z < vue[3] + 0.4) tot += r * r; cumul[i] = tot; }
      if (!tot) return 0; const n = Math.min(NG, Math.ceil(tot * 26000)); let nb = 0; dt = Math.min(dt, 0.1);
      for (let g = 0; g < n; g++) {
        let i = gE[g] >= 0 ? ligneDe[gE[g]] : -1; const neuf = () => { const v = h.f() * tot; let a = 0, b = nbT - 1; while (a < b) { const m = (a + b) >> 1; if (cumul[m] < v) a = m + 1; else b = m; } i = a; gE[g] = liens[i * 3 + 2]; gU[g] = h.f(); gV[g] = (h.f() * 2 - 1) * 0.86; };
        if (i < 0 || h.f() < dt * 0.05) neuf(); else { const o = i * 12, x = T[o], z = T[o + 1]; if (x < vue[0] - 1.2 || x > vue[2] + 1.2 || z < vue[1] - 1.2 || z > vue[3] + 1.2 || Math.abs(T[o + 8]) < 0.02) neuf(); }
        let o = i * 12; const lon = Math.hypot(T[o + 2] - T[o], T[o + 3] - T[o + 1]) + 1e-4, prof = 1 - gV[g] * gV[g] * 1.18; gU[g] += vit(i) * (prof > 0.05 ? prof : 0.05) * (0.75 + 0.35 * gS[g]) * dt / lon;
        if (gU[g] > 1 || gU[g] < 0) {                     // carrefour : la suite est tirée selon le débit de chaque branche
          const sortB = gU[g] > 1, pt = liens[i * 3 + (sortB ? 1 : 0)], reste = (sortB ? gU[g] - 1 : -gU[g]) * lon; let s = 0, but = -1; const v0 = debN[pt], v1 = debN[pt + 1];
          for (let k = v0; k < v1; k++) { const j = voisN[k]; if (j === i) continue; const f = T[j * 12 + 10] * (liens[j * 3] === pt ? 1 : -1); if (f > 0 && Math.abs(T[j * 12 + 8]) + Math.abs(T[j * 12 + 9]) > 0.03) { s += f; if (h.f() * s < f) but = j; } }
          if (but < 0) { gU[g] = sortB ? 0.98 : 0.02; if (h.f() < dt * 2) neuf(); } else { const sens = liens[but * 3] === pt; if ((sortB ? 1 : 0) === (sens ? 0 : 1)) gV[g] = -gV[g]; const lb = Math.hypot(T[but * 12 + 2] - T[but * 12], T[but * 12 + 3] - T[but * 12 + 1]) + 1e-4; gU[g] = sens ? Math.min(0.98, reste / lb) : Math.max(0.02, 1 - reste / lb); i = but; gE[g] = liens[i * 3 + 2]; }
          o = i * 12;
        }
        const u = gU[g], lc = Math.hypot(T[o + 2] - T[o], T[o + 3] - T[o + 1]), t4 = T[o + 4] * lc, t5 = T[o + 5] * lc, t6 = T[o + 6] * lc, t7 = T[o + 7] * lc, u2 = u * u, u3 = u2 * u, a1 = 2 * u3 - 3 * u2 + 1, a2 = u3 - 2 * u2 + u, a3 = 1 - a1, a4 = u3 - u2, b1 = 6 * u2 - 6 * u, b2 = 3 * u2 - 4 * u + 1, b4 = 3 * u2 - 2 * u;
        const x = a1 * T[o] + a2 * t4 + a3 * T[o + 2] + a4 * t6, z = a1 * T[o + 1] + a2 * t5 + a3 * T[o + 3] + a4 * t7, tx = b1 * (T[o] - T[o + 2]) + b2 * t4 + b4 * t6, tz = b1 * (T[o + 1] - T[o + 3]) + b2 * t5 + b4 * t7, tl = Math.hypot(tx, tz) + 1e-6, r = (Math.abs(T[o + 8]) * (1 - u) + Math.abs(T[o + 9]) * u) * 0.92;
        dG[nb * 4] = x - tz / tl * gV[g] * r; dG[nb * 4 + 1] = z + tx / tl * gV[g] * r; dG[nb * 4 + 2] = (0.0045 + 0.013 * gT[g]) * Math.min(1, r / 0.06); dG[nb * 4 + 3] = gS[g] * (0.55 + 0.45 * (1 - gV[g] * gV[g])); nb++;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, bufG); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dG, 0, nb * 4); return nb;
    }

    /* Vue : largeur du plateau visible en cm ; penche en radians (0 = à la verticale). */
    function matrices(cam, W, Ht) {
      const ech = W / cam.largeur, a = cam.penche || 0; if (cam.pe) return { pe: cam.pe, ep: inverse3(cam.pe), ech };
      const d = (cam.recul || 1.9) * cam.largeur, s = Math.sin(a), c = Math.cos(a), f = ech * d;
      // e = ( W/2 + f X / (d - Z s), H/2 + f Z c / (d - Z s) ), X = x - cx, Z = z - cz
      const pe = [f, -W / 2 * s, -f * cam.x + W / 2 * (d + cam.z * s), 0, f * c - Ht / 2 * s, -f * c * cam.z + Ht / 2 * (d + cam.z * s), 0, -s, d + cam.z * s];
      return { pe, ep: inverse3(pe), ech };
    }
    const v = { compte: { passes: 0, tubes: 0, granules: 0, sol: 0 } };
    v.versPlateau = (cam, W, Ht, ex, ey) => { const m = matrices(cam, W, Ht).ep, q = m[6] * ex + m[7] * ey + m[8]; return [(m[0] * ex + m[1] * ey + m[2]) / q, (m[3] * ex + m[4] * ey + m[5]) / q]; };
    v.dessiner = function (d) {
      if (!pret() || !T) return false; const W = d.w || gl.drawingBufferWidth, Ht = d.h || gl.drawingBufferHeight; tailler(W, Ht);
      const M = matrices(d.camera, W, Ht), ep = colonnes(M.ep), pe = colonnes(M.pe), ech = M.ech; let P;
      const lier = (u, t, n) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); if (P.u[n]) gl.uniform1i(P.u[n], u); };
      const va = (k) => { P = prog[k]; gl.useProgram(P.P); const u = P.u; if (u.uEP) gl.uniformMatrix3fv(u.uEP, false, ep); if (u.uPE) gl.uniformMatrix3fv(u.uPE, false, pe); if (u.uTaille) gl.uniform2f(u.uTaille, W, Ht); if (u.uMonde) gl.uniform2f(u.uMonde, l, p); if (u.uPx) gl.uniform1f(u.uPx, 1 / ech); if (u.uEch) gl.uniform1f(u.uEch, ech); if (u.uBruit) lier(0, bruit, 'uBruit'); };
      const vers = (c) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); };
      const plein = () => { gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); v.compte.passes++; };
      v.compte.passes = 0; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
      const cle = [W, Ht, ...M.pe.map((x) => x.toFixed(4)), version, flo.map((f) => f.x.toFixed(2) + f.z.toFixed(2) + f.r + Math.round(f.reste * 24)).join(), pl ? (d.front || 0).toFixed(2) : ''].join(); v.change = cle !== cleSol;
      if (cle !== cleSol) { cleSol = cle; va('sol'); vers(cib.sol); lier(1, ch2, 'uChamp2'); const a = new Float32Array(96), b = new Float32Array(96); flo.forEach((f, i) => { a.set([f.x, f.z, f.r, 0], i * 4); b.set([f.num * 2.39, (f.num * 0.377) % 1, f.reste, 0], i * 4); }); gl.uniform4fv(P.u.uFl, a); gl.uniform4fv(P.u.uFl2, b); gl.uniform1i(P.u.uNbFl, flo.length); lier(2, pl ? pl.t : blanc, 'uPlanche'); lier(3, pl && pl.h ? pl.h : blanc, 'uPlancheH'); const ct = d.centre || [0, 0]; gl.uniform4f(P.u.uPl, pl ? 1 : 0, d.front || 0, ct[0], ct[1]); gl.uniform1f(P.u.uPlRelief, pl ? pl.relief : 0); plein(); v.compte.sol++; }
      /* rien que le sol (la gélatine est devant) : ni voile, ni veines, ni flou */
      const rien = d.opacite === 0; if (rien) { if (!matVide) { gl.clearColor(0, 0, 0, 0); for (const k of ['mat', 'd1', 'e1']) { vers(cib[k]); gl.clear(gl.COLOR_BUFFER_BIT); } matVide = true; } } else { matVide = false;
      va('voile'); vers(cib.mat); lier(1, ch1, 'uChamp'); gl.uniform2f(P.u.uGrille, gx, gz); plein();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX); va('ruban'); gl.bindVertexArray(vaoR); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 18, nbT);
      const c1 = v.versPlateau(d.camera, W, Ht, 0, 0), c2 = v.versPlateau(d.camera, W, Ht, W, 0), c3 = v.versPlateau(d.camera, W, Ht, W, Ht), c4 = v.versPlateau(d.camera, W, Ht, 0, Ht), vue = [Math.min(c1[0], c2[0], c3[0], c4[0]), Math.min(c1[1], c2[1], c3[1], c4[1]), Math.max(c1[0], c2[0], c3[0], c4[0]), Math.max(c1[1], c2[1], c3[1], c4[1])];
      const t0 = performance.now(), ng = granules(d.dt == null ? 1 / 60 : d.dt, vue, ech); v.compte.msGranules = performance.now() - t0; if (ng) { va('grain'); gl.bindVertexArray(vaoG); gl.drawArrays(gl.POINTS, 0, ng); } gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); v.compte.tubes = nbT; v.compte.granules = ng;
      const flou = (src, but, mode) => { va('flou'); vers(but); lier(1, src.t, 'uT'); gl.uniform2f(P.u.uPas, 1 / but.w, 1 / but.h); gl.uniform1i(P.u.uMode, mode); plein(); };
      flou(cib.mat, cib.d1, 0); flou(cib.d1, cib.d2, 1); flou(cib.d2, cib.d1, 2); flou(cib.d1, cib.e1, 1); flou(cib.e1, cib.e2, 1); flou(cib.e2, cib.e1, 2); }
      va('image'); gl.bindFramebuffer(gl.FRAMEBUFFER, d.cible || null); gl.viewport(0, 0, W, Ht); lier(1, cib.sol.t, 'uSol'); lier(2, cib.mat.t, 'uMat'); lier(3, cib.d1.t, 'uDoux'); lier(4, cib.e1.t, 'uDoux2'); lier(5, ch1, 'uChamp'); lier(6, ch2, 'uChamp2');
      gl.uniform1f(P.u.uOpacite, d.opacite == null ? 1 : d.opacite); gl.uniform1f(P.u.uDeDessous, d.dessous || 0); gl.uniform1f(P.u.uLin, d.lineaire ? 1 : 0); gl.uniform1f(P.u.uMucus, d.mucus == null ? 1 : d.mucus); if (P.u.uTemps) gl.uniform1f(P.u.uTemps, d.temps || 0); plein(); gl.bindVertexArray(null); return true;
    };
    v.planche = planche; v.recevoir = recevoir; v.pret = pret; v.matrices = matrices; v.sol = () => cib.sol && cib.sol.t;
    v.detruire = () => { for (const k in cib) { gl.deleteTexture(cib[k].t); gl.deleteFramebuffer(cib[k].f); } for (const k in prog) gl.deleteProgram(prog[k].P); gl.deleteTexture(bruit); planche(null); gl.deleteTexture(blanc); gl.deleteTexture(ch1); gl.deleteTexture(ch2); gl.deleteBuffer(bufR); gl.deleteBuffer(bufG); };
    return v;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
