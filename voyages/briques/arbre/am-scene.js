/* Arbre-Monde — am-scene.js : un logis à l'écran. Le décor cuit (image, distances, parts des lampes) est relu en une passe qui écrit
   aussi la profondeur ; les vivants et les objets tenus viennent par-dessus, cachés par les meubles, avec leur ombre sur le décor.
   const s = await AM.Scene(gl, 'dossier/') ; s.cadrer(w, h) ; s.image({ corps:[…], objets, … }) */
(function () {
  'use strict';
  const AM = window.AM, { V, R, M4, borne, mele } = AM;
  const VS_PLEIN = `out vec2 q; void main(){ q = vec2(float((gl_VertexID&1)<<2)-1., float((gl_VertexID&2)<<1)-1.); gl_Position = vec4(q,0.,1.); }`;
  const FS_DECOR = `
in vec2 q; out vec4 f; uniform sampler2D uImg, uLoin, uParts; uniform vec4 uCadre; uniform vec2 uTan; uniform vec3 uBouge, uOeil; uniform mat3 uAxes; uniform mat4 uVP; uniform vec3 uFeux, uOeilM; uniform vec4 uOcc[18]; uniform vec2 uTaille; uniform float uNuit;
` + AM.GL_OMBRE + `
float dec(vec4 t){ vec2 h = t.rg*255.; return 1./((h.x*256.+h.y)/65535.*(.5-.0625)+.0625); }
float loin(vec2 u){ return dec(texture(uLoin,u)); }
// au bord d'un meuble, la carte est plus grossière que l'image : on choisit, parmi les quatre voisins, celui dont la couleur ressemble
float bord(vec2 u){ vec2 n = vec2(textureSize(uLoin,0)), q = u*n-.5, b = floor(q), r = q-b; float d[4], lo = 1e9, hi = 0.; for (int i=0;i<4;i++){ d[i] = dec(texelFetch(uLoin, clamp(ivec2(b)+ivec2(i&1,i>>1), ivec2(0), ivec2(n)-1), 0)); lo = min(lo,d[i]); hi = max(hi,d[i]); }
  if (hi-lo < .05) return mix(mix(d[0],d[1],r.x),mix(d[2],d[3],r.x),r.y); vec3 c = texture(uImg,u).rgb; float m = -1., o = d[0]; for (int i=0;i<4;i++){ vec2 e = vec2(i&1,i>>1), w = 1.-abs(e-r); vec3 k = textureLod(uImg,(b+e+.5)/n,0.).rgb-c; float v = (w.x*w.y+.05)*exp(-dot(k,k)*60.); if (v>m){ m = v; o = d[i]; } } return o; }
void main(){ vec2 e = uCadre.xy + q*uCadre.zw;               // point du plan image (−1..1) vu par l'œil déplacé
  vec2 k = e; float d = 5.; for (int i=0;i<4;i++){ d = loin(vec2(k.x*.5+.5,.5-k.y*.5)); vec3 P = vec3(e*uTan, 1.)*d + uBouge*vec3(1.,1.,0.)*(1.-0.); k = (P.xy)/(d*uTan); }
  vec2 u = vec2(k.x*.5+.5,.5-k.y*.5); d = bord(u); vec3 c = texture(uImg,u).rgb; vec3 l = vec3(k*uTan,1.)*d, P = uOeil + uAxes*l;
  vec3 pa = texture(uParts,u).rgb; float om = ombre(P, .012), cta = 1.;
  for (int i=0;i<18;i++){ vec3 w = uOcc[i].xyz-P; float r = uOcc[i].w, x = dot(w,w); if (r>0.) cta *= 1.-.80*clamp(r*r/max(x,r*r*.5),0.,2.)*.5*exp(-x/(r*r*4.)); }
  float kk = pa.r*uFeux.x*mix(.16,1.,om) + pa.g*uFeux.y + pa.b*uNuit; kk += max(0.,1.-pa.r-pa.g-pa.b); kk *= cta;
  c = pow(pow(c,vec3(2.2))*kk, vec3(1./2.2)); 
  c = mix(c, vec3(.012,.014,.034), max(smoothstep(.90,1.0,abs(e.y))*.96, smoothstep(.95,1.0,abs(e.x))*.9)); f = vec4(c,1.); vec4 h = uVP*vec4(P + uAxes*vec3(0.,0.,.004),1.); gl_FragDepth = clamp(h.z/h.w*.5+.5,0.,1.); }`;
  // objets simples (aiguilles, tasses, biscuits…) : un seul lot par image
  const VS_OBJ = `in vec3 aP, aN; in vec4 aC; uniform mat4 uVP; uniform vec3 uOeilM;` + AM.GL_VOLUME + `
out vec3 vC, vL, vD, vN, vP; out float vS; void main(){ vec3 N = normalize(aN), A, B; volume(aP+N*.03, N, A, B); vL = A*uFeux.y; vD = B*uFeux.x; vC = aC.rgb*aC.rgb; vS = aC.a; vN = N; vP = aP; gl_Position = uVP*vec4(aP,1.); }`;
  const FS_OBJ = `in vec3 vC, vL, vD, vN, vP; in float vS; out vec4 f; uniform vec3 uOeilM; ` + AM.GL_LAMPE.replace('vPOINT', 'vP') + AM.GL_TON + AM.GL_OMBRE + `
void main(){ vec3 N = normalize(vN), D = vD*ombre(vP+N*.008, vS<.01 ? .004 : .006), E = vS<.01 ? vL*.42 + D*1.75 : vL + D, W = normalize(uOeilM-vP), L = normalize(uLampe-vP), H = normalize(L+W), R = reflect(-W,N); float metal = step(.75,vS), b = fract(vS*4.)/.96; vec3 e = vec3(.05,.022,.012)+vec3(.9,.42,.12)*(.3*pow(max(dot(R,L),0.),3.)+2.*pow(max(dot(R,L),0.),36.))+vec3(.10,.07,.07)*smoothstep(.2,1.,-R.y)*.7+vec3(.3,.12,.04)*smoothstep(0.,1.,R.z)*.35;
  float fr = .04+.96*pow(1.-max(dot(N,W),0.),5.); vec3 c = metal>.5 ? vC*(e*2.2+E*.35) : vC*E + D*pow(max(dot(N,H),0.),mix(8.,120.,b))*b*.9 + e*fr*b*.8; f = vec4(ton(c),1.); }`;
  // lueurs : flamme, vapeur, poussière (points orientés vers l'œil)
  const VS_LUE = `in vec4 aQ; in vec4 aT; in vec4 aK; uniform mat4 uVP; uniform vec2 uAsp; out vec2 q; out vec4 k; out float s; void main(){ vec4 h = uVP*vec4(aQ.xyz,1.); q = aT.xy; h.xy += aT.xy*vec2(aQ.w*aT.z,aQ.w)*uAsp; gl_Position = h; k = aK; s = aT.w; }`;
  const FS_LUE = `in vec2 q; in vec4 k; in float s; out vec4 f; void main(){ float r = length(q), a; if (s<.5) a = exp(-r*r*3.2)-.04; else if (s<1.5) { vec2 p = q; p.y += .35; float w = .48*(1.-smoothstep(-.9,1.25,p.y))+.0; w *= smoothstep(-1.,-.45,p.y)*1.15; a = smoothstep(w,w*.35,abs(p.x)); a *= step(.01,w); } else a = smoothstep(1.,.2,r)*.5; a = max(a,0.)*k.a; f = vec4(k.rgb*a, s>1.5?a:0.); }`;

  const FS_LISSAGE = `in vec2 q; out vec4 f; uniform sampler2D uT; uniform vec2 uP; float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec2 u = q*.5+.5; vec3 m = texture(uT,u).rgb; float a = lu(texture(uT,u+uP*vec2(-1.,-1.)).rgb), b = lu(texture(uT,u+uP*vec2(1.,-1.)).rgb), c = lu(texture(uT,u+uP*vec2(-1.,1.)).rgb), d = lu(texture(uT,u+uP*vec2(1.,1.)).rgb), e = lu(m), lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d)));
  if (hi-lo < max(.035,hi*.09)) { f = vec4(m,1.); return; } vec2 k = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); float r = max((a+b+c+d)*.03125,.0078), s = 1./(min(abs(k.x),abs(k.y))+r); k = clamp(k*s,-6.,6.)*uP;
  vec3 A = .5*(texture(uT,u+k*(1./3.-.5)).rgb+texture(uT,u+k*(2./3.-.5)).rgb), B = A*.5+.25*(texture(uT,u-k*.5).rgb+texture(uT,u+k*.5).rgb); float l = lu(B); f = vec4(l<lo||l>hi ? A : B, 1.); }`;

  // ce que tous les logis d'une même page partagent : programmes, toile hors écran, ombres, lots
  const COMMUN = new WeakMap(); function outils(gl) {
    const pD = AM.programme(gl, VS_PLEIN, FS_DECOR), pO = AM.programme(gl, VS_OBJ, FS_OBJ, ['aP', 'aN', 'aC']), pS = AM.programme(gl, 'in vec3 aP; uniform mat4 uVP; void main(){ gl_Position = uVP*vec4(aP,1.); }', 'void main(){}', ['aP']), pL = AM.programme(gl, VS_LUE, FS_LUE, ['aQ', 'aT', 'aK']), pF = AM.programme(gl, VS_PLEIN, FS_LISSAGE); const hors = { w: 0, h: 0 }; const toile = (w, h) => { if (hors.w === w && hors.h === h) return; if (hors.ms) { gl.deleteFramebuffer(hors.ms); gl.deleteFramebuffer(hors.fb); gl.deleteRenderbuffer(hors.c); gl.deleteRenderbuffer(hors.d); gl.deleteTexture(hors.t); } hors.w = w; hors.h = h; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); hors.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, hors.ms); hors.c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, hors.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, hors.c); hors.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, hors.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, hors.d); hors.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, hors.fb); hors.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, hors.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hors.t, 0); };
    const vide = gl.createVertexArray(), TO = 1024, tOmb = gl.createTexture(), fOmb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tOmb); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, TO * 2, TO, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, fOmb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tOmb, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const lot = (n, attrs, pas) => { const va = gl.createVertexArray(), vb = gl.createBuffer(), d = new Float32Array(n * pas); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW); let o = 0; attrs.forEach((k, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, pas * 4, o * 4); o += k; }); gl.bindVertexArray(null); return { va, vb, d, pas, n: 0, max: n }; };
    const objs = lot(60000, [3, 3, 4], 10), lueurs = lot(2400, [4, 4, 4], 12);
    return { pD, pO, pS, pL, pF, hors, toile, vide, TO, tOmb, fOmb, objs, lueurs };
  }

  async function Scene(gl, doss) {
    const J = async (n) => JSON.parse(new TextDecoder().decode(await AM.fichier(doss + n))); const F = await J('logis.json'), [im, lo, pa, vo] = await Promise.all([AM.image(doss + 'image.webp'), AM.image(doss + 'loin.webp'), AM.image(doss + 'parts.webp'), AM.fichier(doss + 'volume.bin')]);
    const tImg = AM.texture(gl, im, { mip: true }), tLoin = AM.texture(gl, lo, { pres: true }), tParts = AM.texture(gl, pa); const taille = [im.width, im.height]; im.close(); lo.close(); pa.close();
    const [nx, ny, nz] = F.volume.n, tVol = gl.createTexture(); { const o = new Uint8Array(vo), d = new Uint8Array(o.length / 3 * 4); for (let i = 0, j = 0; i < o.length; i += 3, j += 4) { d[j] = o[i]; d[j + 1] = o[i + 1]; d[j + 2] = o[i + 2]; d[j + 3] = 255; } gl.bindTexture(gl.TEXTURE_3D, tVol); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, nx * 6, ny, nz * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, a, b); }
    const { pD, pO, pS, pL, pF, hors, toile, vide, TO, tOmb, fOmb, objs, lueurs } = COMMUN.get(gl) || (COMMUN.set(gl, outils(gl)), COMMUN.get(gl));
    const oeil = F.oeil.p, vise = F.oeil.v, tx = Math.tan(F.oeil.champ * Math.PI / 360), ty = tx / F.oeil.rapport; const av = V.unit(V.moins(vise, oeil)), dr = V.unit(V.vec(av, [0, 0, 1])), ha = V.vec(dr, av);
    const s = { F, gl, oeil, cadre: { x: 0, y: 0, k: 1 }, vue: { x: 0, y: 0, zoom: 1 }, bouge: [0, 0], feux: [1, 1, 1], decale: 0, coupeEcran: null, haut: F.cloison ? 1.45 : 1.04, expo: Math.pow(2, .55), lampe: F.lampe, lampe2: F.lampe2, coupe: F.lampe2 ? F.coupe : 1e3, OMs: new Float32Array(32), lueurs, objs, axes: { av, dr, ha }, tx, ty, qualite: 16, nuit: 1 };
    // cadrage : la fenêtre visible du plan image. zoom 1 = l'ouverture entière tient dans l'écran ; x, y = centre (−1..1)
    s.cadrer = (w, h) => { s.w = w; s.h = h; }; const LO = .735, HO = .74;     // demi-largeur et demi-hauteur utiles (ouverture et son cadre)
    const calc = () => { const a = s.w / s.h, r = F.oeil.rapport, z = s.vue.zoom; let ky = Math.min(HO, LO * r / a < HO ? HO : LO * r / a); if (a * ky / r < LO * .98 && a >= 1) ky = Math.min(1, LO * r / a); if (a < 1) ky = Math.min(s.haut, .60 * r / a); ky /= z; const kx = ky * a / r; const cx = borne(s.vue.x, -Math.max(0, .97 - kx), Math.max(0, .97 - kx)), my = Math.max(0, .96 - ky), cy = borne(s.vue.y, -my, my); s.vue.x = cx; s.vue.y = cy; s.cadre = { x: cx + s.decale, y: cy, kx, ky }; };
    s.matrice = () => { calc(); const c = s.cadre, o = V.plus(oeil, V.plus(V.fois(dr, s.bouge[0]), V.fois(ha, s.bouge[1]))), vu = M4.regard(o, V.plus(o, av)), P = M4.persp(tx, ty, 1.5, 14), A = new Float32Array([1 / c.kx, 0, 0, 0, 0, 1 / c.ky, 0, 0, 0, 0, 1, 0, -c.x / c.kx, -c.y / c.ky, 0, 1]); s.o = o; s.VP = M4.fois(M4.fois(A, P), vu); s.px = 2 * ty * c.ky / s.h; return s.VP; };
    s.versEcran = (p) => { const h = M4.pt(s.VP, p); return [(h[0] * .5 + .5) * s.w, (.5 - h[1] * .5) * s.h, h[3]]; };
    // un point de l'écran (0..1) → rayon
    s.rayon = (u, v) => { const c = s.cadre, e = [(c.x + (u * 2 - 1) * c.kx) * tx, (c.y + (1 - v * 2) * c.ky) * ty]; return { o: s.o, d: V.unit(V.plus(av, V.plus(V.fois(dr, e[0]), V.fois(ha, e[1])))) }; };
    const commun = (u) => {
      gl.uniformMatrix4fv(u.uVP, false, s.VP); if (u.uOeilM) gl.uniform3fv(u.uOeilM, s.o); if (u.uLampes) { gl.uniform3fv(u.uLampes, [...s.lampe, ...(s.lampe2 || s.lampe)]); gl.uniform1f(u.uCoupe, s.coupe); } if (u.uFeux) gl.uniform3fv(u.uFeux, s.feux); if (u.uExpo) gl.uniform1f(u.uExpo, s.expo);
      if (u.uVol) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, tVol); gl.uniform1i(u.uVol, 4); gl.uniform3fv(u.uVlo, F.volume.lo); gl.uniform3fv(u.uVhi, F.volume.hi); gl.uniform3f(u.uVn, nx, ny, nz); gl.uniform1f(u.uVmax, F.volume.max); }
      if (u.uOmb) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tOmb); gl.uniform1i(u.uOmb, 5); gl.uniformMatrix4fv(u.uOmbM, false, s.OMs); gl.uniform1f(u.uOmbOn, s.ombres === false ? 0 : 1); gl.uniform1f(u.uCoupeO, s.coupe); }
    }; s.commun = commun;
    s.image = (o) => {
      s.matrice(); const C = o.corps || [], n = objs.n = o.objets ? o.objets(objs) : 0; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, objs.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, objs.d, 0, n * 10); }
      // l'ombre : un cône serré autour de l'habitant, depuis la lampe
      const ces = o.centres || [o.centre || [0, 0, .6]]; gl.bindFramebuffer(gl.FRAMEBUFFER, fOmb); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.viewport(0, 0, TO * 2, TO); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      for (let m = 0; m < (s.lampe2 ? 2 : 1); m++) { const la = m ? s.lampe2 : s.lampe, ce = ces[Math.min(m, ces.length - 1)], dL = V.n(V.moins(ce, la)), ou = Math.min(1.6, .80 / Math.max(.3, dL * .92)); s.OM = M4.fois(M4.persp(ou, ou, .12, 6), M4.regard(la, ce, Math.abs(ce[2] - la[2]) > dL * .95 ? [0, 1, 0] : [0, 0, 1])); s.OMs.set(s.OM, m * 16); gl.viewport(m * TO, 0, TO, TO);
        for (const c of C) if (!s.lampe2 || (c.cote || 0) === m) c.ombrer(s.OM); if (o.ombres) { gl.useProgram(pS.p); gl.uniformMatrix4fv(pS.u.uVP, false, s.OM); gl.bindVertexArray(objs.va); gl.drawArrays(gl.TRIANGLES, 0, o.ombres); } } gl.disable(gl.POLYGON_OFFSET_FILL);
      toile(s.w, s.h); gl.bindFramebuffer(gl.FRAMEBUFFER, hors.ms); gl.viewport(0, 0, s.w, s.h); gl.colorMask(true, true, true, true); gl.depthFunc(gl.ALWAYS); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = pD.u; gl.useProgram(pD.p); commun(u); const T = (i, t, k) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(k, i); }; T(0, tImg, u.uImg); T(1, tLoin, u.uLoin); T(2, tParts, u.uParts); const c = s.cadre; gl.uniform4f(u.uCadre, c.x, c.y, c.kx, c.ky); gl.uniform2f(u.uTan, tx, ty); gl.uniform3f(u.uBouge, s.bouge[0], s.bouge[1], 0); gl.uniform3fv(u.uOeil, oeil); gl.uniformMatrix3fv(u.uAxes, false, [...dr, ...ha, ...av]); gl.uniform1f(u.uNuit, s.nuit); const oc = new Float32Array(72); (o.occ || []).slice(0, 18).forEach((q, i) => oc.set(q, i * 4)); gl.uniform4fv(u.uOcc, oc); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthFunc(gl.LEQUAL); if (n) { gl.useProgram(pO.p); commun(pO.u); gl.bindVertexArray(objs.va); gl.drawArrays(gl.TRIANGLES, 0, n); }
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); for (const q of C) q.dessiner(s, s.qualite); gl.disable(gl.CULL_FACE); if (o.apres) o.apres(s);
      if (o.lueurs) { const m = o.lueurs(lueurs); if (m) { gl.useProgram(pL.p); gl.uniformMatrix4fv(pL.u.uVP, false, s.VP); gl.uniform2f(pL.u.uAsp, 1 / (tx * c.kx), 1 / (ty * c.ky)); gl.bindBuffer(gl.ARRAY_BUFFER, lueurs.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lueurs.d, 0, m * 12); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.depthMask(false); gl.bindVertexArray(lueurs.va); gl.drawArrays(gl.TRIANGLES, 0, m); gl.depthMask(true); gl.disable(gl.BLEND); } }
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, hors.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hors.fb); gl.blitFramebuffer(0, 0, s.w, s.h, 0, 0, s.w, s.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.disable(gl.DEPTH_TEST); gl.useProgram(pF.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hors.t); gl.uniform1i(pF.u.uT, 0); gl.uniform2f(pF.u.uP, 1 / s.w, 1 / s.h); const k = s.coupeEcran; if (k) { gl.enable(gl.SCISSOR_TEST); gl.scissor(k[0], 0, Math.max(0, k[1] - k[0]), s.h); } gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); if (k) gl.disable(gl.SCISSOR_TEST);
    };
    return s;
  }
  // un carré de lueur : centre, demi-hauteur (m), sorte (0 halo, 1 flamme, 2 vapeur), couleur, largeur relative
  const COINS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  AM.lueur = (L, n, p, r, sorte, c, larg = 1) => { for (const q of COINS) { L.d.set([p[0], p[1], p[2], r, q[0], q[1], larg, sorte, c[0], c[1], c[2], c[3]], n * 12); n++; } return n; };
  AM.Scene = Scene;
})();
