/* Bords lissés en une passe (d'après FXAA, T. Lottes 2009) au lieu du lissage à plusieurs échantillons en plein écran (10 à 13 ms sur
   la tablette) : la scène est peinte dans une cible à un échantillon, puis recopiée à l'écran en adoucissant les seuls bords contrastés.
   FS sert aussi aux contextes de la brique gl ; creer(gl) sert au contexte nu de la côte. */
(function (g) {
  'use strict';
  const FS = `#version 300 es
precision mediump float;
uniform sampler2D u_img; uniform highp vec2 u_px;
out vec4 sortie;
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
void main(){
  highp vec2 uv=gl_FragCoord.xy*u_px;
  vec3 m=texture(u_img,uv).rgb;
  float lm=lum(m),
        a=lum(texture(u_img,uv+vec2(-0.5,-0.5)*u_px).rgb), b=lum(texture(u_img,uv+vec2(0.5,-0.5)*u_px).rgb),
        c=lum(texture(u_img,uv+vec2(-0.5,0.5)*u_px).rgb),  d=lum(texture(u_img,uv+vec2(0.5,0.5)*u_px).rgb);
  float mn=min(lm,min(min(a,b),min(c,d))), mx=max(lm,max(max(a,b),max(c,d)));
  if(mx-mn<max(0.02,mx*0.1)){sortie=vec4(m,1.0);return;}
  highp vec2 dir=vec2((c+d)-(a+b),(a+c)-(b+d));
  float r=max((a+b+c+d)*0.03125,0.0078);
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+r),-8.0,8.0)*u_px;
  vec3 un=0.5*(texture(u_img,uv-dir/6.0).rgb+texture(u_img,uv+dir/6.0).rgb);
  vec3 deux=un*0.5+0.25*(texture(u_img,uv-dir*0.5).rgb+texture(u_img,uv+dir*0.5).rgb);
  float l2=lum(deux);
  sortie=vec4(l2<mn||l2>mx?un:deux,1.0);
}`;
  const VS = '#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }';

  function creer(gl) {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    const vide = gl.createVertexArray();
    let W = 0, H = 0, fbo = null, tex = null, prof = null, uImg, uPx;
    function tailler(w, h) {
      if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(tex); gl.deleteRenderbuffer(prof); }
      W = w; H = h;
      tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);   // filtre linéaire : celui de texStorage sauf la réduction
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, null);
      prof = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, prof); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, prof);
    }
    return {
      // la cible où peindre la scène à la place de l'écran
      debut(w, h) { if (w !== W || h !== H) tailler(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); },
      fin() {
        gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        gl.useProgram(p); if (uPx === undefined) { uImg = gl.getUniformLocation(p, 'u_img'); uPx = gl.getUniformLocation(p, 'u_px'); }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(uImg, 0); gl.uniform2f(uPx, 1 / W, 1 / H);
        gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, null);
      }
    };
  }
  g.EAU_LISSE = { FS, creer };
})(typeof window !== 'undefined' ? window : globalThis);
