/* Fourmilière (Voyages) — WebGL 2 : compilation, textures, cibles de rendu, tampons d'instances, morceaux de GLSL
   communs (bruit de valeur, fBm, tirage de tons doux, lumière de la scène). Aucun état global : tout passe par le
   contexte gl donné.
   Dépend de : fo-outils.js. */
(function (FOU) {
  'use strict';

  function shader(gl, type, src, nom) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      const lignes = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
      console.warn('[fourmilière] nuanceur ' + (nom || '') + ' :\n' + log + '\n' + lignes.slice(0, 6000));
      gl.deleteShader(s); return null;
    }
    return s;
  }
  // programme + table des uniformes (u.nom → emplacement)
  function programme(gl, vs, fs, nom) {
    const v = shader(gl, gl.VERTEX_SHADER, vs, nom + ' (sommets)'), f = shader(gl, gl.FRAGMENT_SHADER, fs, nom + ' (pixels)');
    if (!v || !f) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[fourmilière] lien ' + nom + ' : ' + gl.getProgramInfoLog(p)); return null; }
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); const nm = inf.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, inf.name); }
    return { p, u, nom };
  }

  // lu UNE fois, avant les gros envois : chaque question posée à la carte attend qu'elle ait fini (près de 300 ms à l'ouverture)
  const anisos = new WeakMap();
  function anisoMax(gl, ext) { let v = anisos.get(gl); if (!v) { v = Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)); anisos.set(gl, v); } return v; }
  function amorcer(gl) { const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) anisoMax(gl, ext); }
  function texture(gl, w, h, o) {
    o = o || {};
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    const fi = o.filtre === 'proche' ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : fi);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fi);
    const wr = o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    if (o.source) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premult);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, o.source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    } else if (o.flottant) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, o.donnees || null);
    }
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    if (o.aniso) { const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, anisoMax(gl, ext)); }
    return t;
  }

  // cible de rendu : texture + framebuffer (flottante si possible pour la lueur)
  function cible(gl, w, h, flottant) {
    const ok = flottant && gl.getExtension('EXT_color_buffer_float');
    const t = texture(gl, w, h, { flottant: !!ok });
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (st !== gl.FRAMEBUFFER_COMPLETE && ok) { gl.deleteTexture(t); gl.deleteFramebuffer(f); return cible(gl, w, h, false); }
    return { t, f, w, h };
  }
  function libererCible(gl, c) { if (!c) return; gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f); }

  // tampon d'instances : n flottants par instance, capacité qui double au besoin (jamais réduite)
  function Instances(gl, flottantsParInstance, attributs, capacite) {
    this.gl = gl; this.k = flottantsParInstance; this.cap = capacite || 1024;
    this.data = new Float32Array(this.cap * this.k); this.n = 0;
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    let off = 0;
    for (let i = 0; i < attributs.length; i++) {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, attributs[i], gl.FLOAT, false, this.k * 4, off * 4);
      gl.vertexAttribDivisor(i, 1); off += attributs[i];
    }
    gl.bindVertexArray(null);
    this.attributs = attributs;
  }
  Instances.prototype.vider = function () { this.n = 0; };
  Instances.prototype.place = function () {
    if (this.n >= this.cap) {
      const nd = new Float32Array(this.cap * 2 * this.k); nd.set(this.data); this.data = nd; this.cap *= 2;
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    }
    return (this.n++) * this.k;
  };
  Instances.prototype.envoyer = function () {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * this.k);
  };
  Instances.prototype.tirer = function (sommets) {
    if (!this.n) return; const gl = this.gl;
    gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, sommets || 4, this.n); gl.bindVertexArray(null);
  };

  // ---------- GLSL commun ----------
  const GLSL_BRUIT = `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vbruit(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*vbruit(p); p=p*2.03+vec2(17.1,9.7); a*=0.5; } return v; }
float fbm3(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){ v+=a*vbruit(p); p=p*2.03+vec2(17.1,9.7); a*=0.5; } return v; }
`;
  const GLSL_TONS = `
vec3 tons(vec3 c){ // tirage doux (proche ACES, épaule longue) puis gamma déjà appliqué par les textures sRGB lues comme linéaires
  c = max(c, 0.0); vec3 a = c*(2.51*c+0.03), b = c*(2.43*c+0.59)+0.14; return clamp(a/b, 0.0, 1.0); }
`;
  const VS_PLEIN = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = gl_VertexID==0 ? vec2(-1.0,-1.0) : (gl_VertexID==1 ? vec2(3.0,-1.0) : vec2(-1.0,3.0));
  vUv = p*0.5+0.5; gl_Position = vec4(p,0.0,1.0); }`;

  function pleinEcran(gl) { gl.drawArrays(gl.TRIANGLES, 0, 3); }

  FOU.gl = { amorcer, shader, programme, texture, cible, libererCible, Instances, GLSL_BRUIT, GLSL_TONS, VS_PLEIN, pleinEcran };
})(window.FOU = window.FOU || {});
