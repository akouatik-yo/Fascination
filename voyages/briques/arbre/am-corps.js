/* Arbre-Monde — am-corps.js : une marionnette à l'écran (fichier de blender/corps.py), poil en coquilles, laine, tweed, laiton, yeux.
   AM.Corps.charger(gl, octets) -> c ; c.poser(mondes) (matrices des os) ; c.dessiner(vue) ; c.ombrer(mat) */
(function () {
  'use strict';
  const AM = window.AM, MAXOS = 48;
  const ATT = ['aPos', 'aNor', 'aPei', 'aCol', 'aDiv', 'aOs', 'aPds'];
  const VS_COMMUN = `
in vec4 aPos, aNor, aPei, aCol, aDiv, aPds; in uvec4 aOs;
uniform vec4 uOs[${MAXOS * 3}]; uniform mat4 uVP; uniform vec3 uLo, uHi; uniform float uLon, uUv;
void os(out vec4 a, out vec4 b, out vec4 c){ ivec4 k = ivec4(aOs)*3; a = uOs[k.x]*aPds.x+uOs[k.y]*aPds.y+uOs[k.z]*aPds.z+uOs[k.w]*aPds.w; k += 1; b = uOs[k.x]*aPds.x+uOs[k.y]*aPds.y+uOs[k.z]*aPds.z+uOs[k.w]*aPds.w; k += 1; c = uOs[k.x]*aPds.x+uOs[k.y]*aPds.y+uOs[k.z]*aPds.z+uOs[k.w]*aPds.w; }
vec3 appli(vec4 a, vec4 b, vec4 c, vec4 v){ return vec3(dot(a,v),dot(b,v),dot(c,v)); }`;
  // 1. une fois par point et par image : le point est mené par ses os et éclairé (résultat gardé dans un tampon)
  const VS_POSE = VS_COMMUN + AM.GL_VOLUME + AM.GL_OMBRE + `
uniform vec3 uOeilM; ` + AM.GL_LAMPE.replace('vPOINT', 'p') + `uniform int uPoilu;
out vec3 oP, oN, oE, oLum, oL;
uniform float uEclat; uniform vec4 uAppoint;
void main(){ vec4 a,b,c; os(a,b,c); vec3 p0 = mix(uLo,uHi,aPos.xyz), n0 = normalize(aNor.xyz); float lon = uLon*aPos.w;
  vec3 p = appli(a,b,c,vec4(p0,1.)), n = normalize(appli(a,b,c,vec4(n0,0.))), pe = appli(a,b,c,vec4(aPei.xyz,0.));
  vec3 V = normalize(uOeilM-p), T = normalize(n*.55+pe+vec3(0.,0.,-.1)), A, B; volume(p + n*.02, normalize(n+V*(uPoilu==1?.12:0.)), A, B);
  float ao = aNor.w, om = ombre(p + n*(.006+lon*.35), .006), gr = pow(1.-clamp(dot(n,V),0.,1.),3.); vec3 L = normalize(uLampe-p);
  if (uPoilu==1) { vec3 H = normalize(L+V); float th = dot(T,H), sp = pow(max(0.,1.-th*th), 22.); oLum = (A*mix(.10,.80,ao)*(mix(uFeux.x,uFeux.y,.4)+.05) + B*om*(1.12+.8*sp)*mix(.45,1.,ao)*uFeux.x)*(1.+.22*gr); oLum = mix(oLum, dot(oLum,vec3(.30,.55,.15))*vec3(1.34,1.13,.93), .44); }
  else oLum = (A*mix(.2,1.,ao)*(mix(uFeux.x,uFeux.y,.4)+.05) + B*om*mix(.5,1.,ao)*uFeux.x)*(1.+.10*gr);
  oLum *= uEclat; oLum += uAppoint.rgb*uFeux.x*pow(clamp(dot(n,normalize(vec3(uAppoint.w,-.72,.30)))*.5+.5,0.,1.),3.)*mix(.35,1.,ao); oP = p; oN = n; oE = pe; oL = B*om*uFeux.x; gl_Position = vec4(0.); }`;
  // 2. la peau, puis ses coquilles de poil : plus rien à calculer que l'écart
  const VS = `in vec4 aPos, aNor, aCol, aDiv; in vec3 iP, iN, iE, iLum, iL; uniform mat4 uVP; uniform vec3 uLo, uHi, uVent; uniform float uLon, uUv, uNb, uHaut; uniform int uBase;
out vec3 vRepos, vNr, vN, vCol, vLum, vP, vL; out vec2 vUv; out float vH, vCourt;
void main(){ float h = uBase==1 ? 0. : (1.-float(gl_InstanceID)/uNb)*uHaut, lon = uLon*aPos.w; vec3 p = iP + (iN*h*(1.-.45*length(iE)) + iE*h*h*.95 + (vec3(0.,0.,-.18)+uVent)*h*h)*lon;
  vRepos = mix(uLo,uHi,aPos.xyz); vNr = aNor.xyz; vN = iN; vCol = aCol.rgb*aCol.rgb; vLum = iLum; vL = iL; vUv = aDiv.xy*uUv; vH = h; vCourt = lon; vP = p; gl_Position = uVP*vec4(p,1.); }`;
  // 3. les mèches : un vrai brin effilé par racine (chaque point de la peau en porte trois), couché dans le sens du peigne
  const VS_MECHE = `in vec4 aPos, aCol; in vec3 iP, iN, iE, iLum, iL; uniform mat4 uVP; uniform float uLon, uPx, uEcart; uniform vec3 uVent, uOeilM; out vec3 vC; ` + AM.GL_LAMPE.replace('vPOINT', 'iP') + `
float ha(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float id = float(gl_InstanceID), h1 = ha(id+.1), h2 = ha(id+7.3), h3 = ha(id+3.7), h4 = ha(id+5.9), lon = uLon*aPos.w; if (lon < .0052) { gl_Position = vec4(2.,2.,2.,1.); vC = vec3(0.); return; }
  float t = float(gl_VertexID>>1)/3., s = float(gl_VertexID&1)*2.-1.; vec3 T0 = normalize(iE+iN*.02), B = normalize(cross(iN,T0)); float L = lon*(.75+.75*h1), couche = clamp(length(iE)*1.25,0.,1.);
  vec3 r = iP + (T0*(h2-.5) + B*(h3-.5))*uEcart + iN*lon*.06, g = vec3(0.,0.,-.30)+uVent;
  vec3 a = iN*mix(1.,.46,couche), b = T0*mix(.3,1.15,couche), c = B*(h4-.5)*.55 + g - iN*.30*couche; vec3 p = r + L*(a*t + b*t + c*t*t), d = normalize(a + b + 2.*c*t), V = uOeilM-p; float z = length(V); V /= z;
  float w = max(.0010+.0012*h3, uPx*z*.62)*(1.-pow(t,1.7)*.96); p += normalize(cross(d,V))*s*w; vec3 H = normalize(normalize(uLampe-p)+V); float th = dot(d,H), sp = pow(max(0.,1.-th*th),40.);
  vec3 k = aCol.rgb*aCol.rgb*mix(.60,1.20,h2); vC = k*iLum*mix(.48,1.16,t) + iL*(k*.5+.02)*sp*.55*t; gl_Position = uVP*vec4(p,1.); }`;
  const FS_TETE = `
in vec3 vRepos, vNr, vN, vCol, vLum, vP, vL; in vec2 vUv; in float vH, vCourt; out vec4 f;
uniform vec3 uOeilM; ` + AM.GL_LAMPE.replace('vPOINT', 'vP') + `uniform sampler2D uPoil; uniform int uBase; uniform vec4 uAxe; uniform float uRug, uNb; uniform vec3 uTeinte;` + AM.GL_TON;
  const FS_POIL = FS_TETE + `
uniform float uCell;
void main(){ vec3 a = abs(vNr); vec2 q = a.x>a.y&&a.x>a.z ? vRepos.yz : a.y>a.z ? vRepos.xz : vRepos.xy; q = q/uCell/64.; if (vCourt < .0135) q = q*1.75 + .31;
  vec4 t = texture(uPoil, q); vec3 c = vCol; float al = 1., flo = clamp(length(fwidth(q))*58.-.30, 0., 1.);
  if (uBase==0) { float e = t.r - vH; al = clamp(e/max(fwidth(t.r)*.9,.03)+.5, 0., 1.); if (al < .06) discard; }
  vec4 g = texture(uPoil, q*.19+.37); float m = mix(mix(.80,1.16,t.g), .98, flo)*mix(.84,1.14,g.g);
  c = mix(c*.62, c*1.10 + vec3(.012), vH)*m; float fond = mix(mix(.34, 1.12, pow(vH,.8)), .86, flo*.72);
  f = vec4(ton(c*vLum*fond), al); }`;
  const FS_ETOFFE = FS_TETE + `
uniform int uLaine;
float maille(vec2 u){ vec2 p = u/vec2(.0150,.0118); float x = fract(p.x)-.5, ax = abs(x)*2.; float y = fract(p.y + ax*.62); float b = 1.-pow(abs(ax-.5)*2., 2.4), r = 1.-pow(abs(y*2.-1.),2.); return clamp(b,0.,1.)*mix(.35,1.,pow(r,.6)); }
float tweed(vec2 u){ vec2 p = u/vec2(.0165,.0054); float z = abs(fract(p.x)-.5)*2.; return smoothstep(.25,.75,abs(fract(p.y*.5+z*1.5)-.5)*2.); }
void main(){ vec4 t = texture(uPoil, vUv*7.), g = texture(uPoil, vUv*1.3+.3); vec3 c = vCol; float al = 1., h;
  vec2 w = fwidth(vUv); float flo = uLaine==1 ? clamp(w.y/.0118*1.6-.35,0.,1.) : clamp(w.y/.0054*1.1-.15,0.,1.);
  if (uLaine==1) { h = mix(maille(vUv), .62, flo); c *= mix(.34,1.14,h)*mix(.90,1.10,t.g); }
  else { h = mix(tweed(vUv), .5, flo); c = mix(c*.50, c*1.25+vec3(.02,.016,.008), h)*mix(.75,1.25,t.g); c = mix(c, vec3(.42,.27,.10), step(.985,g.g)*.5*(1.-flo)); }
  vec3 N = normalize(vN), dx = dFdx(vP), dy = dFdy(vP); float k = uLaine==1 ? .0036 : .0012, hx = dFdx(h)*k, hy = dFdy(h)*k; vec3 r1 = cross(dy,N), r2 = cross(N,dx); float d = dot(dx,r1); vec3 G = sign(d)*(hx*r1+hy*r2); N = normalize(abs(d)*N - G);
  vec3 L = normalize(uLampe-vP); float rel = clamp(1. + .9*(dot(N,L)-dot(normalize(vN),L)) + .35*(N.z-normalize(vN).z), .35, 1.7);
  if (uBase==0) { vec4 s = texture(uPoil, vUv*9.); float e = s.r*.9 - vH; al = clamp(e*9.+.5, 0., 1.)*.75; if (al < .06) discard; c *= mix(.9,1.25,vH*(1.-flo)+.5*flo); }
  f = vec4(ton(c*uTeinte*vLum*rel), al); }`;
  const FS_LISSE = FS_TETE + `
uniform int uGenre; uniform vec3 uCentre; uniform mat3 uOeilR;
vec3 env(vec3 r){ vec3 L = normalize(uLampe-vP); float k = max(dot(r,L),0.); vec3 c = vec3(.050,.022,.012) + vec3(.9,.42,.12)*(.25*pow(k,3.) + 2.2*pow(k,40.)); c += vec3(.05,.12,.34)*smoothstep(.2,1.,-r.y)*.8; c += vec3(.30,.12,.04)*smoothstep(.0,1.,r.z)*.35; return c; }
void main(){ vec3 N = normalize(vN), V = normalize(uOeilM-vP), R = reflect(-V,N); float fr = .04+.96*pow(1.-max(dot(N,V),0.),5.);
  if (uGenre==2) { vec3 d = normalize(vRepos-uCentre); float a = acos(clamp(dot(d,uAxe.xyz),-1.,1.)); vec3 e1 = normalize(cross(uAxe.xyz,vec3(0.,0.,1.))), e2 = cross(e1,uAxe.xyz); float an = atan(dot(d,e2),dot(d,e1));
    float fi = texture(uPoil, vec2(an*.9, a*.25)).g; vec3 iris = mix(vec3(.030,.010,.004), vec3(.155,.052,.012), clamp(.25+.75*fi,0.,1.)*smoothstep(.34,.62,a)); iris = mix(iris, vec3(.02,.008,.004), smoothstep(.72,.84,a));
    vec3 c = mix(vec3(.004), iris, smoothstep(.36,.42,a)); c = mix(c, vec3(.60,.52,.43), smoothstep(.84,.92,a)); float haut = smoothstep(.0,.9,N.z); c *= mix(1.,.45,haut);
    vec3 L = normalize(uLampe-vP), D = normalize(vec3(-.35,-1.,.55)); float s1 = smoothstep(.945,.975,dot(R,normalize(V*.55+L*.6+vec3(0.,0.,.35)))), s2 = smoothstep(.90,.99,dot(R,normalize(D+vec3(.5,0.,-.2))));
    c *= uTeinte; f = vec4(ton(c*min(vLum*1.1, vec3(1.9)) + env(R)*fr*.6 + vec3(1.,.78,.50)*s1*1.6 + vec3(.16,.26,.55)*s2*.35), 1.); return; }
  if (uGenre==1) { f = vec4(ton(vCol*(env(R)*2.3+vLum*.35)), 1.); return; }
  vec3 L = normalize(uLampe-vP), H = normalize(L+V); float s = pow(max(dot(N,H),0.), mix(160.,12.,uRug)); f = vec4(ton(vCol*vLum + vL*s*mix(1.1,.12,uRug) + env(R)*fr*mix(.9,.05,uRug)), 1.); }`;
  const FS_MECHE = `in vec3 vC; out vec4 f;` + AM.GL_TON + `void main(){ f = vec4(ton(vC),1.); }`;
  const VS_OMBRE = VS_COMMUN + `void main(){ vec4 a,b,c; os(a,b,c); vec3 p0 = mix(uLo,uHi,aPos.xyz); vec3 p = appli(a,b,c,vec4(p0,1.)), n = appli(a,b,c,vec4(normalize(aNor.xyz),0.)); gl_Position = uVP*vec4(p + n*uLon*aPos.w*.45,1.); }`;

  let progs = null, poilTex = null, glVu = null;
  // mèches : 64 × 64 brins tirés au hasard dans une tuile qui se répète ; R = hauteur restante du brin, V = clarté du brin
  function meches(gl) {
    const T = 512, K = 64, h = AM.hasard(7), b = []; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) b.push([(i + .15 + .7 * h()) * T / K, (j + .15 + .7 * h()) * T / K, .55 + .45 * h(), h()]);
    const d = new Uint8Array(T * T * 4), k = T / K; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let m = 1e9, v = 0, l = 0, c = 0; const ci = Math.floor(x / k), cj = Math.floor(y / k); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = b[((cj + j + K) % K) * K + (ci + i + K) % K]; let dx = Math.abs(x + .5 - q[0]), dy = Math.abs(y + .5 - q[1]); if (dx > T / 2) dx = T - dx; if (dy > T / 2) dy = T - dy; const r = (dx * dx + dy * dy) / (k * k * .42), z = q[2] * (1 - r); if (r < m) { m = r; } if (z > v) { v = z; l = q[3]; } c = q[3]; } const o = (y * T + x) * 4; d[o] = Math.max(0, v) * 255; d[o + 1] = l * 255; d[o + 2] = c * 255; d[o + 3] = 255; }
    return AM.texture(gl, { data: d, width: T, height: T }, { rep: true, mip: false });
  }
  function outils(gl) {
    if (glVu === gl && progs) return; glVu = gl; const P = (v, f) => AM.programme(gl, v, f, ATT), Q = (v, f) => AM.programme(gl, v, f, ['aPos', 'aNor', 'iP', 'aCol', 'aDiv', 'iN', 'iE', 'iLum', 'iL']);
    progs = { pose: AM.programme(gl, VS_POSE, 'void main(){}', ATT, ['oP', 'oN', 'oE', 'oLum', 'oL']), poil: Q(VS, FS_POIL), etoffe: Q(VS, FS_ETOFFE), lisse: Q(VS, FS_LISSE), meche: Q(VS_MECHE, FS_MECHE), ombre: P(VS_OMBRE, 'void main(){}') }; poilTex = meches(gl);
  }
  function charger(gl, oct) {
    outils(gl); const n = new DataView(oct).getUint32(0, true), T = JSON.parse(new TextDecoder().decode(new Uint8Array(oct, 4, n))), base = 4 + n, vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(oct, base), gl.STATIC_DRAW);
    for (const p of T.peaux) {
      p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      const A = (i, k, n, t, e) => { gl.enableVertexAttribArray(i); if (e) gl.vertexAttribIPointer(i, n, t, 0, p.d[k]); else gl.vertexAttribPointer(i, n, t, true, 0, p.d[k]); };
      A(0, 'pos', 4, gl.UNSIGNED_SHORT); A(1, 'nor', 4, gl.BYTE); A(2, 'peigne', 4, gl.BYTE); A(3, 'col', 4, gl.UNSIGNED_BYTE); A(4, 'div', 4, gl.SHORT); A(5, 'os', 4, gl.UNSIGNED_BYTE, true); A(6, 'pds', 4, gl.UNSIGNED_BYTE);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(oct, base + p.d.tri, p.t * (p.n < 65536 ? 2 : 4)), gl.STATIC_DRAW); p.ty = p.n < 65536 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT; gl.bindVertexArray(null);
      // tampon des points posés, et l'assemblage qui le relit
      p.tf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, p.tf); gl.bufferData(gl.ARRAY_BUFFER, p.n * 60, gl.DYNAMIC_COPY); p.vue = gl.createVertexArray(); gl.bindVertexArray(p.vue); gl.bindBuffer(gl.ARRAY_BUFFER, vb); A(0, 'pos', 4, gl.UNSIGNED_SHORT); A(1, 'nor', 4, gl.BYTE); A(3, 'col', 4, gl.UNSIGNED_BYTE); A(4, 'div', 4, gl.SHORT); gl.bindBuffer(gl.ARRAY_BUFFER, p.tf); [2, 5, 6, 7, 8].forEach((l, i) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 60, i * 12); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      if (p.sorte === 'poil') { p.brin = gl.createVertexArray(); gl.bindVertexArray(p.brin); gl.bindBuffer(gl.ARRAY_BUFFER, vb); A(0, 'pos', 4, gl.UNSIGNED_SHORT); A(3, 'col', 4, gl.UNSIGNED_BYTE); gl.bindBuffer(gl.ARRAY_BUFFER, p.tf); [2, 5, 6, 7, 8].forEach((l, i) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 60, i * 12); }); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); }
      p.visible = !p.groupe; if (p.sorte === 'oeil') p.centre = T.tetes[T.os.indexOf(p.nom)];
    }
    const c = { ...T, gl, points: T.peaux.reduce((a, p) => a + p.n, 0), u: new Float32Array(MAXOS * 12), vent: [0, 0, 0], cell: .0052 };
    // W[i] = { r (3×3 par lignes), p } : position monde de l'articulation i ; au repos r = identité, p = tetes[i]
    c.poser = (W) => { for (let i = 0; i < T.os.length; i++) { const w = W[i], h = T.tetes[i], r = w.r, o = i * 12; for (let k = 0; k < 3; k++) { c.u[o + k * 4] = r[k * 3]; c.u[o + k * 4 + 1] = r[k * 3 + 1]; c.u[o + k * 4 + 2] = r[k * 3 + 2]; c.u[o + k * 4 + 3] = w.p[k] - (r[k * 3] * h[0] + r[k * 3 + 1] * h[1] + r[k * 3 + 2] * h[2]); } } };
    c.montrer = (g, oui) => { for (const p of T.peaux) if (p.groupe === g) p.visible = oui; };
    const tfo = gl.createTransformFeedback(), geo = (P, p, vue) => { const u = P.u; if (u.uOs) gl.uniform4fv(u.uOs, c.u); gl.uniform3fv(u.uLo, p.lo); gl.uniform3fv(u.uHi, p.hi); gl.uniform1f(u.uLon, p.lon); if (u.uUv) gl.uniform1f(u.uUv, p.uv); gl.bindVertexArray(vue ? p.vue : p.vao); };
    c.ombrer = (m) => { const P = progs.ombre; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, m); for (const p of T.peaux) if (p.visible && p.nom !== 'moustaches') { geo(P, p); gl.drawElements(gl.TRIANGLES, p.t, p.ty, 0); } gl.bindVertexArray(null); };
    c.dessiner = (vue, q = 16) => {
      { const P = progs.pose, u = P.u; gl.useProgram(P.p); vue.commun(u); gl.uniform1f(u.uEclat, 1.38 * (c.eclat || 1)); gl.uniform4fv(u.uAppoint, c.appoint || [0, 0, 0, 0]); gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tfo); for (const p of T.peaux) { if (!p.visible) continue; geo(P, p); gl.uniform1i(u.uPoilu, p.sorte === 'poil' ? 1 : 0); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, p.tf); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, p.n); gl.endTransformFeedback(); } gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); }
      for (const sorte of ['lisse', 'etoffe', 'poil']) {
        const P = progs[sorte], u = P.u; gl.useProgram(P.p); vue.commun(u); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, poilTex); gl.uniform1i(u.uPoil, 0); if (u.uVent) gl.uniform3fv(u.uVent, c.vent);
        for (const p of T.peaux) {
          const s = p.sorte === 'poil' ? 'poil' : p.sorte === 'laine' || p.sorte === 'tissu' ? 'etoffe' : 'lisse'; if (s !== sorte || !p.visible) continue;
          geo(P, p, true); gl.uniform1i(u.uBase, 1); gl.uniform1f(u.uNb, 1); if (u.uHaut) gl.uniform1f(u.uHaut, s === 'poil' && q > 9 && !p.ras ? .62 : 1); if (u.uCell) gl.uniform1f(u.uCell, c.cell * (p.cell || 1)); if (u.uLaine) gl.uniform1i(u.uLaine, p.sorte === 'laine' ? 1 : 0); if (u.uRug) gl.uniform1f(u.uRug, p.rug === undefined ? .4 : p.rug); if (u.uTeinte) gl.uniform3fv(u.uTeinte, c.teintes && c.teintes[p.nom] || (p.oeil ? [p.oeil, p.oeil, p.oeil] : [1, 1, 1]));
          if (u.uGenre) { gl.uniform1i(u.uGenre, p.sorte === 'oeil' ? 2 : p.sorte === 'laiton' ? 1 : 0); if (p.centre) { gl.uniform3fv(u.uCentre, p.centre); gl.uniform4f(u.uAxe, ...p.axe, 0); } }
          const fin = p.nom.startsWith('paup'); if (fin) gl.disable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, p.t, p.ty, 0); if (fin) gl.enable(gl.CULL_FACE);
          const nb = s === 'poil' ? (p.lon < .004 ? 3 : Math.max(4, Math.round(q * .62 * Math.min(1, .35 + p.lon / .05)))) : s === 'etoffe' && q > 6 ? 3 : 0;
          if (nb) { gl.uniform1i(u.uBase, 0); gl.uniform1f(u.uNb, nb); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.drawElementsInstanced(gl.TRIANGLES, p.t, p.ty, 0, nb); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
        }
      }
      if (q > 9) { const P = progs.meche, u = P.u; gl.useProgram(P.p); vue.commun(u); gl.uniform3fv(u.uVent, c.vent); gl.uniform1f(u.uPx, vue.px); gl.disable(gl.CULL_FACE); const k = q > 14 ? 3 : 2; for (const p of T.peaux) if (p.visible && p.brin && p.lon > .0055 && !p.ras) { gl.bindVertexArray(p.brin); for (const l of [0, 2, 3, 5, 6, 7, 8]) gl.vertexAttribDivisor(l, k); gl.uniform1f(u.uLon, p.lon); gl.uniform1f(u.uEcart, p.ecart || .011); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, p.n * k); } gl.enable(gl.CULL_FACE); }
      gl.bindVertexArray(null);
    };
    return c;
  }
  AM.Corps = { charger };
})();
