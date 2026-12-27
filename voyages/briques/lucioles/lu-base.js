/* Les lucioles — base : WebGL 2, textures, tampons, hasard. */
'use strict';
var LU = typeof LU !== 'undefined' ? LU : { lieux: {} };
if (typeof module !== 'undefined') module.exports = LU;
LU.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
LU.lisse = (a, b, x) => { const t = LU.borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
LU.graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/* l'image est décodée hors du fil (createImageBitmap) ; si le navigateur refuse, une image ordinaire */
LU.image = (nom) => {
  const src = (typeof window !== 'undefined' && window.LU_DONNEES && window.LU_DONNEES['images/' + nom]) || 'images/' + nom;
  const ordinaire = () => new Promise((ok, non) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => non(new Error(nom)); i.src = src; });
  if (!window.createImageBitmap || !window.fetch || (location.protocol === 'file:' && !src.startsWith('data:'))) return ordinaire();
  return fetch(src).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).catch(ordinaire);
};
/* laisser passer une image à l'écran entre deux travaux */
LU.souffle = () => new Promise((ok) => { let fait = false; const g = () => { if (!fait) { fait = true; ok(); } }; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(g, 0)); setTimeout(g, 24); });
/* un générateur mené par tranches de quelques millisecondes ; sa valeur de retour est rendue */
LU.tranches = async (g, ms) => { for (;;) { const t = performance.now(); let r; do { r = g.next(); } while (!r.done && performance.now() - t < (ms || 8)); if (r.done) return r.value; await LU.souffle(); } };
LU.dUnTrait = (g) => { let r; do { r = g.next(); } while (!r.done); return r.value; };
/* un programme est lancé tout de suite et lu au premier usage : la carte les compile tous en même temps */
LU.lances = [];
LU.programme = (gl, vs, fs) => {
  const p = gl.createProgram(), os = [];
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); gl.attachShader(p, o); os.push(o); }
  gl.linkProgram(p); LU.lances.push(p);
  let u = null;
  return { p, get u() {
    if (u) return u;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(os.map((o) => gl.getShaderInfoLog(o)).join(' ') + gl.getProgramInfoLog(p));
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); u = {};
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nom = a.name.replace('[0]', ''); u[nom] = gl.getUniformLocation(p, a.name); }
    return u;
  } };
};
/* attendre, sans bloquer, que tout ce qui est lancé soit compilé : l'extension le dit, sinon une clôture posée derrière */
LU.compiles = async (gl) => {
  const x = gl.getExtension('KHR_parallel_shader_compile'), l = LU.lances.splice(0), t = performance.now(), c = x ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (c) gl.flush();
  const fini = () => (x ? l.every((p) => gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) : gl.getSyncParameter(c, gl.SYNC_STATUS) === gl.SIGNALED);
  while (!fini() && performance.now() - t < 15000) await LU.souffle();
  if (c) gl.deleteSync(c);
};
LU.texture = (gl, img, repete) => {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const w = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  return t;
};
/* Une matière calculée une seule fois : un nuanceur plein cadre écrit une texture (RGBA 8 bits, avec ses réductions). */
LU.cuire = (gl, prog, w, h, regler, dessiner) => {
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.RGBA8, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE0); gl.useProgram(prog.p); regler(prog.u); gl.drawArrays(gl.TRIANGLES, 0, 3); if (dessiner) dessiner();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); return t;
};
/* Un lot d'instances : un tableau préalloué, attributs vec4 consécutifs. */
LU.lot = (gl, max, nVec4) => {
  const pas = nVec4 * 4, data = new Float32Array(max * pas), vao = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < nVec4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, pas * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
  /* fige : le contenu ne part vers la carte que s'il a changé (sale) */
  return { data, pas, max, n: 0, fige: false, sale: true,
    dessiner(sommets, mode) { if (!this.n) return; gl.bindVertexArray(vao); if (!this.fige || this.sale) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.n * pas); this.sale = false; } gl.drawArraysInstanced(mode === undefined ? gl.TRIANGLE_STRIP : mode, 0, sommets || 4, this.n); } };
};
