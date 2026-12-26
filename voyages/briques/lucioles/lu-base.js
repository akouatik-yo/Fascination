/* Les lucioles — base : WebGL 2, textures, tampons, hasard. */
'use strict';
var LU = typeof LU !== 'undefined' ? LU : { lieux: {} };
if (typeof module !== 'undefined') module.exports = LU;
LU.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
LU.lisse = (a, b, x) => { const t = LU.borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
LU.graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
LU.image = (nom) => new Promise((ok, non) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error(nom));
  i.src = (typeof window !== 'undefined' && window.LU_DONNEES && window.LU_DONNEES['images/' + nom]) || 'images/' + nom;
});
LU.programme = (gl, vs, fs) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nom = a.name.replace('[0]', ''); u[nom] = gl.getUniformLocation(p, a.name); }
  return { p, u };
};
LU.texture = (gl, img, repete) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const w = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  return t;
};
/* Un lot d'instances : un tableau préalloué, attributs vec4 consécutifs. */
LU.lot = (gl, max, nVec4) => {
  const pas = nVec4 * 4, data = new Float32Array(max * pas), vao = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < nVec4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, pas * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
  return { data, pas, max, n: 0,
    dessiner(sommets, mode) { if (!this.n) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.n * pas); gl.drawArraysInstanced(mode === undefined ? gl.TRIANGLE_STRIP : mode, 0, sommets || 4, this.n); } };
};
