/* Les lucioles — le ver luisant du chemin (Lampyris noctiluca) : tout près, au ras d'un talus, la femelle sans ailes et sa
   lueur verte et fixe ; un mâle presque sans lumière la cherche, hésite, se pose ; la lueur baisse et s'éteint ; puis on
   recule, et d'autres lueurs s'allument une à une le long du chemin. */
'use strict';
var LU = typeof LU !== 'undefined' ? LU : require('./lu-base.js');
(function () {
  const COMMUN = `
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
const vec3 VERT = vec3(0.60, 0.93, 0.16);
uniform float uT, uFondu;
vec3 developper(vec3 c){ c = 1.0 - exp(-c*1.15); c = pow(max(c,0.0), vec3(1.0/2.2)); return c*uFondu + (h21(gl_FragCoord.xy + fract(uT)*71.0) - 0.5)/255.0; }
`;
  const VS_PLEIN = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  /* le sol du gros plan : la photo du talus, nette là où elle est posée, floue derrière */
  const FS_SOL = COMMUN + `
uniform sampler2D uA; uniform vec4 uVue; uniform vec2 uRes; uniform vec3 uLampe; out vec4 o;
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 p = uVue.xy + vec2(st.x, 1.0-st.y)*uVue.zw;
  vec2 uv = (vec2(40.0, 440.0) + p*vec2(0.52, 0.55))/vec2(1536.0, 1024.0);
  float net = smoothstep(430.0, 690.0, p.y)*(1.0 - 0.6*smoothstep(860.0, 1000.0, p.y));
  float lod = mix(4.6, 1.3, net);
  vec4 a = textureLod(uA, uv, lod);
  if (lod > 2.0) a = mix(a, (a + textureLod(uA, uv+vec2(0.006,0.004), lod) + textureLod(uA, uv-vec2(0.006,0.004), lod) + textureLod(uA, uv+vec2(-0.005,0.007), lod))/4.0, smoothstep(2.0, 3.0, lod));
  vec3 alb = pow(a.rgb, vec3(2.2));
  vec2 d = (p - uLampe.xy)*vec2(1.0, 1.45);
  float R = 190.0*(0.82 + 0.45*bruit(p*0.012) + 0.2*bruit(p*0.05));
  float f = uLampe.z/pow(1.0 + dot(d,d)/(R*R), 2.3);
  vec2 g = normalize(uLampe.xy - p + 1e-3);
  vec2 e = vec2(1.6/1536.0, 1.6/1024.0);
  vec2 n = -vec2(textureLod(uA, uv+vec2(e.x,0.), lod).g - textureLod(uA, uv-vec2(e.x,0.), lod).g, textureLod(uA, uv+vec2(0.,e.y), lod).g - textureLod(uA, uv-vec2(0.,e.y), lod).g);
  float relief = clamp(1.0 + 2.2*dot(n, g), 0.35, 1.9);
  vec3 c = alb*vec3(0.0050,0.0105,0.021)*(0.4 + 0.6*net);
  c += mix(alb, vec3(dot(alb, vec3(0.3,0.6,0.1))), 0.45)*VERT*f*relief*1.25;
  /* de loin, la lueur se perd dans les flous */
  c += vec3(0.0010,0.0026,0.0060)*(1.0 - net);
  c *= 1.0 - 0.55*smoothstep(500.0, 950.0, length((p - vec2(800.0, 600.0))*vec2(0.8,1.1)));
  o = vec4(developper(c), 1.0);
}`;
  /* les pièces posées : feuilles, herbes, bêtes */
  const VS_PIECE = `
uniform vec4 uVue, uUv; uniform vec4 uPos; /* pied x,y ; largeur, hauteur */ uniform vec4 uGeo; /* angle, miroir, courbure, ancrage (1 pied, 0.5 centre) */
out vec2 vUv; out vec2 vP;
void main(){
  vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)/8.0); float h = 1.0 - c.y;
  float ang = uGeo.x + uGeo.z*h*h;
  vec2 q = vec2((c.x - 0.5)*uPos.z, (c.y - uGeo.w)*uPos.w); float s = sin(ang), k = cos(ang); q = vec2(k*q.x - s*q.y, s*q.x + k*q.y);
  vec2 p = uPos.xy + q; vP = p;
  vUv = uUv.xy + vec2(uGeo.y > 0.5 ? 1.0 - c.x : c.x, c.y)*uUv.zw;
  vec2 e = (p - uVue.xy)/uVue.zw; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0.0, 1.0);
}`;
  const FS_PIECE = COMMUN + `
uniform sampler2D uA; uniform vec3 uLampe; uniform vec4 uMat; /* profondeur (écart à la lampe), flou, teinte, 2 : la feuille où elle se tient */ uniform vec4 uUv, uGeo;
in vec2 vUv; in vec2 vP; out vec4 o;
void main(){
  vec4 a = texture(uA, vUv, uMat.y); if (a.a < 0.01) discard;
  vec2 ts = vec2(textureSize(uA, 0));
  vec3 alb = pow(a.rgb, vec3(2.2)); float lm = dot(alb, vec3(0.3,0.6,0.1));
  vec2 d = uLampe.xy - vP; float dz = uMat.x;
  float R = 195.0*(0.86 + 0.35*bruit(vP*0.011) + 0.18*bruit(vP*0.05));
  float f = uLampe.z/pow(1.0 + (dot(d,d) + dz*dz)/(R*R), 2.1);
  vec2 g = d/(length(d)+1e-3); vec2 gu = vec2(uGeo.y > 0.5 ? -g.x : g.x, g.y);
  float bord = clamp(a.a - texture(uA, clamp(vUv + gu*3.0/ts, uUv.xy, uUv.xy+uUv.zw), uMat.y).a, 0.0, 1.0);
  vec2 e = vec2(1.5)/ts*(1.0 + uMat.y);
  vec2 n = -vec2(texture(uA, vUv+vec2(e.x,0.), uMat.y).g - texture(uA, vUv-vec2(e.x,0.), uMat.y).g, texture(uA, vUv+vec2(0.,e.y), uMat.y).g - texture(uA, vUv-vec2(0.,e.y), uMat.y).g);
  float relief = clamp(1.0 + 4.0*dot(n, gu), 0.2, 2.6);
  if (uMat.w > 1.5) { vec2 k = vec2(max(uLampe.x - vP.x, 0.0)*0.8, max(vP.y - uLampe.y, 0.0)*1.7); f /= 1.0 + dot(k,k)/(150.0*150.0); }
  float devant = dz < 0.0 ? 0.35 : 1.0;   /* ce qui passe devant la lampe n'en reçoit que le bord */
  vec3 c = alb*vec3(0.0075,0.015,0.031)*uMat.z + lm*vec3(0.001,0.003,0.008);
  c += mix(alb, vec3(lm), 0.35)*VERT*f*relief*2.0*uMat.z*devant + VERT*f*bord*0.20;
  float haut = clamp(a.a - texture(uA, clamp(vUv - vec2(0.0, 3.0/ts.y), uUv.xy, uUv.xy+uUv.zw), uMat.y).a, 0.0, 1.0);
  c += vec3(0.003,0.010,0.028)*haut;
  o = vec4(developper(c)*a.a, a.a);
}`;
  /* une goutte : sombre, un point de lampe vif d'un côté, sa lumière rassemblée de l'autre */
  const FS_GOUTTE = COMMUN + `
uniform vec4 uVue; uniform vec2 uRes; uniform vec3 uLampe; uniform vec3 uG; out vec4 o;
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 p = uVue.xy + vec2(st.x, 1.0-st.y)*uVue.zw;
  vec2 q = (p - uG.xy)/uG.z; q.y *= 1.12; float r = length(q); if (r > 1.0) discard;
  vec2 g = normalize(uLampe.xy - uG.xy);
  float I = uLampe.z/pow(1.0 + dot(uLampe.xy-uG.xy, uLampe.xy-uG.xy)/(230.0*230.0), 2.0);
  float eclat = exp(-dot(q - g*0.52, q - g*0.52)*42.0);
  float fond = exp(-dot(q + g*0.50, q + g*0.50)*7.0);
  float lisere = smoothstep(0.62, 0.98, r)*(0.3 + 0.7*max(dot(q/(r+1e-3), g), 0.0));
  vec3 c = VERT*I*(eclat*2.6 + fond*0.42 + lisere*0.30) + vec3(0.02,0.045,0.09)*exp(-dot(q-vec2(-0.3,-0.55), q-vec2(-0.3,-0.55))*30.0);
  float al = (1.0 - smoothstep(0.90, 1.0, r))*(0.25 + 0.75*clamp(eclat*2.0+fond+lisere, 0.0, 1.0));
  o = vec4(developper(c)*al, al);
}`;
  /* le chemin entier */
  const FS_CHEMIN = COMMUN + `
uniform sampler2D uA; uniform vec4 uVue; uniform vec2 uRes; uniform vec4 uL[14]; uniform float uLant, uAlpha; out vec4 o;
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 p = uVue.xy + vec2(st.x, 1.0-st.y)*uVue.zw; vec2 uv = p/vec2(1536.0, 1024.0);
  vec4 a = texture(uA, uv, -0.3);
  vec3 alb = pow(a.rgb, vec3(2.2)); float lm = dot(alb, vec3(0.3,0.6,0.1));
  vec2 e = vec2(1.6/1536.0, 1.6/1024.0);
  vec2 n = -vec2(texture(uA, uv+vec2(e.x,0.)).g - texture(uA, uv-vec2(e.x,0.)).g, texture(uA, uv+vec2(0.,e.y)).g - texture(uA, uv-vec2(0.,e.y)).g);
  /* la nuit sous les arbres : presque noir, un peu plus clair vers le ciel */
  float loin = exp(-length((p - vec2(720.0, 500.0))*vec2(1.0,1.5))/200.0);
  vec3 c = mix(alb, vec3(lm), 0.5)*vec3(0.0065,0.015,0.031)*(1.0 + 0.8*smoothstep(600.0, 1024.0, p.y)) + vec3(0.0012,0.0034,0.0075)*loin;
  c += lm*vec3(0.002,0.006,0.016)*max(-n.y*5.0, 0.0);
  float irr = 0.72 + 0.62*bruit(p*0.018) + 0.3*bruit(p*0.07);
  for (int i=0;i<14;i++){ vec4 l = uL[i]; if (l.w <= 0.001) continue;
    vec2 d = (p - l.xy)*vec2(1.0, 1.75); float R = l.z*irr; float q = dot(d,d)/(R*R); if (q > 30.0) continue;
    float f = l.w/pow(1.0 + q, 2.2);
    vec2 g = normalize(l.xy - p + 1e-3);
    c += mix(alb, vec3(lm), 0.4)*VERT*f*clamp(1.0 + 5.0*dot(n, g), 0.15, 2.8)*1.6 + VERT*f*f*0.004; }
  /* la lanterne du chemin, quand on l'allume */
  if (uLant > 0.001) { vec2 d = (p - vec2(535.0, 165.0)); float q = dot(d,d*vec2(1.0,0.8));
    c += (alb + 0.006)*vec3(1.0,0.56,0.20)*uLant*(1.1/pow(1.0 + q/36000.0, 1.6) + 0.30/(1.0 + pow(length((p - vec2(520.0, 620.0))*vec2(1.0,1.7))/230.0, 4.0)));
    float verre = (1.0 - smoothstep(17.0, 27.0, abs(p.x - 535.0)))*(1.0 - smoothstep(22.0, 30.0, abs(p.y - 165.0)));
    c += vec3(1.0,0.60,0.22)*uLant*verre*(0.25 + 2.4*smoothstep(0.1, 0.5, lm)) + vec3(1.0,0.5,0.15)*uLant*0.05*exp(-length(d)/55.0); }
  if (a.a < 0.99) { vec3 ciel = vec3(0.010,0.030,0.085);
    vec2 k = floor(p/6.0); float r = h21(k); if (r > 0.9){ vec2 dd = p - (k + 0.2 + 0.6*vec2(h21(k+3.1), h21(k+7.7)))*6.0; ciel += vec3(0.7,0.8,1.0)*exp(-dot(dd,dd)*1.4)*(0.05 + 0.7*pow(h21(k+1.3), 5.0)); }
    c = mix(ciel, c, a.a); }
  c *= 1.0 - 0.45*smoothstep(520.0, 900.0, length((p - vec2(760.0, 620.0))*vec2(0.85,1.15)));
  o = vec4(developper(c), uAlpha);
}`;
  const VS_POINT = `
uniform vec4 uVue, uP; out vec2 vq;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vq = c; vec2 p = uP.xy + c*uP.z; vec2 e = (p-uVue.xy)/uVue.zw; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_POINT = `uniform vec4 uC; in vec2 vq; out vec4 o;
void main(){ float r = length(vq); if (r >= 1.0) discard; float coeur = 1.0 - smoothstep(0.08, 0.22, r); float halo = exp(-r*r*14.0)*0.55 + exp(-r*4.5)*0.12;
  vec3 c = vec3(0.64,0.98,0.20); o = vec4((mix(c, vec3(0.95,1.0,0.78), 0.8)*coeur*uC.y + c*halo*(1.0-r))*uC.x, 1.0); }`;

  /* l'ombre d'une bête : une tache douce, plus sombre sous le ventre */
  const VS_OMBRE = `
uniform vec4 uVue, uP; out vec2 vq;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vq = c; vec2 e = (uP.xy + c*uP.zw - uVue.xy)/uVue.zw; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_OMBRE = `uniform float uA; in vec2 vq; out vec4 o; void main(){ float q = 1.0 - dot(vq, vq); if (q <= 0.0) discard; o = vec4(0.0, 0.0, 0.0, uA*q*q*(3.0 - 2.0*q)); }`;

  /* les femelles le long du chemin : x, y (repère photo), rayon éclairé, taille du point */
  const LOIN = [[398, 668, 34, 36], [566, 598, 20, 23], [905, 634, 27, 29], [655, 558, 13, 15], [1262, 668, 34, 36], [800, 578, 15, 17], [462, 574, 18, 21], [1012, 596, 22, 25], [618, 560, 11, 12], [236, 606, 28, 30], [1120, 652, 27, 28], [752, 556, 9, 10], [318, 512, 22, 24]];
  /* le vol du mâle : instant, x, y (repère du gros plan). Il suit ce fil de loin, avec son élan, ses écarts et ses hésitations. */
  const VOL = [[5, 1800, 150], [7.2, 1330, 300], [8.6, 1180, 250], [9.7, 1000, 330], [10.6, 960, 260], [12, 640, 270], [13.4, 350, 400], [14.4, 300, 300], [15.2, 420, 235], [16.4, 700, 300], [17.4, 760, 390], [18.2, 890, 330], [19.4, 1130, 400], [20.4, 1010, 480], [21.2, 1090, 420], [22.2, 1030, 500], [23.2, 1066, 540], [23.6, 1068, 560]];
  const cat = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  const M = [0, 0];
  function fil(tm) {
    let i = 0; while (i < VOL.length - 2 && tm > VOL[i + 1][0]) i++;
    const a = VOL[i > 0 ? i - 1 : 0], b = VOL[i], c = VOL[i + 1], d = VOL[i + 2 < VOL.length ? i + 2 : VOL.length - 1], u = LU.borne((tm - b[0]) / (c[0] - b[0]), 0, 1);
    M[0] = cat(a[1], b[1], c[1], d[1], u); M[1] = 335 + (cat(a[2], b[2], c[2], d[2], u) - 150) * 0.62; return M;   /* sur un écran large, il reste dans l'image */
  }
  /* le dessus de la feuille ; les pattes de l'autre côté posent un peu plus haut */
  const sol = (x, i) => 716 + 0.02 * (x - 720) + (x > 930 ? 0.0011 * (x - 930) * (x - 930) : 0) - (i > 2 ? 9 : -5) + 1.6 * Math.sin(x * 0.05);
  /* le mâle : il vole en se laissant porter, tombe près d'elle, referme ses ailes, et vient à pied */
  function creerMale() {
    const m = new LU.Luciole({ graine: 9, k: 0.66, lampyre: true }), r = LU.graine(41); let etat = 'loin', te = 0, ty = 0, but = 0, arret = 0, choc = 0, vc = 0, cap = 1, effroi = 0;
    const H = 66 * m.k;
    m.remettre = () => { etat = 'loin'; te = 0; m.x = VOL[0][1]; m.y = VOL[0][2]; m.vx = -160; m.vy = 0; m.vol = 1; m.ouvert = 1; m.ailes = 1; m.dir = cap = -1; m.pi = 0.5; m.rentre = 0; m.tete = 0; m.courbe = 0; m.palpe = 0; choc = vc = 0; arret = 0; effroi = 0; m.pattes.pret = false; };
    m.pasMale = (dt, tm, pose, femelle, doigts) => {
      te += dt; const t = m.t, on = LU.onde;
      if (tm < 5) { m.etat = etat; return; }
      if (etat === 'loin') { etat = 'vol'; te = 0; }
      let peur = 0; for (const d of doigts.values()) { const dx = m.x - d.x, dy = m.y - d.y, q = Math.hypot(dx, dy); if (q < 190) { peur = 1; if (etat === 'vol') { m.vx += dx / q * (190 - q) * 22 * dt; m.vy += dy / q * (190 - q) * 22 * dt; } } }
      effroi += (peur - effroi) * Math.min(1, dt * (peur ? 6 : 0.9));
      if (etat === 'vol') {
        const g = fil(tm + 0.25), w = 3.4; let ax = (g[0] - m.x) * w * w - 2 * 0.62 * w * m.vx + 520 * on(t * 0.8, 61) + 420 * on(t * 2.3, 62), ay = (g[1] - m.y) * w * w - 2 * 0.62 * w * m.vy + 420 * on(t * 0.9, 63) + 460 * on(t * 2.6, 64);
        const l = Math.hypot(ax, ay); if (l > 2600) { ax *= 2600 / l; ay *= 2600 / l; }
        m.vx += ax * dt; m.vy += ay * dt; m.x += m.vx * dt; m.y += m.vy * dt;
        if (Math.abs(m.vx) > 34) cap = Math.sign(m.vx); else if (tm > 21) cap = -1;
        m.dir += LU.borne(cap * 1.02 - m.dir, -dt * 7, dt * 7); m.dir = LU.borne(m.dir, -1, 1);
        const p = 0.66 - 0.0011 * Math.abs(m.vx) - 0.0006 * m.vy + 0.10 * on(t * 1.4, 65); m.pi += (p - m.pi) * Math.min(1, dt * 5);
        m.courbe += (0.25 + 0.3 * on(t * 0.8, 66) - m.courbe) * Math.min(1, dt * 3);
        if (pose > 0) { etat = 'chute'; te = 0; }
      } else if (etat === 'chute') {
        /* il coupe tout et se laisse tomber */
        m.vy += 1500 * dt; m.vx *= 1 - dt * 3; m.vx += (femelle.x + 372 - m.x) * 5 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.dir += LU.borne(-1 - m.dir, -dt * 7, dt * 7); m.pi += (0.30 - m.pi) * Math.min(1, dt * 7); m.ailes = Math.max(0.55, m.ailes - dt * 1.5);
        const y = sol(m.x, 0) - H; if (m.y >= y) { m.y = y; vc = Math.min(130, m.vy * 0.34); m.vol = 0; m.vx = 0; m.dir = -1; etat = 'pose'; te = 0; m.pattes.pret = false; if (LU.sons && LU.sons.feuilles) LU.sons.feuilles(0.6); }
      } else {
        m.vol = 0;
        /* le choc s'amortit dans les pattes */
        vc += (-choc * 420 - vc * 17) * dt; choc += vc * dt;
        /* les ailes rentrent en deux fois, puis les élytres se referment dessus */
        const f = LU.lisse(0.12, 0.55, te) - 0.35 * Math.exp(-Math.pow((te - 0.80) / 0.13, 2)); m.ailes = LU.borne(0.55 * (1 - f), 0, 1); m.ouvert = LU.borne(1 - LU.lisse(0.75, 1.35, te) + 0.10 * Math.exp(-Math.pow((te - 1.55) / 0.10, 2)), 0, 1);
        arret -= dt; const cible = femelle.queue[0] + 92, reste = m.x - cible;
        if (te > 1.9 && arret < 0) { if (but) { but = 0; arret = 0.35 + r() * 0.9; m.palpe = r() < 0.75 ? 1 : 0; } else { but = 1; arret = 0.5 + r() * 0.9; m.palpe = 0; } }
        const v = but && effroi < 0.3 ? -LU.borne(reste * 1.6, -26, 58) * (0.75 + 0.5 * on(t * 2.7, 67)) : 0; m.vx += (v - m.vx) * Math.min(1, dt * 9); if (Math.abs(reste) < 3 && Math.abs(m.vx) < 5) m.vx = 0;
        if (Math.abs(reste) < 14) m.vers = 1;
        m.x += m.vx * dt; m.y = sol(m.x, 0) - H + choc + 1.1 * Math.sin(t * 17) * Math.min(1, Math.abs(m.vx) / 40);
        m.pi += (0.13 + 0.05 * on(t * 1.1, 68) + (m.palpe ? 0.05 : 0) - choc * 0.004 - m.pi) * Math.min(1, dt * 6); m.rentre += ((effroi > 0.3 ? 0.9 : 0.15 + 0.15 * on(t * 0.7, 69)) - m.rentre) * Math.min(1, dt * 6); m.tete += (0.22 * on(t * 1.3, 70) - m.tete) * Math.min(1, dt * 5); m.courbe += (0.12 * on(t * 1.0, 71) - 0.06 - m.courbe) * Math.min(1, dt * 3);
      }
      m.etat = etat; m.pas(dt, sol);
    };
    m.remettre(); return m;
  }

  LU.lieux.chemin = {
    titre: 'Le chemin',
    * creer(N, T) {
      const gl = N.gl;
      const P = { sol: LU.programme(gl, VS_PLEIN, FS_SOL), piece: LU.programme(gl, VS_PIECE, FS_PIECE), goutte: LU.programme(gl, VS_PLEIN, FS_GOUTTE), chemin: LU.programme(gl, VS_PLEIN, FS_CHEMIN), point: LU.programme(gl, VS_POINT, FS_POINT), ombre: LU.programme(gl, VS_OMBRE, FS_OMBRE) };
      yield;
      const B = N.betes;
      const vao = gl.createVertexArray();
      /* cellules des planches : herbes 1280 x 853 (5 colonnes), proche 1536 x 1024 */
      const H = (col, rang) => { const V = [[2, 330], [345, 653], [672, 1004]][rang]; return [col * 0.2 + 0.006, V[0] / 1024, 0.188, (V[1] - V[0]) / 1024]; };
      const FEUILLE = [83 / 1536, 5 / 1024, 663 / 1536, 501 / 1024], ROSEE = [803 / 1536, 24 / 1024, 385 / 1536, 478 / 1024];
      const piece = (tex, uv, x, y, w, h, o) => Object.assign({ tex, uv, x, y, w, h, a: 0, m: 0, anc: 1, dz: 60, flou: -0.4, teinte: 1, souple: 1, da: 0, va: 0, femelle: 0 }, o);
      const derriere = [
        piece('herbes', H(0, 1), 505, 700, 400, 400, { dz: 150, flou: 2.2, teinte: 0.8 }),
        piece('herbes', H(1, 2), 1085, 715, 330, 340, { dz: 120, flou: 1.6, m: 1, teinte: 0.8 }),
        piece('herbes', H(0, 0), 905, 690, 300, 380, { dz: 190, flou: 2.0, teinte: 0.7, a: 0.12 }),
        piece('herbes', H(2, 0), 265, 720, 380, 470, { dz: 170, flou: 2.4, teinte: 0.7, a: -0.1 }),
        piece('herbes', H(4, 0), 1390, 760, 420, 560, { dz: 220, flou: 2.6, teinte: 0.7 }),
        piece('proche', ROSEE, 520, 725, 270, 330, { dz: 110, flou: 0.6, m: 1, a: -0.12 })
      ];
      const sol_ = [piece('proche', FEUILLE, 806, 752, 770, 262, { anc: 0.5, a: -0.055, dz: 55, souple: 0, teinte: 0.55, femelle: 2 })];
      const devant = [
        piece('proche', ROSEE, 1436, 1075, 620, 770, { dz: 30, a: -0.2 }),
        piece('proche', ROSEE, 150, 1100, 620, 780, { dz: -35, m: 1, a: 0.1 }),
        piece('herbes', H(1, 2), 215, 1035, 380, 400, { dz: -120, flou: 1.4, teinte: 0.8 }),
        piece('herbes', H(0, 0), 1345, 1060, 440, 620, { dz: -140, flou: 1.8, a: -0.2 }),
        piece('herbes', H(2, 2), 1545, 1050, 330, 390, { dz: -150, flou: 1.6 }),
        piece('herbes', H(4, 0), 70, 1070, 420, 600, { dz: -180, flou: 2.2, a: 0.22 })
      ];
      const herbes = [...derriere, ...devant];
      const fem = new LU.Femelle({ x: 694, y: 716, k: 0.94, graine: 3 }), mal = creerMale();
      const reglage = { vue: null, lampe: new Float32Array(4), ambiante: new Float32Array([0.0085, 0.0165, 0.034]), lumiere: new Float32Array([0.60, 0.93, 0.16]), ciel: new Float32Array([0.0045, 0.0120, 0.0290]), lueur: 0, t: 0, fondu: 1, gain: 1.5 };
      let t = 0, tm = 0, lueur = 0, pose = 0, recul = 0, depuis = 0, lant = 0, lantOn = false, gene = 0, fondu = 0;
      const lampe = new Float32Array(3), vueM = new Float32Array(4), vueC = new Float32Array(4), L = new Float32Array(56), allume = new Float32Array(14), doigts = new Map();
      const v4 = new Float32Array(4), v3 = new Float32Array(3), v2 = new Float32Array(2);
      let W = 1, H_ = 1;
      const recommencer = () => { t = 0; tm = 0; lueur = 0; pose = 0; recul = 0; depuis = 0; gene = 0; allume.fill(0); mal.remettre(); };
      const cadrer = () => {
        W = gl.canvas.width; H_ = gl.canvas.height;
        /* gros plan : 1600 x 1000, la bête au centre */
        const zm = 1 + 0.035 * LU.lisse(0, 28, t) - 0.22 * recul;
        let k = Math.max(W / 1600, H_ / 1000) * zm; vueM[2] = W / k; vueM[3] = H_ / k; vueM[0] = 790 - vueM[2] / 2; vueM[1] = LU.borne(640 - vueM[3] * 0.57, -40, 1000 - vueM[3] + 40);
        /* le chemin : on part tout près de la première lueur et on recule */
        const e = LU.borne((recul - 0.25) * 0.47 + LU.lisse(0.5, 9, depuis) * 0.65, 0, 1), zc = 2.1 - 1.1 * e;
        k = Math.max(W / 1536, H_ / 1024) * zc; vueC[2] = W / k; vueC[3] = H_ / k;
        vueC[0] = LU.borne(520 + 248 * e - vueC[2] / 2, 0, 1536 - vueC[2]); vueC[1] = LU.borne(650 - 70 * e - vueC[3] * 0.55, 0, 1024 - vueC[3]);
        /* écran très large : la lanterne (535, 165) reste à l'écran, sous le doigt */
        if (vueC[1] > 75) vueC[1] += (75 - vueC[1]) * e;
      };
      const u4 = (p, nom, a, b, c, d) => { const l = p.u[nom]; if (l) gl.uniform4f(l, a, b, c, d); };
      const u1 = (p, nom, a) => { const l = p.u[nom]; if (l) gl.uniform1f(l, a); };
      const commun = (p, vue, tps) => { gl.useProgram(p.p); if (p.u.uVue) gl.uniform4fv(p.u.uVue, vue); if (p.u.uRes) gl.uniform2f(p.u.uRes, W, H_); if (p.u.uLampe) gl.uniform3fv(p.u.uLampe, lampe); u1(p, 'uT', tps); u1(p, 'uFondu', fondu); if (p.u.uA) gl.uniform1i(p.u.uA, 0); };
      const lier = (tx) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); };
      const dessiner = (p, o) => {
        lier(T[o.tex]); gl.uniform4fv(p.u.uUv, o.uv); u4(p, 'uPos', o.x, o.y, o.w, o.h);
        u4(p, 'uGeo', o.a, o.m, o.da + (o.souple && !LU.enPose ? 0.035 * Math.sin(t * 0.7 + o.x * 0.01) + 0.015 * Math.sin(t * 1.7 + o.x) : 0), o.anc);
        u4(p, 'uMat', o.dz, o.flou, o.teinte, o.femelle);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 18);
      };
      const point = (vue, x, y, r, I, coeur) => { gl.uniform4fv(P.point.u.uVue, vue); u4(P.point, 'uP', x, y, r, 0); u4(P.point, 'uC', I, coeur, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

      function grosPlan(tps) {
        lampe[0] = fem.lx; lampe[1] = fem.ly; lampe[2] = lueur * fondu * (0.78 + 0.30 * fem.visible);
        lier(T.chemin); commun(P.sol, vueM, tps); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const pc = P.piece; commun(pc, vueM, tps);
        for (const o of derriere) dessiner(pc, o);
        for (const o of sol_) dessiner(pc, o);
        /* leurs ombres sur la feuille, puis les deux bêtes */
        gl.useProgram(P.ombre.p); gl.uniform4fv(P.ombre.u.uVue, vueM);
        const ombre = (x, y, l, h, a) => { u4(P.ombre, 'uP', x, y, l, h); u1(P.ombre, 'uA', a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
        ombre(fem.x + 10, sol(fem.x, 0) - 2, 165, 19, 0.62); ombre(fem.x - 55, sol(fem.x, 0), 60, 12, 0.4);
        const la = tm > 5; if (la) { const h = Math.max(0, sol(mal.x, 0) - mal.y - 44); if (h < 260 && mal.x > 480 && mal.x < 1120) ombre(mal.x - 15 * mal.dir, sol(mal.x, 0) - 2, 88 + h * 0.3, 13 + h * 0.05, 0.55 * Math.exp(-h / 90)); }
        B.vider(); if (la) mal.dessiner(B, 1.4); fem.dessiner(B);
        reglage.vue = vueM; const l = reglage.lampe; l[0] = lampe[0]; l[1] = lampe[1]; l[2] = lampe[2]; l[3] = 195; reglage.lueur = lueur; reglage.t = tps; reglage.fondu = fondu; if (!N.sans.betes) B.dessiner(reglage);
        gl.bindVertexArray(vao); commun(pc, vueM, tps);
        for (const o of devant) dessiner(pc, o);
        commun(P.goutte, vueM, tps);
        for (let i = 0; i < 9; i += 3) { gl.uniform3f(P.goutte.u.uG, GOUTTES[i], GOUTTES[i + 1], GOUTTES[i + 2]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        /* le halo de la lanterne */
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.useProgram(P.point.p);
        point(vueM, fem.lx, fem.ly, 150, lueur * fondu * (0.17 + 0.15 * fem.visible), 0);
        /* le mâle : un presque rien de lueur */
        if (la) point(vueM, mal.lx, mal.ly, 15, (LU.enPose && mal.vol ? 0.45 : 0.10) * fondu, 0.6);
      }
      const GOUTTES = [1010, 768, 19, 574, 752, 12, 1062, 732, 8];
      function chemin(tps, alpha) {
        for (let i = 0; i < LOIN.length; i++) { const q = LOIN[i], o = i * 4; L[o] = q[0]; L[o + 1] = q[1]; L[o + 2] = q[2]; L[o + 3] = allume[i] * (i === 0 ? lueur : 1) * (1 - 0.75 * lant * Math.exp(-Math.hypot(q[0] - 520, q[1] - 620) / 500)) * (0.95 + 0.05 * Math.sin(tps * 0.9 + i * 2.3)); }
        lier(T.chemin); commun(P.chemin, vueC, tps); gl.uniform4fv(P.chemin.u.uL, L); u1(P.chemin, 'uLant', lant); u1(P.chemin, 'uAlpha', alpha);
        if (alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.useProgram(P.point.p);
        for (let i = 0; i < LOIN.length; i++) { const q = LOIN[i], I = L[i * 4 + 3] * alpha; if (I > 0.01) point(vueC, q[0], q[1], q[3]*0.72, I*(0.7 + 0.3*((i*0.618)%1)), 1); }
      }

      return {
        entrer() { recommencer(); lantOn = false; lant = 0; fondu = 0; }, sortir() { doigts.clear(); },
        get t() { return t; }, fem, mal, get tm() { return tm; }, get lueur() { return lueur; }, get pose() { return pose; }, get recul() { return recul; }, allume, recommencer,
        get lanterne() { return lantOn; },
        pas(dt) {
          t += dt; fondu = Math.min(1, fondu + dt / 1.5);
          /* le doigt trop près de la bête l'inquiète */
          let proche = false;
          if (recul < 0.5) for (const d of doigts.values()) if (Math.hypot(d.x - fem.x - 60, d.y - 670) < 185 && t - d.t0 > 0.25) proche = true;
          gene += ((proche ? 1 : 0) - gene) * Math.min(1, dt * (proche ? 2.5 : 0.6));
          const eteinte = LU.lisse(5.0, 10.0, pose);
          if (recul < 1) lueur += (LU.lisse(0.6, 3.6, t) * (1 - 0.8 * gene) * (1 - eteinte) - lueur) * Math.min(1, dt * 3);
          /* le mâle attend que la lueur soit franche */
          if (tm < 23.6) tm += dt * (lueur > 0.6 || tm < 5 ? 1 : 0.12); else pose += dt;
          if (recul < 1) { fem.pas(dt, sol, gene, LU.lisse(0.2, 0.8, lueur), pose > 1 ? 1 : 0); mal.pasMale(dt, tm, pose, fem, doigts); }
          if (pose > 10.5) recul = Math.min(1, recul + dt / 3.5);
          if (recul >= 1) { depuis += dt; lueur += (0 - lueur) * Math.min(1, dt); }
          /* une à une, plus loin le long du chemin */
          for (let i = 1; i < LOIN.length; i++) if (depuis > 0.3 + (i - 1) * 1.9 + (i % 3) * 0.5) allume[i] += (1 - allume[i]) * Math.min(1, dt * 0.9);
          if (recul > 0 && recul < 1) allume[0] = 1;
          lant += ((lantOn ? 1 : 0) - lant) * Math.min(1, dt * 3.5);
          /* les herbes : le doigt les écarte, elles reviennent comme des ressorts */
          for (const o of herbes) {
            let cible = 0;
            if (recul < 0.5) for (const d of doigts.values()) { const cy = o.y - o.h * 0.6, dx = o.x - d.x, q = Math.hypot(dx, (cy - d.y) * 0.7), R = 110 + o.w * 0.6; if (q < R) cible += (dx >= 0 ? 1 : -1) * (1 - q / R) * 1.1; }
            o.va += ((cible - o.da) * 34 - o.va * 6.5) * dt; o.da += o.va * dt;
          }
        },
        rendre(tps) {
          cadrer(); gl.bindVertexArray(vao); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H_);
          const k = LU.lisse(0, 1, recul);
          if (k < 1) grosPlan(tps);
          if (k > 0) chemin(tps, k);
          gl.disable(gl.BLEND); gl.bindVertexArray(null);
        },
        /* coordonnées CSS de l'écran */
        doigt(type, ex, ey, id) {
          if (type === 'haut') { doigts.delete(id); return; }
          const k = gl.canvas.width / (gl.canvas.clientWidth || gl.canvas.width), v = recul < 0.5 ? vueM : vueC, e = v[2] / gl.canvas.width * k;
          const x = v[0] + ex * e, y = v[1] + ey * e;
          let d = doigts.get(id);
          if (type === 'bas') {
            d = { x, y, t0: t, bruit: 0 }; doigts.set(id, d);
            if (recul >= 0.5) {
              if (Math.hypot(x - 535, y - 165) < 60) { lantOn = !lantOn; LU.sons && LU.sons.lanterne(lantOn); }
              else if (Math.hypot(x - LOIN[0][0], y - LOIN[0][1]) < 60) { recommencer(); fondu = 0; }
            }
            return;
          }
          if (!d) return;
          if (recul < 0.5) { d.bruit += Math.hypot(x - d.x, y - d.y); if (d.bruit > 110) { d.bruit = 0; LU.sons && LU.sons.feuilles(x / 1600); } }
          d.x = x; d.y = y;
        }
      };
    }
  };
})();
if (typeof module !== 'undefined') module.exports = LU;
