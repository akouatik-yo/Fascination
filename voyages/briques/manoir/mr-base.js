/* Le manoir · socle : contexte WebGL 2, programmes compilés sans figer, cibles, matrices, images, lecture du décor (.glb), hasard.
   Repère de l'appareil (contrat § 2) : X est, Y haut, Z sud ; mètres. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {};
  const borne = MR.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  MR.melange = (a, b, t) => a + (b - a) * t;
  MR.lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  MR.RAD = Math.PI / 180;
  MR.hasard = (graine) => { let s = graine >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* bruit doux à une dimension (tremblement des flammes) */
  const h1 = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  MR.bruit1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i) * (1 - u) + h1(i + 1) * u) * 2 - 1; };

  /* ---- vecteurs et matrices (colonnes) ---- */
  const V3 = MR.V3 = {
    plus: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    long: (a) => Math.hypot(a[0], a[1], a[2]), unite: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  MR.mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  MR.perspective = (tx, ty, n, f) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  /* direction : azimut depuis le nord vers l'est, hauteur (radians) */
  MR.direction = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  /* base d'un regard : d (droite), h (haut), f (devant) */
  MR.base = (az, el) => { const f = MR.direction(az, el), d = [Math.cos(az), 0, Math.sin(az)]; return { d, h: V3.croix(d, f), f }; };
  MR.vue = (B, o) => new Float32Array([B.d[0], B.h[0], -B.f[0], 0, B.d[1], B.h[1], -B.f[1], 0, B.d[2], B.h[2], -B.f[2], 0, -V3.dot(B.d, o), -V3.dot(B.h, o), V3.dot(B.f, o), 1]);

  /* ---- WebGL ---- */
  MR.sait = {};
  MR.ouvrirGL = (canevas) => {
    const gl = canevas.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!racine.MR_GARDER });
    if (!gl) return null;
    MR.gl = gl; MR.programmes = [];
    const f = gl.getExtension('EXT_color_buffer_float'), d = gl.getExtension('EXT_color_buffer_half_float');
    MR.sait = { flottant: !!f, demi: !!(f || d), parallele: gl.getExtension('KHR_parallel_shader_compile'), chrono: gl.getExtension('EXT_disjoint_timer_query_webgl2') };
    MR.sait.hdr = MR.sait.demi ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    MR.sait.mince = f ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT] : MR.sait.hdr;
    const ec = MR.sait.demi ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) : []; MR.sait.ech = ec && ec.length ? Math.min(4, ec[0]) : 0;
    MR.vide = gl.createVertexArray();
    return gl;
  };
  const ENTETE = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp samplerCube;\n';
  MR.VS_PLEIN = 'out vec2 vUv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  MR.programme = (nom, vs, fs) => {
    const gl = MR.gl, P = { nom, p: gl.createProgram(), lieux: Object.create(null), pret: false };
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, ENTETE + src); gl.compileShader(s); gl.attachShader(P.p, s); return s; };
    P.vs = mk(gl.VERTEX_SHADER, vs || MR.VS_PLEIN); P.fs = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(P.p);
    P.fini = () => P.pret || !MR.sait.parallele || gl.getProgramParameter(P.p, MR.sait.parallele.COMPLETION_STATUS_KHR);
    P.verifier = () => { if (P.pret) return P; if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error('Nuanceur « ' + nom + ' » : ' + (gl.getShaderInfoLog(P.vs) || '') + (gl.getShaderInfoLog(P.fs) || '') + (gl.getProgramInfoLog(P.p) || '')); gl.deleteShader(P.vs); gl.deleteShader(P.fs); P.pret = true; return P; };
    P.u = (n) => (n in P.lieux ? P.lieux[n] : (P.lieux[n] = gl.getUniformLocation(P.p, n)));
    P.utiliser = () => { P.verifier(); gl.useProgram(P.p); return P; };
    P.f = (n, ...v) => { const l = P.u(n); if (l !== null) gl['uniform' + v.length + 'f'](l, ...v); return P; };
    P.v = (n, v) => { const l = P.u(n); if (l !== null) gl['uniform' + v.length + 'fv'](l, v); return P; };
    P.i = (n, v) => { const l = P.u(n); if (l !== null) gl.uniform1i(l, v); return P; };
    P.m4 = (n, m) => { const l = P.u(n); if (l !== null) gl.uniformMatrix4fv(l, false, m); return P; };
    P.m3 = (n, m) => { const l = P.u(n); if (l !== null) gl.uniformMatrix3fv(l, false, m); return P; };
    P.tex = (n, unite, t, cible) => { const l = P.u(n); if (l === null) return P; gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(cible || gl.TEXTURE_2D, t); gl.uniform1i(l, unite); return P; };
    MR.programmes.push(P); return P;
  };
  MR.programmesPrets = (dire) => new Promise((ok, non) => { const t0 = Date.now(), L = MR.programmes; const voir = () => { const n = L.filter((P) => P.fini()).length; if (dire) dire(n / L.length); if (n < L.length && Date.now() - t0 < 20000) return setTimeout(voir, 16); try { L.forEach((P) => P.verifier()); ok(); } catch (e) { non(e); } }; voir(); });
  MR.plein = () => { const gl = MR.gl; gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  MR.texture = (l, h, f, filtre, donnees) => {
    const gl = MR.gl, t = gl.createTexture(), fl = filtre || gl.LINEAR; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], l, h, 0, f[1], f[2], donnees || null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, fl); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t;
  };
  /* plusieurs textures (déjà faites) réunies en une cible ; pr = tampon de profondeur et de marque, partageable */
  MR.reunir = (l, h, ts, pr) => { const gl = MR.gl, fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (pr) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, pr); const bon = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { fb, l, h, ts, bon, t: ts[0], viser: () => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, l, h); }, jeter: () => { ts.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(fb); } }; };
  /* cible de rendu ; o = { filtre, prof: tampon de profondeur, ech: échantillons (alors tampon, pas texture) } */
  MR.cible = (l, h, f, o = {}) => {
    const gl = MR.gl, fb = gl.createFramebuffer(), C = { fb, l, h }; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (o.ech) { C.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, C.rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.ech, f[0], l, h); } else C.t = MR.texture(l, h, f, o.filtre);
    if (o.prof) { C.pr = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, C.pr); if (o.ech) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.ech, gl.DEPTH_COMPONENT24, l, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, l, h); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (C.rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, C.rb); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, C.t, 0);
    if (C.pr) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, C.pr);
    C.bon = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    C.viser = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, l, h); }; C.jeter = () => { if (C.t) gl.deleteTexture(C.t); if (C.rb) gl.deleteRenderbuffer(C.rb); if (C.pr) gl.deleteRenderbuffer(C.pr); gl.deleteFramebuffer(fb); };
    return C;
  };
  /* maillage : attributs { nom: [lieu, taille, donnees] }, indices facultatifs */
  MR.maillage = (attributs, indices) => {
    const gl = MR.gl, v = gl.createVertexArray(), M = { v, tampons: {} }; gl.bindVertexArray(v);
    for (const [n, [lieu, taille, d, div]] of Object.entries(attributs)) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(lieu); gl.vertexAttribPointer(lieu, taille, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(lieu, div); M.tampons[n] = b; M.n = d.length / taille; }
    if (indices) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); M.tampons.i = b; M.ni = indices.length; M.type = indices instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT; }
    gl.bindVertexArray(null);
    M.dessiner = (debut, nb) => { gl.bindVertexArray(v); if (M.ni) gl.drawElements(gl.TRIANGLES, nb === undefined ? M.ni : nb, M.type, (debut || 0) * (M.type === gl.UNSIGNED_SHORT ? 2 : 4)); else gl.drawArrays(gl.TRIANGLES, 0, M.n); };
    M.jeter = () => { gl.deleteVertexArray(v); Object.values(M.tampons).forEach((b) => gl.deleteBuffer(b)); };
    return M;
  };

  /* ---- fichiers : la page construite porte tout en clair (MR_DONNEES), index.html les lit par leur chemin ---- */
  MR.src = (chemin) => (racine.MR_DONNEES && racine.MR_DONNEES[chemin]) || chemin;
  MR.existe = (chemin) => !racine.MR_DONNEES || chemin in racine.MR_DONNEES;
  /* en file:// (l'application Android), fetch refuse et une image lue directement ne peut pas aller au GPU : on passe par XMLHttpRequest */
  const local = (u) => !u.startsWith('data:') && new URL(u, document.baseURI).protocol === 'file:';
  const charger = (u, type, chemin) => new Promise((ok, non) => { const x = new XMLHttpRequest(), rate = () => non(new Error('fichier absent : ' + chemin)); x.open('GET', u); x.responseType = type; x.onload = () => (x.response && (x.status === 0 || x.status === 200) ? ok(x.response) : rate()); x.onerror = rate; x.send(); });
  const lire = async (chemin) => { const u = MR.src(chemin); if (local(u)) return charger(u, 'arraybuffer', chemin); if (u.startsWith('data:')) { const b = atob(u.slice(u.indexOf(',') + 1)), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o.buffer; } const r = await fetch(u); if (!r.ok) throw new Error('fichier absent : ' + chemin); return r.arrayBuffer(); };
  MR.octets = lire;
  MR.json = async (chemin) => JSON.parse(new TextDecoder().decode(await lire(chemin)));
  MR.image = async (chemin) => { const u = MR.src(chemin), blob = local(u) ? URL.createObjectURL(await charger(u, 'blob', chemin)) : null, i = new Image(); i.decoding = 'async'; i.src = blob || u; try { await i.decode(); } finally { if (blob) URL.revokeObjectURL(blob); } return i; };
  /* une image décodée hors du fil principal, prête pour la carte graphique (à défaut : l'image ordinaire) */
  const SANS = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  MR.bitmap = async (chemin) => {
    if (!racine.createImageBitmap) return MR.image(chemin);
    const u = MR.src(chemin), b = local(u) || u.startsWith('data:') ? await charger(u, 'blob', chemin) : await fetch(u).then((r) => { if (!r.ok) throw new Error('fichier absent : ' + chemin); return r.blob(); });
    return createImageBitmap(b, SANS);
  };
  /* les créneaux : ce qui se prépare en cachette n'avance que d'un petit morceau par image affichée, ni pendant la première seconde
     d'une arrivée (MR.laisser), ni pendant un geste. Quand le visiteur attend (MR.urgence > 0), on ne patiente plus. */
  MR.urgence = 0;
  let pasAvant = 0, doigts = 0, dernierGeste = 0, tourne = false;
  const file = [];
  MR.laisser = (ms = 1000) => { pasAvant = Math.max(pasAvant, performance.now() + ms); };
  if (racine.addEventListener) {
    racine.addEventListener('pointerdown', () => { doigts++; dernierGeste = performance.now(); }, true);
    const leve = () => { doigts = Math.max(0, doigts - 1); dernierGeste = performance.now(); };
    racine.addEventListener('pointerup', leve, true); racine.addEventListener('pointercancel', leve, true);
    racine.addEventListener('wheel', () => { dernierGeste = performance.now(); }, { capture: true, passive: true });
  }
  const servir = () => {
    const t = performance.now(), geste = (doigts > 0 && t - dernierGeste < 8000) || t - dernierGeste < 250;
    if (file.length && (MR.urgence > 0 || (t >= pasAvant && !geste))) file.shift()();
    if (file.length) requestAnimationFrame(servir); else tourne = false;
  };
  MR.creneau = () => (MR.urgence > 0 ? new Promise((ok) => setTimeout(ok, 0)) : new Promise((ok) => { file.push(ok); if (!tourne) { tourne = true; requestAnimationFrame(servir); } }));
  /* le visiteur demande : ce qui attendait son tour passe tout de suite */
  MR.presser = async (f) => { MR.urgence++; for (const ok of file.splice(0)) ok(); try { return await f(); } finally { MR.urgence--; } };
  /* téléversement par bandes : aucune image sautée pendant qu'on regarde la vue d'avant */
  MR.televerser = async (im, o = {}) => {
    const gl = MR.gl, l = im.naturalWidth || im.width, h = im.naturalHeight || im.height, fmt = o.deux ? gl.RG8 : o.brut ? gl.RGBA8 : gl.SRGB8_ALPHA8, lu = o.deux ? gl.RG : gl.RGBA;
    const decoupe = !!(o.doux && racine.createImageBitmap), H = decoupe ? 96 : h, niveaux = o.mips ? Math.floor(Math.log2(Math.max(l, h))) + 1 : 1;
    if (o.doux) await MR.creneau();
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, niveaux, fmt, l, h);
    for (let y = 0; y < h; y += H) {
      const hh = Math.min(H, h - y);
      /* la bande est découpée hors du fil principal, puis envoyée à son image */
      const bande = decoupe ? await createImageBitmap(im, 0, y, l, hh, SANS) : im;
      if (o.doux) await MR.creneau();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, l, hh, lu, gl.UNSIGNED_BYTE, bande);
      if (decoupe && bande.close) bande.close();
    }
    if (o.mips) { if (o.doux) await MR.creneau(); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.tour ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  /* décor .glb : positions et triangles de tous les maillages, réunis, nœuds appliqués */
  MR.glb = (tampon) => {
    const d = new DataView(tampon), lj = d.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon, 20, lj))), bin = 20 + lj + 8;
    const lireA = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], o = bin + (v.byteOffset || 0) + (a.byteOffset || 0), pas = v.byteStride || k * T.BYTES_PER_ELEMENT, n = a.count; if (pas === k * T.BYTES_PER_ELEMENT) return new T(tampon.slice(o, o + n * pas)); const s = new T(n * k); for (let j = 0; j < n; j++) s.set(new T(tampon.slice(o + j * pas, o + j * pas + k * T.BYTES_PER_ELEMENT)), j * k); return s; };
    const P = [], I = []; let np = 0, ni = 0;
    const local = (n) => { if (n.matrix) return new Float32Array(n.matrix); const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], [x, y, z, w] = q; return new Float32Array([(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]); };
    const aller = (i, M) => { const n = J.nodes[i], m = M ? MR.mul(M, local(n)) : local(n); if (n.mesh !== undefined) for (const p of J.meshes[n.mesh].primitives) { const a = lireA(p.attributes.POSITION), b = new Float32Array(a.length); for (let j = 0; j < a.length; j += 3) for (let c = 0; c < 3; c++) b[j + c] = m[c] * a[j] + m[4 + c] * a[j + 1] + m[8 + c] * a[j + 2] + m[12 + c]; const x = p.indices !== undefined ? lireA(p.indices) : Uint32Array.from({ length: a.length / 3 }, (_, k) => k); P.push(b); I.push([x, np]); np += b.length / 3; ni += x.length; } (n.children || []).forEach((c) => aller(c, m)); };
    const sc = J.scenes ? J.scenes[J.scene || 0].nodes : J.nodes.map((_, i) => i); sc.forEach((i) => aller(i));
    const pos = new Float32Array(np * 3), ind = new Uint32Array(ni); let a = 0, b = 0; P.forEach((p) => { pos.set(p, a); a += p.length; }); I.forEach(([x, k]) => { for (let j = 0; j < x.length; j++) ind[b++] = x[j] + k; });
    return { pos, ind };
  };
  /* bruit commun aux nuanceurs */
  MR.BRUIT = `float ha(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ha3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+1.),f.x),f.y);}
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = MR;
})(typeof window !== 'undefined' ? window : globalThis);
