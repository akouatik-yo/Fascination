/* La Cathédrale de poche · kc-miroirs.js : les miroirs et l'oculaire (agent A). Contrat : CONTRAT.md §2 et §4.
   Chaque pixel de l'oculaire est ramené par réflexions dans le domaine des miroirs, qui est une partie de la cellule ronde
   (plus grande que lui : les pièces y entrent et en sortent). Montages :
     rosace   2 miroirs à 180°/n, sommet au centre de la cellule, bissectrice vers le bas du tube (là où tombe le verre au départ) ;
              repli angulaire exact, orientations alternées, nombre de reflets k = min(i, 2n − i).
     triangle 3 miroirs (60·60·60, 90·45·45, 90·60·30), centre du cercle inscrit au centre de la cellule, un côté en bas ;
              repli par réflexions successives sur le côté le plus dépassé (pavage continu).
     carre    4 miroirs : papier peint (repli en dents de scie sur x et y).
     cone     bout conique : une boule à facettes qui flotte sur le noir. Sous le cône, le triangle 60·60·60 (projection
              gnomonique de la sphère vue de face : les facettes rapetissent et s'assombrissent vers le bord de la boule).
   Perte par réflexion appliquée en lumière linéaire (avant le développement) ; joints : filet sombre très fin, de largeur
   constante en pixels, effacé près du centre (pas d'étoile grise) ; développement : luminance compressée, teinte gardée,
   hautes lumières qui blanchissent doucement ; tramage d'un demi-niveau contre les marches dans les noirs. */
(function () {
  'use strict';
  const KC = (window.KC = window.KC || {});
  const TAU = Math.PI * 2, THB = -Math.PI / 2;

  /* ---------- géométrie des montages ---------- */
  const ECH = { rosace: 0.76, triangle: 1.3, carre: 1.2, cone: 1 }; // unités de cellule par rayon d'image (zoom 1)
  const R_TRI = 0.58, A_CARRE = 0.4, R_BOULE = 0.93, K_CONE = 0.36;

  function triangle(angles) {
    const [A, B, C] = angles.map((x) => (x * Math.PI) / 180);
    // côté AB en bas (horizontal), C en haut
    const c = 1, b = Math.sin(B) / Math.sin(C), P = [[0, 0], [c, 0], [b * Math.cos(A), b * Math.sin(A)]];
    const la = Math.sin(A), lb = Math.sin(B), lc = Math.sin(C), s = la + lb + lc; // cercle inscrit : barycentre pondéré par les côtés opposés
    const I = [(la * P[0][0] + lb * P[1][0] + lc * P[2][0]) / s, (la * P[0][1] + lb * P[1][1] + lc * P[2][1]) / s];
    let m = 0; for (const q of P) m = Math.max(m, Math.hypot(q[0] - I[0], q[1] - I[1]));
    const k = R_TRI / m, S = P.map((q) => [(q[0] - I[0]) * k, (q[1] - I[1]) * k]);
    const plans = [0, 1, 2].map((i) => {
      const a = S[i], bb = S[(i + 1) % 3]; let nx = bb[1] - a[1], ny = a[0] - bb[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      let cc = nx * a[0] + ny * a[1]; if (cc < 0) { nx = -nx; ny = -ny; cc = -cc; } // normale sortante (le centre est dedans)
      return [nx, ny, cc];
    });
    return { sommets: S, plans };
  }
  const CARRE = [[1, 0, A_CARRE], [0, 1, A_CARRE], [-1, 0, A_CARRE], [0, -1, A_CARRE]];
  const T60 = triangle([60, 60, 60]);
  const cache = new Map();
  function geo(m) {
    m = m || (KC.montage ? KC.montage() : { id: 'd30', type: 'rosace', n: 6 });
    if (cache.has(m.id)) return cache.get(m.id);
    let g;
    if (m.type === 'rosace') g = { type: 0, n: m.n || 6, K: ECH.rosace, plans: [] };
    else if (m.type === 'triangle') { const t = triangle(m.angles || [60, 60, 60]); g = { type: 1, K: ECH.triangle, plans: t.plans, sommets: t.sommets }; }
    else if (m.type === 'carre') g = { type: 2, K: ECH.carre, plans: CARRE, sommets: [[A_CARRE, A_CARRE], [-A_CARRE, A_CARRE], [-A_CARRE, -A_CARRE], [A_CARRE, -A_CARRE]] };
    else g = { type: 3, K: ECH.cone, plans: T60.plans, sommets: T60.sommets, n: 6 };
    g.m = m; cache.set(m.id, g);
    return g;
  }

  /* ---------- repli (JS, identique au GLSL) : image → cellule, avec la matrice linéaire (pour suivre un doigt) ---------- */
  function plierPlans(x, y, plans) {
    let k = 0, m00 = 1, m01 = 0, m10 = 0, m11 = 1;
    for (let it = 0; it < 64; it++) {
      let best = 1e-7, bi = -1;
      for (let j = 0; j < plans.length; j++) { const d = x * plans[j][0] + y * plans[j][1] - plans[j][2]; if (d > best) { best = d; bi = j; } }
      if (bi < 0) break;
      const [nx, ny] = plans[bi]; x -= 2 * best * nx; y -= 2 * best * ny; k++;
      const r00 = 1 - 2 * nx * nx, r01 = -2 * nx * ny, r11 = 1 - 2 * ny * ny;
      const a = r00 * m00 + r01 * m10, b = r00 * m01 + r01 * m11, c = r01 * m00 + r11 * m10, d = r01 * m01 + r11 * m11;
      m00 = a; m01 = b; m10 = c; m11 = d;
    }
    return [x, y, k, m00, m01, m10, m11];
  }
  function replier(px, py, montage) {
    const g = geo(montage);
    if (g.type === 3) {
      const rho = Math.hypot(px, py) / R_BOULE;
      if (rho >= 1) return [0, 0, 99, 1, 0, 0, 1];
      const z = Math.sqrt(1 - rho * rho), s = K_CONE / (R_BOULE * Math.max(z, 0.04));
      return plierPlans(px * s, py * s, g.plans);
    }
    let x = px * g.K, y = py * g.K;
    if (g.type === 0) {
      const w = Math.PI / g.n, r = Math.hypot(x, y), th = Math.atan2(y, x) - (THB - w * 0.5);
      const i = Math.floor(th / w); let t = th - i * w; const impair = ((i % 2) + 2) % 2 === 1;
      if (impair) t = w - t;
      const mm = ((i % (2 * g.n)) + 2 * g.n) % (2 * g.n), k = Math.min(mm, 2 * g.n - mm);
      const a = THB - w * 0.5 + t, cx = r * Math.cos(a), cy = r * Math.sin(a);
      // matrice : rotation (pair) ou réflexion (impair) qui envoie le point de l'image sur la cellule
      const phi = Math.atan2(y, x);
      let m00, m01, m10, m11;
      if (!impair) { const d = a - phi, c = Math.cos(d), s = Math.sin(d); m00 = c; m01 = -s; m10 = s; m11 = c; }
      else { const d = a + phi, c = Math.cos(d), s = Math.sin(d); m00 = c; m01 = s; m10 = s; m11 = -c; }
      return [cx, cy, k, m00, m01, m10, m11];
    }
    return plierPlans(x, y, g.plans);
  }
  /* copies d'un point de la cellule (repère image, avant rotation) jusqu'au rayon rmax : « toucher un reflet désigne l'original » */
  function copies(cx, cy, rmax, montage) {
    const g = geo(montage), out = [];
    rmax = rmax || 1.2;
    if (g.type === 0) {
      const w = Math.PI / g.n, r = Math.hypot(cx, cy), t = Math.atan2(cy, cx) - (THB - w * 0.5);
      for (let i = 0; i < 2 * g.n; i++) { const a = THB - w * 0.5 + i * w + (i % 2 ? w - t : t); out.push([(r * Math.cos(a)) / g.K, (r * Math.sin(a)) / g.K]); }
      return out;
    }
    if (g.type === 3) return out;
    // orbite par réflexions successives (largeur d'abord)
    const vus = new Set(), file = [[cx, cy]];
    const cle = (x, y) => Math.round(x * 2000) + ',' + Math.round(y * 2000);
    vus.add(cle(cx, cy));
    while (file.length && out.length < 400) {
      const [x, y] = file.shift();
      out.push([x / g.K, y / g.K]);
      for (const [nx, ny, c] of g.plans) {
        // réfléchir le point par rapport au miroir de chaque copie : on travaille sur les copies des miroirs aussi
        const d = x * nx + y * ny - c, X = x - 2 * d * nx, Y = y - 2 * d * ny;
        if (Math.hypot(X, Y) / g.K > rmax + 0.6) continue;
        const k = cle(X, Y); if (vus.has(k)) continue; vus.add(k); file.push([X, Y]);
      }
    }
    return out.filter(([x, y]) => Math.hypot(x, y) <= rmax);
  }

  /* ---------- GLSL partagé (B s'en sert pour le vitrail) ---------- */
  const GLSL = `
uniform int uKcType, uKcN;
uniform float uKcK, uKcE;
uniform vec3 uKcP[4];
uniform int uKcNP;
const float KC_THB = -1.5707963268;
vec3 kcPlans(vec2 q){
  float k = 0.;
  for (int it = 0; it < 64; it++){
    float best = 1e-7; int bi = -1;
    for (int j = 0; j < 4; j++){ if (j >= uKcNP) break; float d = dot(q, uKcP[j].xy) - uKcP[j].z; if (d > best){ best = d; bi = j; } }
    if (bi < 0) break;
    vec2 n = bi == 0 ? uKcP[0].xy : bi == 1 ? uKcP[1].xy : bi == 2 ? uKcP[2].xy : uKcP[3].xy;
    q -= 2. * best * n; k += 1.;
  }
  return vec3(q, k);
}
/* image (lunette de rayon 1, avant rotation) → (x, y) dans la cellule, z = nombre de reflets (99 : hors de la boule du cône) */
vec3 kcPlier(vec2 p){
  if (uKcType == 3){
    float rho = length(p) / ${R_BOULE.toFixed(4)};
    if (rho >= 1.) return vec3(0., 0., 99.);
    float z = sqrt(1. - rho * rho);
    return kcPlans(p * (${K_CONE.toFixed(4)} / (${R_BOULE.toFixed(4)} * max(z, .04))));
  }
  vec2 q = p * uKcK;
  if (uKcType == 0){
    float n = float(uKcN), w = 3.14159265359 / n, r = length(q);
    float th = atan(q.y, q.x) - (KC_THB - w * .5);
    float i = floor(th / w), t = th - i * w;
    if (mod(i, 2.) > .5) t = w - t;
    float m = mod(i, 2. * n);
    float a = KC_THB - w * .5 + t;
    return vec3(r * cos(a), r * sin(a), min(m, 2. * n - m));
  }
  return kcPlans(q);
}
/* distance (unités de cellule) d'un point déjà replié au miroir le plus proche */
float kcJoint(vec2 c){
  if (uKcType == 0){
    float w = 3.14159265359 / float(uKcN), t = atan(c.y, c.x) - (KC_THB - w * .5);
    return length(c) * sin(clamp(min(t, w - t), 0., 1.5));
  }
  float d = 1e3;
  for (int j = 0; j < 4; j++){ if (j >= uKcNP) break; d = min(d, uKcP[j].z - dot(c, uKcP[j].xy)); }
  return d;
}
/* coordonnée de texture de la chambre (KC.cellule.texture couvre [-E, E]²) */
vec2 kcUV(vec2 c){ return c / (2. * uKcE) + .5; }
`;

  /* ---------- programme de l'oculaire ---------- */
  const VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1)) - 1.; gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
precision highp int;
${GLSL}
uniform sampler2D uT;
uniform vec4 uVue;      // cx, cy, R, rd (px de la cible, origine en bas à gauche)
uniform float uRot, uPerte, uPxCell, uExpo;
uniform int uSortie;    // 0 : image développée (sRGB) ; 1 : lumière linéaire (le halo est ajouté ensuite)
out vec4 o;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 developper(vec3 c){
  c *= uExpo;
  float L = dot(c, vec3(.2126, .7152, .0722));
  float Lt = L * (1. + L / 9.) / (1. + L);              // Reinhard étendu (blanc à 3) sur la luminance : la teinte reste
  c *= L > 1e-6 ? Lt / L : 0.;
  float m = max(c.r, max(c.g, c.b));
  if (m > 1.) { float k = clamp((m - 1.) / (m + .6), 0., 1.); c = mix(c / m, vec3(1.), k); }  // trop vif : blanchit sans virer
  return c;
}
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
  vec2 f = gl_FragCoord.xy, d = f - uVue.xy;
  if (uVue.w > 0. && length(d) >= uVue.w + .5){ o = vec4(0.); return; }   // hors de la lunette : rien à calculer
  float cs = cos(uRot), sn = sin(uRot);
  vec2 p = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / uVue.z;   // écran = image tournée de uRot
  vec3 c = kcPlier(p);
  vec3 col = vec3(0.);
  if (c.z < 98.5 && dot(c.xy, c.xy) < 1.){
    col = texture(uT, kcUV(c.xy)).rgb * pow(max(1. - uPerte, 0.), c.z);
    // joint : filet de ~0,7 px, absent tout près du centre
    float dj = kcJoint(c.xy) * uPxCell;
    float fil = exp(-dj * dj / .55) * smoothstep(2.5, 9., length(d));
    col *= 1. - .2 * fil;
    if (uKcType == 3){ // la boule : bord assombri, reflet de fenêtre
      float rho = length(p) / ${R_BOULE.toFixed(4)}, z = sqrt(max(1. - rho * rho, 0.));
      col *= .25 + .75 * pow(z, .6);
      vec3 n = vec3(p / ${R_BOULE.toFixed(4)}, z), h = normalize(vec3(-.35, .45, 1.) + vec3(0, 0, 1));
      col += vec3(1., .93, .8) * pow(max(dot(n, h), 0.), 90.) * .9;
      col *= smoothstep(1., .985, rho);
    }
  }
  float a = 1.;
  if (uVue.w > 0.) a = clamp(uVue.w - length(d) + .5, 0., 1.);
  if (uSortie == 1){ o = vec4(col * a, a); return; }
  col = developper(col);
  col += (hash(f) - .5) / 255.;
  o = vec4(srgb(col) * a, a);
}`;
  /* halo : réduction ÷4, flou gaussien séparable (9 prises en 5 lectures), deux rayons */
  const FS_REDUIRE = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uPas; out vec4 o;
void main(){ vec2 uv = gl_FragCoord.xy * uPas * 4.;
  o = .25 * (texture(uT, uv + uPas * vec2(-1., -1.)) + texture(uT, uv + uPas * vec2(1., -1.)) + texture(uT, uv + uPas * vec2(-1., 1.)) + texture(uT, uv + uPas * vec2(1., 1.)));
  o.rgb = max(o.rgb - .05, 0.);  // seules les lumières franches débordent
}`;
  const FS_FLOU = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uDir, uTaille; out vec4 o;
void main(){ vec2 uv = gl_FragCoord.xy / uTaille;
  vec3 c = texture(uT, uv).rgb * .2270;
  c += (texture(uT, uv + uDir * 1.3846).rgb + texture(uT, uv - uDir * 1.3846).rgb) * .3162;
  c += (texture(uT, uv + uDir * 3.2308).rgb + texture(uT, uv - uDir * 3.2308).rgb) * .0703;
  o = vec4(c, 1.);
}`;
  const FS_FINAL = `#version 300 es
precision highp float;
uniform sampler2D uT, uB1, uB2; uniform vec2 uTaille; uniform float uK1, uK2, uExpo; out vec4 o;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 developper(vec3 c){
  c *= uExpo;
  float L = dot(c, vec3(.2126, .7152, .0722)), Lt = L * (1. + L / 9.) / (1. + L);
  c *= L > 1e-6 ? Lt / L : 0.;
  float m = max(c.r, max(c.g, c.b)); if (m > 1.) { float k = clamp((m - 1.) / (m + .6), 0., 1.); c = mix(c / m, vec3(1.), k); }
  return c;
}
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
  vec2 uv = gl_FragCoord.xy / uTaille;
  vec4 b = texture(uT, uv);
  if (b.a == 0.){ o = vec4(0.); return; }   // hors de la lunette
  vec3 col = b.rgb + texture(uB1, uv).rgb * uK1 + texture(uB2, uv).rgb * uK2;
  col = developper(col) + (hash(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(srgb(col) * b.a, b.a);   // hors de la lunette : noir, alpha 0 (le halo ne déborde pas sur le laiton)
}`;

  let gl = null, prog = null, loc = {}, halo = null, HDR = false;
  const P2 = {};
  const programme = (g, fs) => KC.programme(g, VS, fs, 'miroirs');

  function prog2(fs) {
    const p = programme(gl, fs), u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function cibleF(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok ? { t, fbo } : null;
  }
  function preparerHalo(W, H) {
    if (halo && halo.W === W && halo.H === H) return true;
    if (halo) for (const k of ['F', 'A', 'B', 'C', 'D']) if (halo[k]) { gl.deleteTexture(halo[k].t); gl.deleteFramebuffer(halo[k].fbo); }
    if (!P2.final) { P2.reduire = prog2(FS_REDUIRE); P2.flou = prog2(FS_FLOU); P2.final = prog2(FS_FINAL); }
    const w4 = Math.max(1, Math.ceil(W / 4)), h4 = Math.max(1, Math.ceil(H / 4)), w16 = Math.max(1, Math.ceil(w4 / 4)), h16 = Math.max(1, Math.ceil(h4 / 4));
    halo = { W, H, w4, h4, w16, h16, F: cibleF(W, H), A: cibleF(w4, h4), B: cibleF(w4, h4), C: cibleF(w16, h16), D: cibleF(w16, h16) };
    if (!halo.F || !halo.A || !halo.B || !halo.C || !halo.D) { HDR = false; return false; }
    return true;
  }

  const M = (KC.miroirs = {
    glsl: GLSL, replier: (x, y) => replier(x, y), copies: (x, y, r) => copies(x, y, r), geo,
    echelle: () => geo().K,
    rayonBoule: R_BOULE,
    sources: () => [FS, FS_REDUIRE, FS_FLOU, FS_FINAL].map((f) => [VS, f, 'miroirs']),
    init(g) { gl = g; prog = null; halo = null; HDR = !!gl.getExtension('EXT_color_buffer_float'); for (const k in P2) delete P2[k]; },
    halo: true,
    uniformes(p) {
      const gg = geo(), u = (n) => gl.getUniformLocation(p, n);
      gl.uniform1i(u('uKcType'), gg.type); gl.uniform1i(u('uKcN'), gg.n || 6); gl.uniform1f(u('uKcK'), gg.K);
      gl.uniform1f(u('uKcE'), KC.cellule && KC.cellule.etendue ? KC.cellule.etendue : 1);
      const a = new Float32Array(12); gg.plans.forEach((q, i) => a.set(q, i * 3));
      gl.uniform3fv(u('uKcP'), a); gl.uniform1i(u('uKcNP'), gg.plans.length);
    },
    /* partie de la cellule vue par les miroirs (repère cellule), pour « Ouvrir » */
    domaine() {
      const g = geo();
      if (g.type === 0) {
        const w = Math.PI / g.n, R = Math.min(1, g.K * 1.0), pts = [[0, 0]];
        for (let i = 0; i <= 12; i++) { const a = THB - w / 2 + (i / 12) * w; pts.push([R * Math.cos(a), R * Math.sin(a)]); }
        return pts;
      }
      return g.sommets.map((s) => s.slice());
    },
    /* étendue de cellule nécessaire pour une vue (unités de cellule), et densité (px de cible par unité de cellule) */
    besoin(vue, w, h) {
      const g = geo();
      let rvis;
      if (vue.rd > 0) rvis = vue.rd / vue.R;
      else { const dx = Math.max(vue.cx, w - vue.cx), dy = Math.max(vue.cy, h - vue.cy); rvis = Math.hypot(dx, dy) / vue.R; }
      if (g.type === 0) return { E: Math.min(1, g.K * rvis), px: vue.R / g.K };
      if (g.type === 3) return { E: R_TRI, px: (vue.R / K_CONE) * R_BOULE * 1.4 };
      let m = 0; for (const s of g.sommets) m = Math.max(m, Math.hypot(s[0], s[1]));
      return { E: m, px: vue.R / g.K };
    },
    dessiner(cible, vue) {
      if (!gl) return;
      // seul le carré de la lunette est peint ; le reste, noir et transparent, est simplement effacé
      const carre = () => {
        if (!(vue.rd > 0)) return;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        const x = Math.max(0, Math.floor(vue.cx - vue.rd - 2)), y = Math.max(0, Math.floor(vue.cy - vue.rd - 2));
        gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.ceil(vue.cx + vue.rd + 2) - x, Math.ceil(vue.cy + vue.rd + 2) - y);
      };
      if (!prog) {
        prog = programme(gl, FS);
        for (const n of ['uT', 'uVue', 'uRot', 'uPerte', 'uPxCell', 'uExpo', 'uSortie']) loc[n] = gl.getUniformLocation(prog, n);
      }
      const W = cible ? cible.w : KC.vue.w, H = cible ? cible.h : KC.vue.h;
      const jour = KC.etat && KC.etat.fond === 'jour';
      const avecHalo = M.halo && HDR && W > 32 && H > 32 && preparerHalo(W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, avecHalo ? halo.F.fbo : cible ? cible.fbo : null);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
      carre();
      gl.useProgram(prog); gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, KC.cellule && KC.cellule.texture ? KC.cellule.texture() : null);
      gl.uniform1i(loc.uT, 0);
      gl.uniform4f(loc.uVue, vue.cx, vue.cy, vue.R, vue.rd || 0);
      gl.uniform1f(loc.uRot, vue.rot || 0);
      gl.uniform1f(loc.uPerte, (KC.etat && KC.etat.perte) || 0);
      gl.uniform1f(loc.uPxCell, vue.R / geo().K);
      gl.uniform1f(loc.uExpo, (KC.cellule && KC.cellule.echelleTexture) || 1);
      gl.uniform1i(loc.uSortie, avecHalo ? 1 : 0);
      M.uniformes(prog);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      if (!avecHalo) return;
      // halo : ÷4 puis flou (deux fois), ÷8 puis flou ; assemblage, développement
      const passe = (pr, fbo, w, h, tex, set) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); gl.useProgram(pr.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pr.u.uT, 0);
        set(pr.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const h = halo;
      passe(P2.reduire, h.A.fbo, h.w4, h.h4, h.F.t, (u) => gl.uniform2f(u.uPas, 1 / W, 1 / H));
      for (let i = 0; i < 2; i++) {
        passe(P2.flou, h.B.fbo, h.w4, h.h4, h.A.t, (u) => { gl.uniform2f(u.uDir, 1 / h.w4, 0); gl.uniform2f(u.uTaille, h.w4, h.h4); });
        passe(P2.flou, h.A.fbo, h.w4, h.h4, h.B.t, (u) => { gl.uniform2f(u.uDir, 0, 1 / h.h4); gl.uniform2f(u.uTaille, h.w4, h.h4); });
      }
      passe(P2.reduire, h.C.fbo, h.w16, h.h16, h.A.t, (u) => gl.uniform2f(u.uPas, 1 / h.w4, 1 / h.h4));
      passe(P2.flou, h.D.fbo, h.w16, h.h16, h.C.t, (u) => { gl.uniform2f(u.uDir, 1 / h.w16, 0); gl.uniform2f(u.uTaille, h.w16, h.h16); });
      passe(P2.flou, h.C.fbo, h.w16, h.h16, h.D.t, (u) => { gl.uniform2f(u.uDir, 0, 1 / h.h16); gl.uniform2f(u.uTaille, h.w16, h.h16); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.fbo : null); gl.viewport(0, 0, W, H);
      const pf = P2.final; gl.useProgram(pf.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, h.F.t); gl.uniform1i(pf.u.uT, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, h.A.t); gl.uniform1i(pf.u.uB1, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, h.C.t); gl.uniform1i(pf.u.uB2, 2);
      gl.uniform2f(pf.u.uTaille, W, H);
      gl.uniform1f(pf.u.uK1, jour ? 0.05 : 0.2); gl.uniform1f(pf.u.uK2, jour ? 0.04 : 0.16);
      gl.uniform1f(pf.u.uExpo, 1);
      carre();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0);
    }
  });
})();
