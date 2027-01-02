/* Arbre-Monde — am-dehors.js : l'arbre vu du dehors (de loin, puis de près). Une image cuite par vue ; par-dessus, tout ce qui vit :
   les trois fenêtres habitées (les vraies scènes, en petit), les lumières qui tremblent, les fumées, le fil de sable, les lucioles.
   const D = await AM.Dehors(gl, dossier) ; D.dessiner(vue, camera, { vives, t, nuit }) ; camera = [cx, cy, demi] en fractions de l'image.
   D.cible(i) → { fb, t, w, h } : la petite toile où se dessine la scène i. */
(function () {
  'use strict';
  const AM = window.AM;
  const VS = 'out vec2 q; void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); q = p; gl_Position = vec4(p,0.,1.); }';
  const FS = `in vec2 q; out vec4 f; uniform sampler2D uImg, uImg2, uV0, uV1, uV2; uniform vec3 uCam, uF[3], uLien; uniform float uR, uRi, uMix, uCoupe, uT, uVives, uExpoB; 
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// une fenêtre habitée : p dans l'image (fractions), F = centre et demi-largeur ; rend la couleur et le masque
vec4 viv(sampler2D t, vec3 F, vec2 p){ if (F.z<=0.) return vec4(0.); vec2 e = (p-F.xy)/F.z, k = abs(e); if (k.x>1.||k.y>1.) return vec4(0.); float r = pow(pow(k.x,4.)+pow(k.y,4.),.25); return vec4(texture(t, vec2(e.x*.5+.5, .5-e.y*.5)).rgb, smoothstep(.99,.80,r)); }
void main(){ vec2 p = uCam.xy + vec2(q.x, -q.y*uRi/uR)*uCam.z; vec3 c = texture(uImg, p).rgb;
  // lumières : ce qui est chaud et clair tremble un peu, chaque foyer à son rythme
  float l = smoothstep(.45,.95,c.r)*smoothstep(.02,.25,c.r-c.b); vec2 g = floor(p*vec2(26.,16.)); float s = h21(g); c *= 1.+l*(.05*sin(uT*(2.+s*5.)+s*40.)*sin(uT*(1.1+s*3.)) - .03);
  if (uVives>.5) { vec4 a = viv(uV0,uF[0],p); c = mix(c,a.rgb,a.a); a = viv(uV1,uF[1],p); c = mix(c,a.rgb,a.a); a = viv(uV2,uF[2],p); c = mix(c,a.rgb,a.a); }
  // l'écorce devient transparente : le bois s'efface en bleu, les vies restent
  if (uCoupe>.001) { float m = 0.; for (int i=0;i<3;i++) if (uF[i].z>0.) { vec2 e = (p-uF[i].xy)/uF[i].z; m = max(m, smoothstep(1.02,.66,pow(pow(abs(e.x),4.)+pow(abs(e.y),4.),.25))); } vec3 n = vec3(.035,.075,.17)*(.5+1.5*dot(c,vec3(.3,.5,.2))); vec3 b = mix(c*1.0, n + c*l*1.3, uCoupe*.86); c = mix(b, c*(1.+.15*uCoupe), m); }
  if (uMix>.001) { vec2 d = (p-uLien.xy)/uLien.z*.5+.5; vec3 c2 = texture(uImg2, d).rgb; vec2 b = smoothstep(vec2(0.),vec2(.10),d)*smoothstep(vec2(1.),vec2(.90),d); c = mix(c, c2, uMix*b.x*b.y); }
  float v = length(q*vec2(.62,.66)); c *= 1.-.45*smoothstep(.45,1.05,v); f = vec4(c*uExpoB,1.); }`;
  const VSP = 'in vec4 aQ; in vec4 aK; uniform vec3 uCam; uniform float uR, uRi; out vec2 q; out vec4 k; void main(){ vec2 c = vec2[4](vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.))[gl_VertexID]; vec2 p = vec2((aQ.x-uCam.x)/uCam.z, -(aQ.y-uCam.y)/uCam.z*uR/uRi); float s = aQ.z/uCam.z; gl_Position = vec4(p + c*vec2(s, s*uR), 0., 1.); q = c; k = aK; }';
  const FSP = 'in vec2 q; in vec4 k; out vec4 f; void main(){ float r = dot(q,q); float a = exp(-r*3.4)-.033; if (a<=0.) discard; f = vec4(k.rgb*a*k.a, k.a>10.?a:0.); }';
  AM.Dehors = async (gl, doss) => {
    const J = async (n) => JSON.parse(new TextDecoder().decode(await AM.fichier(doss + n))), V = {}; for (const n of ['loin', 'pres']) { const [f, im] = await Promise.all([J(n + '.json'), AM.image(doss + n + '.webp')]); V[n] = { ...f, t: AM.texture(gl, im, { mip: true }), w: im.width, h: im.height }; im.close(); }
    const P = AM.programme(gl, VS, FS), Q = AM.programme(gl, VSP, FSP, ['aQ', 'aK']), vide = gl.createVertexArray(), va = gl.createVertexArray(), vb = gl.createBuffer(), MAX = 400, d = new Float32Array(MAX * 8); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    const W = 640, H = 400, cibles = [0, 1, 2].map(() => { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { fb, t, w: W, h: H, pret: false }; });
    const D = { V, cible: (i) => cibles[i], ordre: ['blaireau', 'cloison', 'nouks'] };
    const lucioles = (v, t) => { let n = 0; const f = (x) => x - Math.floor(x), pose = (x, y, r, k, a) => { if (n >= MAX) return; d.set([x, y, r, 0, k[0], k[1], k[2], a], n * 8); n++; };
      for (let i = 0; i < 70; i++) { const a = i * 12.9898, x = f(a * .137 + t * .0016 * (1 + i % 3)) + .006 * Math.sin(t * .6 + i), y = f(a * .0713 + t * .0011 * (i % 2 ? 1 : -1)), b = .5 + .5 * Math.sin(t * (.7 + .2 * (i % 4)) + i * 2); pose(x, y, v === 'loin' ? .0022 : .0026, i % 3 ? [1, .72, .25] : [.7, 1, .4], .55 * b * b); }
      for (const [i, c] of (V[v].cheminees || []).entries()) for (let k = 0; k < 9; k++) { const u = f(t * .07 + k / 9 + i * .37), s = .004 + .016 * u; pose(c[0] + .010 * Math.sin(u * 5 + i + t * .2) * u + .018 * u, c[1] - .075 * u, s * (v === 'loin' ? .6 : 1), [.34, .36, .46], .16 * Math.sin(Math.PI * u)); } return n; };
    D.dessiner = (v, cam, o) => { const vu = V[v], u = P.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, o.w, o.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(P.p); const T = (i, t, k) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(k, i); }; T(0, vu.t, u.uImg); T(1, V[o.autre || v].t, u.uImg2); cibles.forEach((c, i) => T(2 + i, c.t, u['uV' + i])); gl.activeTexture(gl.TEXTURE0);
      gl.uniform3fv(u.uCam, cam); gl.uniform3fv(u.uF || u['uF[0]'], D.ordre.flatMap((n, i) => { const F = vu.fenetres[n] || [0, 0, 0]; return [F[0], F[1], cibles[i].pret ? F[2] : 0]; })); gl.uniform3fv(u.uLien, o.lien || [0, 0, 1]); gl.uniform1f(u.uR, o.w / o.h); gl.uniform1f(u.uRi, vu.w / vu.h); gl.uniform1f(u.uMix, o.mix || 0); gl.uniform1f(u.uCoupe, o.coupe || 0); gl.uniform1f(u.uT, o.t); gl.uniform1f(u.uVives, 1); gl.uniform1f(u.uExpoB, o.expo || 1); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const n = lucioles(v, o.t); gl.useProgram(Q.p); gl.uniform3fv(Q.u.uCam, cam); gl.uniform1f(Q.u.uR, o.w / o.h); gl.uniform1f(Q.u.uRi, vu.w / vu.h); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 8); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); gl.disable(gl.BLEND); };
    return D;
  };
})();
