/* Les lucioles — l'arbre-phare : un palétuvier dans la nuit, trois mille lucioles posées sur ses feuilles, presque toutes au
   même battement (Pteroptyx, 0,56 s). À chaque battement c'est le feuillage qui apparaît, puis replonge dans le noir.
   LU.choeur est du calcul pur (testé dans node) ; LU.lieux.arbre le dessine, avec son reflet dans l'eau noire. */
'use strict';
var LU = typeof LU !== 'undefined' ? LU : require('./lu-base.js');
if (!LU.lieux) LU.lieux = {};
(function () {
  const POS = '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';
  const PERIODE = 0.56, TAU = Math.PI * 2, NS = 2048, SIN = new Float32Array(NS);
  for (let i = 0; i < NS; i++) SIN[i] = Math.sin(TAU * i / NS);
  const sinT = (c) => SIN[((c - Math.floor(c)) * NS) | 0];          /* c en tours */
  const positions = () => { const b = atob(POS), n = b.length / 4, o = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) o[i] = (b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8)) / 16; return o; };

  function* creerParTranches(graine) {
    const P = positions(), n = P.length / 2, h = LU.graine(graine || 3), F = () => new Float32Array(n);
    const C = { n, x: F(), y: F(), x0: F(), y0: F(), ph: new Float64Array(n), T: F(), off: F(), bri: F(), trouble: F(), derive: F(), I: F(), vol: new Uint8Array(n), a: F(), t: 0, R: 0, psi: 0, ex: F(), voisins: new Int32Array(n * 8) };
    const gauss = () => { let s = 0; for (let k = 0; k < 4; k++) s += h(); return (s - 2) * 1.73; };
    for (let i = 0; i < n; i++) {
      C.x[i] = C.x0[i] = P[2 * i]; C.y[i] = C.y0[i] = P[2 * i + 1];
      C.ph[i] = h(); C.T[i] = PERIODE * (1 + 0.011 * gauss()); C.off[i] = 0.028 * gauss(); C.a[i] = h() * 100;
      const q = h(); C.bri[i] = 0.22 + 0.5 * q * q + (h() > 0.93 ? 0.45 : 0);
      /* une poignée de mâles en vol autour des houppes */
      if (i % 61 === 7) { C.vol[i] = 1; C.bri[i] = 0.55 + 0.4 * h(); }
    }
    /* voisines : les 7 plus proches, et une plus lointaine aperçue entre les feuilles */
    const G = new Map(), cle = (x, y) => (x / 40 | 0) * 1000 + (y / 40 | 0);
    for (let i = 0; i < n; i++) { const k = cle(C.x[i], C.y[i]); if (!G.has(k)) G.set(k, []); G.get(k).push(i); }
    for (let i = 0; i < n; i++) {
      let c = [];
      for (let r = 1; c.length < 7 && r < 12; r++) { c = []; const gx = C.x[i] / 40 | 0, gy = C.y[i] / 40 | 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const j of G.get((gx + a) * 1000 + gy + b) || []) if (j !== i) c.push([(C.x[j] - C.x[i]) ** 2 + (C.y[j] - C.y[i]) ** 2, j]); }
      c.sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < 7; k++) C.voisins[i * 8 + k] = c[k][1];
      C.voisins[i * 8 + 7] = h() * n | 0;
      if (i % 60 === 59) yield;
    }
    C.r = h; C.rv = LU.graine(77 + (graine || 3)); C.vols = []; C.marches = Array.from({ length: 24 }, () => ({ i: -1, x: 0, y: 0, fin: 0 }));
    for (let i = 0; i < n; i++) if (C.vol[i]) C.vols.push({ i, cap: C.rv() * 6.28, tour: 0, elan: 0, choix: C.rv() * 2, vx: 0, vy: 0 });
    return C;
  }
  const creer = (graine) => LU.dUnTrait(creerParTranches(graine));

  /* désordre, puis des îlots (voisines seules), puis tout l'arbre : la lueur d'ensemble finit par être vue de chacune */
  function pas(C, dt) {
    C.t += dt; const t = C.t, n = C.n, ph = C.ph, tr = C.trouble, V = C.voisins;
    const kl = 0.25 * LU.lisse(0.5, 3, t) + 2.2 * LU.lisse(3, 11, t) + 1.6 * LU.lisse(12, 18, t), kg = 0.25 * LU.lisse(7, 11, t) + 2.6 * LU.lisse(11, 18, t);
    let c = 0, s = 0, m = 0;
    for (let i = 0; i < n; i++) { if (tr[i] > 0.6) continue; c += sinT(ph[i] + 0.25); s += sinT(ph[i]); m++; }
    C.R = m ? Math.hypot(c, s) / m : 0; C.psi = Math.atan2(s, c) / TAU;
    const psi = C.psi, g = kg * Math.min(1, 0.15 + C.R);
    for (let i = 0; i < n; i++) {
      const p = ph[i], libre = tr[i] >= 1 ? 0 : (1 - tr[i]) * (1 - tr[i]);
      let e = 0;
      if (libre > 0) {
        let S = 0;
        for (let k = i * 8, f = k + 8; k < f; k++) { const j = V[k]; S += sinT(ph[j] - p) * (tr[j] > 0.3 ? 0.1 : 1); }
        e = libre * (kl * S / 8 + g * sinT(psi - p)) / TAU;
      }
      C.ex[i] = e;
    }
    for (let i = 0; i < n; i++) {
      ph[i] += dt * (1 / C.T[i] + C.ex[i] + (tr[i] > 0 ? C.derive[i] * Math.min(1, tr[i]) : 0));
      if (tr[i] > 0) tr[i] = Math.max(0, tr[i] - dt * 0.5);
      let u = ph[i] + C.off[i]; u = (u - Math.floor(u)) * C.T[i];
      /* montée 80 ms, descente douce : jamais un flash sec */
      C.I[i] = u < 0.08 ? LU.lisse(0, 0.08, u) * 0.99 + 0.01 : Math.exp(-(u - 0.08) / 0.105);
    }
    /* les mâles en vol : ils s'élancent, courbent, s'arrêtent sur place, reviennent vers leur houppe */
    for (const v of C.vols) { const i = v.i, r = C.rv;
      if (t > v.choix) { const dx = C.x[i] - C.x0[i], dy = C.y[i] - C.y0[i];
        if (v.elan > 0 && r() < 0.4) { v.elan = 0; v.choix = t + 0.3 + r() * 1.8; } else { v.elan = 22 + 62 * r() * r(); v.cap += (r() + r() - 1) * 2; v.tour = (r() + r() - 1) * 3.2; v.choix = t + 0.5 + r() * 1.9; if (Math.hypot(dx, dy * 1.7) > 62) v.cap = Math.atan2(-dy, -dx) + (r() - 0.5) * 1.2; } }
      v.cap += v.tour * dt; const k = Math.min(1, dt * (v.elan ? 3.2 : 6)); v.vx += (v.elan * Math.cos(v.cap) - v.vx) * k; v.vy += (v.elan * 0.6 * Math.sin(v.cap) - (C.I[i] > 0.6 ? 26 : -5) - v.vy) * k;
      C.x[i] += v.vx * dt; C.y[i] = Math.min(735, C.y[i] + v.vy * dt); }
    /* de temps en temps, l'une des posées fait quelques pas sur sa feuille */
    for (const m of C.marches) { if (m.i < 0) { if (C.rv() < dt * 0.5) { const i = C.rv() * n | 0; if (!C.vol[i]) { m.i = i; m.x = C.x0[i] + (C.rv() - 0.5) * 9; m.y = C.y0[i] + (C.rv() - 0.5) * 6; m.fin = t + 3; } } continue; }
      const i = m.i, dx = m.x - C.x[i], dy = m.y - C.y[i], q = Math.hypot(dx, dy); if (q < 0.3 || t > m.fin) { m.i = -1; continue; } const u = Math.min(1, 5.5 * dt / q); C.x[i] += dx * u; C.y[i] += dy * u; }
  }
  /* un toucher : les voisines se troublent ; le bord du trouble se raccorde le premier, puis le cœur */
  function troubler(C, x, y, rayon) {
    let m = 0;
    for (let i = 0; i < C.n; i++) {
      const d = Math.hypot(C.x[i] - x, (C.y[i] - y) * 1.25); if (d > rayon) continue;
      const k = 1 - d / rayon;
      C.trouble[i] = Math.max(C.trouble[i], 0.9 + 1.9 * k);
      C.ph[i] += 0.2 + 0.6 * C.r(); C.derive[i] = (C.r() - 0.5) * 0.55; m++;
    }
    return m;
  }
  /* accord (0..1) de l'arbre entier, ou d'un disque */
  function ordre(C, x, y, r) {
    let c = 0, s = 0, m = 0;
    for (let i = 0; i < C.n; i++) { if (r && Math.hypot(C.x[i] - x, (C.y[i] - y) * 1.25) > r) continue; c += Math.cos(TAU * C.ph[i]); s += Math.sin(TAU * C.ph[i]); m++; }
    return m ? Math.hypot(c, s) / m : 0;
  }
  LU.choeur = { creer, creerParTranches, pas, troubler, ordre, PERIODE };

  /* ---------- le dessin ---------- */
  const W0 = 1672, H0 = 1045, EAU = 775;
  const AX = 128 - 14 * 0.90, AY = 789 - 1006 * 0.762, AW = 1536 * 0.90, AH = 1024 * 0.762, FX = -360, FW = 2392;
  const COMMUN = `
const float EAU = ${EAU}.0;
const vec3 LUC = vec3(0.80, 0.93, 0.14);
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D uBruit;
float bruit(vec2 p){ vec2 i = floor(p), f = p - i; return textureLod(uBruit, (i + f*f*(3.0-2.0*f) + 0.5)/256.0, 0.0).r; }
`;
  /* l'eau : des rides en perspective (serrées au loin), et les ronds du doigt */
  const RIDES = `
uniform float uT; uniform vec4 uRond[10];
vec2 rides(vec2 p){
  float d = max(p.y - EAU, 0.0); float v = 2100.0/(d + 34.0);
  vec2 o = vec2((bruit(vec2(p.x*0.018 + uT*0.10, v*1.9 - uT*0.9)) - 0.5) + 0.5*(bruit(vec2(p.x*0.07, v*5.0 - uT*1.7)) - 0.5),
                (bruit(vec2(p.x*0.006 - uT*0.07, v*1.1 + uT*0.55)) - 0.5) + 0.4*(bruit(vec2(p.x*0.03, v*3.3 - uT*1.3)) - 0.5));
  o *= vec2(5.0 + d*0.07, 4.0 + d*0.12) * smoothstep(0.0, 14.0, d);
  for (int i=0;i<10;i++){ vec4 r = uRond[i]; if (r.w <= 0.0) continue; vec2 q = (p - r.xy)*vec2(1.0, 3.1); float l = length(q) + 1e-3; float x = l - r.z*120.0 - 8.0;
    float amp = r.w*exp(-r.z*0.85)*exp(-x*x/(1800.0 + 2600.0*r.z))*smoothstep(EAU, EAU+18.0, p.y);
    o += (q/l) * sin(x*0.13) * amp * vec2(17.0, 24.0); }
  return o;
}
`;
  const VS_PLEIN = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  /* une fois pour toutes : le relief de l'arbre (rg) et ses arêtes hautes (b) */
  const FS_CUIT_ARBRE = `uniform sampler2D uA; out vec4 o; void main(){ vec2 ts = vec2(1536.0, 1024.0), u = gl_FragCoord.xy/ts, e = 1.6/ts;
  vec2 n = -vec2(textureLod(uA, u+vec2(e.x,0.), 0.0).g - textureLod(uA, u-vec2(e.x,0.), 0.0).g, textureLod(uA, u+vec2(0.,e.y), 0.0).g - textureLod(uA, u-vec2(0.,e.y), 0.0).g);
  o = vec4(n + 0.5, clamp(textureLod(uA, u, 0.0).a - textureLod(uA, u - vec2(0.0, 2.6/1024.0), 0.0).a, 0.0, 1.0), 1.0); }`;
  /* la scène au-dessus de l'eau, en lumière linéaire ; derrière une feuille opaque, ni ciel ni rideau ne sont calculés */
  const FS_SCENE = COMMUN + `
uniform sampler2D uA, uN, uF, uFD, uL, uCiel; uniform vec4 uVue; uniform vec2 uRes; uniform float uChoeur, uT, uSec; uniform vec3 uBranche; out vec4 o;
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 p = uVue.xy + vec2(st.x, 1.0-st.y)*uVue.zw;
  vec3 c = vec3(0.0);
  /* la lumière des lucioles : tout près, puis le bain diffus */
  float pres = textureLod(uL, st, 0.0).r, autour = textureLod(uL, st, 2.5).r, large = textureLod(uL, st, 5.0).r;
  /* l'arbre */
  vec2 u = (p - vec2(${AX.toFixed(3)}, ${AY.toFixed(3)}))/vec2(${AW.toFixed(3)}, ${AH.toFixed(3)});
  /* le feuillage frémit sous le doigt */
  vec2 db = p - uBranche.xy; float sec = uBranche.z*exp(-dot(db,db)/8000.0);
  if (sec > 0.01) u += vec2(sin(uT*23.0 + p.y*0.09), cos(uT*19.0 + p.x*0.08))*sec*0.0035;
  vec4 t = u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0 ? texture(uA, u, -0.4) : vec4(0.0);
  if (t.a < 0.995) {
  /* le ciel */
  float h = clamp((EAU - p.y)/EAU, 0.0, 1.0);
  c = mix(vec3(0.0030,0.0082,0.020), vec3(0.0005,0.0015,0.0062), smoothstep(0.1, 0.95, h));
  vec3 ct = pow(texture(uCiel, vec2(p.x/1672.0, p.y/1000.0 + 0.05)).rgb, vec3(2.2));
  c += max(ct - 0.008, 0.0)*vec3(0.30,0.45,0.75)*0.22*smoothstep(0.1, 0.5, h);
  for (int k=0;k<2;k++){ float g = k==0 ? 23.0 : 9.0; vec2 q = floor(p/g); float r = h21(q + float(k)*31.0);
    if (r > (k==0 ? 0.80 : 0.935)){ vec2 d = p - (q + 0.2 + 0.6*vec2(h21(q+3.1), h21(q+7.7)))*g; float e = pow(h21(q+1.3), 5.0);
      c += vec3(0.6,0.72,1.0)*exp(-dot(d,d)*(k==0 ? 0.55 : 1.1))*(0.015 + (k==0 ? 0.55 : 0.12)*e)*smoothstep(0.02, 0.4, h)*(0.85+0.15*sin(uT*1.7+r*90.0)); } }
  /* le rideau des palétuviers, dans la brume */
  vec2 uf = vec2((p.x - ${FX}.0)/${FW}.0, p.y/EAU);
  vec4 f = texture(uF, uf, -0.3); float loin = texture(uFD, uf).r;
  if (f.a > 0.01 && p.y < EAU + 1.0) {
    vec3 a = pow(f.rgb, vec3(2.2)); float lm = dot(a, vec3(0.3,0.6,0.1));
    a = mix(a, vec3(lm)*vec3(0.75,1.0,1.05), 0.35 + 0.3*loin);
    vec3 fc = a*mix(vec3(0.0085,0.019,0.022), vec3(0.007,0.017,0.036), loin);
    fc += a*LUC*min(autour*0.03 + large*0.14 + uChoeur*0.008, 0.06)*(1.0 - loin*0.75);
    float br = bruit(vec2(p.x*0.0042 - uT*0.012, p.y*0.012))*0.65 + bruit(vec2(p.x*0.013 + uT*0.02, p.y*0.035))*0.35;
    float nappe = smoothstep(0.30, 0.85, br)*exp(-pow((p.y - 555.0)/150.0, 2.0));
    fc = mix(fc, vec3(0.0022,0.0055,0.0115), loin*0.40);
    fc *= mix(1.0, 0.25, smoothstep(600.0, 760.0, p.y));
        c = mix(c, fc, f.a);
  }
  /* la nappe de brume, derriere l'arbre seulement */
  float bm = bruit(vec2(p.x*0.0035 - uT*0.012, p.y*0.016))*0.6 + bruit(vec2(p.x*0.011 + uT*0.018, p.y*0.04))*0.4;
  float voile = smoothstep(0.22, 0.85, bm)*exp(-pow((p.y - 610.0 - 34.0*sin(p.x*0.004 + 1.3))/88.0, 2.0))*smoothstep(EAU, EAU - 70.0, p.y);
  c += (vec3(0.0040,0.0098,0.0150) + vec3(0.55,0.75,0.25)*uChoeur*0.0060)*voile*(1.0 + 0.5*exp(-pow((p.x - 720.0)/420.0, 2.0)));
  }
    if (t.a > 0.01) {
      vec3 a = pow(t.rgb, vec3(2.2)); float lm = dot(a, vec3(0.3,0.6,0.1));
      float feuille = smoothstep(0.02, 0.10, t.g - t.b) * smoothstep(0.98, 1.06, t.g/(t.r + 1e-3));
      vec4 m = texture(uN, u); vec2 n = m.rg - 0.5;
      vec2 es = vec2(6.0)/uRes;
      float l1 = textureLod(uL, st, 1.0).r; vec2 gl = vec2(textureLod(uL, st+vec2(2.0*es.x,0.), 1.0).r - l1, l1 - textureLod(uL, st+vec2(0.,2.0*es.y), 1.0).r);
      gl /= length(gl) + 0.02;
      float relief = clamp(1.0 + 2.6*dot(n, gl), 0.25, 2.4);
      /* des houppes plus ou moins prises dans la lumière */
      float creux = 0.55 + 0.9*smoothstep(0.25, 0.75, bruit(p*0.021)*0.6 + bruit(p*0.07)*0.4);
      vec3 tc = a*vec3(0.010,0.022,0.040) + lm*vec3(0.001,0.003,0.009);
      vec3 vert = mix(a, vec3(lm)*vec3(0.95,1.05,0.55), 0.25);
      float lf = pres*0.42 + autour*0.24 + large*0.08; lf = 0.125*lf/(0.22 + lf);
      tc += feuille * vert*LUC*lf*relief*creux*(0.30 + 2.4*smoothstep(0.03, 0.42, lm));
      /* le bois : écorce grise, prise en biais par toutes les lueurs */
      vec3 bois = mix(a, vec3(lm)*vec3(1.05,0.96,0.78), 0.4);
      float racine = 1.0 - 0.55*smoothstep(600.0, EAU, p.y);
      tc += (1.0 - feuille) * bois*mix(LUC, vec3(0.90,0.62,0.28), 0.72)*min(autour*0.20 + large*0.25 + uChoeur*0.085, 0.19)*racine*clamp(1.0 + 3.0*(n.x*(p.x < 700.0 ? 0.6 : -0.6) - n.y), 0.3, 2.2);
      /* le ciel accroche les arêtes hautes */
      float haut = m.b;
      tc += vec3(0.002,0.006,0.016)*haut;
      c = mix(c, tc, t.a);
    }
  o = vec4(c, 1.0);
}`;
  /* à l'écran : la scène développée, puis l'eau noire et son miroir brisé */
  const FS_ECRAN = COMMUN + RIDES + `
uniform sampler2D uS; uniform vec4 uVue; uniform vec2 uRes; uniform float uFondu, uChoeur; out vec4 o;
vec2 uvDe(vec2 p){ vec2 q = (p - uVue.xy)/uVue.zw; return vec2(q.x, 1.0-q.y); }
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 p = uVue.xy + vec2(st.x, 1.0-st.y)*uVue.zw;
  vec3 c;
  float berge = EAU - 3.0 + 5.0*bruit(vec2(p.x*0.03, 2.0)) + 3.0*bruit(vec2(p.x*0.11, 7.0));
  if (p.y < berge) c = texture(uS, st).rgb;
  else {
    float d = max(p.y - EAU, 0.0); vec2 r = rides(p);
    vec2 s = vec2(p.x + r.x, EAU - 4.0 - (d + r.y)*2.25);
    float flou = 6.0 + d*0.30; vec3 m = vec3(0.0);
    for (int i=-4;i<=4;i++){ float k = float(i); m += textureLod(uS, uvDe(s + vec2(k*0.5, k*flou)), 1.6 + d*0.006).rgb*(1.0 - abs(k)*0.19); }
    m /= 5.2;
    float v = 2100.0/(d + 34.0);
    float lame = 1.0 - 0.45*smoothstep(0.55, 0.80, bruit(vec2(p.x*0.017 + uT*0.10, v*7.5 - uT*1.5))*0.75 + 0.25*bruit(vec2(p.x*0.05, v*17.0 + uT)));
    c = m*vec3(0.46,0.52,0.42)*lame*mix(1.0, 0.55, smoothstep(0.0, 270.0, d));
    c += vec3(0.0006,0.0017,0.0036) + vec3(0.002,0.006,0.012)*smoothstep(0.62, 0.95, bruit(vec2(p.x*0.008 - uT*0.03, v*2.3 + uT*0.4)))*(1.0 - smoothstep(20.0, 230.0, d));
    for (int i=0;i<10;i++){ vec4 q = uRond[i]; if (q.w <= 0.0) continue; float l = length((p - q.xy)*vec2(1.0,3.1)); float x = l - q.z*120.0 - 8.0;
      c += vec3(0.011,0.025,0.040)*max(sin(x*0.13 + 1.2), 0.0)*q.w*exp(-q.z*1.1)*exp(-x*x/(1800.0+2600.0*q.z)); }
    /* la vase et l'ombre des racines au bord */
    c *= 0.35 + 0.65*smoothstep(0.0, 22.0, p.y - berge);
  }
  c = 1.0 - exp(-c*1.15); c = pow(max(c,0.0), vec3(1.0/2.2)); c = c*uFondu + (h21(gl_FragCoord.xy + fract(uT)*71.0) - 0.5)/255.0;
  o = vec4(c, 1.0);
}`;
  const VS_TACHE = `
layout(location=0) in vec4 a; uniform vec4 uVue; out vec2 vq; flat out float vI;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vec2 p = a.xy + c*a.z; vec2 e = (p-uVue.xy)/uVue.zw; vq = c; vI = a.w; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_TACHE = `in vec2 vq; flat in float vI; out vec4 o; void main(){ float q = dot(vq,vq); if (q >= 1.0) discard; float m = 1.0-q; o = vec4(vI*m*m); }`;
  /* le point : un petit corps de lumière, un peu allongé, et son halo fin */
  const VS_POINT = `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uVue; uniform float uPx; out vec2 vq; flat out float vI; flat out float vr;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; float r = max(a.z*uPx, 0.62); vec2 q = c*(r*3.6 + 1.5);
  float s = sin(b.x), k = cos(b.x); vec2 w = vec2(k*q.x - s*q.y, s*q.x + k*q.y); vec2 p = a.xy + w/uPx; vec2 e = (p-uVue.xy)/uVue.zw;
  vq = q; vr = r; vI = a.w * min(1.0, a.z*uPx/0.75 + 0.25); gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_POINT = `uniform float uFondu; in vec2 vq; flat in float vI; flat in float vr; out vec4 o;
void main(){ float R = vr*3.6 + 1.5; float r = length(vq*vec2(1.3, 0.85)); float q = length(vq)/R; if (q >= 1.0) discard;
  float coeur = 1.0 - smoothstep(0.6, 1.35, r/vr), halo = 0.14*exp(-r*r/(vr*vr*4.0))*(1.0-q);
  vec3 c = vec3(0.76,0.91,0.11), blanc = vec3(1.0,0.97,0.60);
  o = vec4((mix(c, blanc, coeur*0.75*min(vI,1.0))*coeur + c*halo)*min(vI,1.0)*uFondu, 1.0); }`;
  /* le reflet de chaque luciole : un trait vertical que les rides coupent */
  const VS_REFLET = COMMUN + RIDES + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uVue; uniform float uPx; out vec2 vq; out vec2 vP; flat out float vI;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/6))*vec2(2.0, 1.0) - vec2(1.0, 0.0);   /* bande de 8 : elle ondule */
  c.y = float(gl_VertexID/2)/3.0;
  float d0 = max((EAU - a.y)/2.6, 3.0) + (h21(a.xy) - 0.5)*10.0; float L = 17.0 + d0*0.20; float d = d0 + mix(-0.6, 1.4, c.y)*L;
  vec2 p = vec2(a.x, EAU + d); vec2 o = rides(p); p.x -= o.x*0.28;
  float l = max(a.z*uPx, 0.9); p.x += c.x*(l*1.5)/uPx;
  vq = vec2(c.x, c.y*2.0-1.0); vP = p; vI = a.w*(1.0 - smoothstep(120.0, 320.0, d0)*0.5);
  vec2 e = (p-uVue.xy)/uVue.zw; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_REFLET = COMMUN + `uniform float uFondu, uT; in vec2 vq; in vec2 vP; flat in float vI; out vec4 o;
void main(){ if (vP.y < EAU + 3.0) discard; float d = vP.y - EAU; float v = 2100.0/(d + 34.0);
  /* de fines rides sombres, horizontales, qui descendent vers nous */
  float ride = smoothstep(0.55, 0.80, bruit(vec2(vP.x*0.017 + uT*0.10, v*7.5 - uT*1.5))*0.75 + 0.25*bruit(vec2(vP.x*0.05, v*17.0 + uT)));
  float m = exp(-vq.x*vq.x*3.6)*(1.0 - vq.x*vq.x)*smoothstep(-1.0, -0.4, vq.y)*(1.0 - smoothstep(-0.1, 1.0, vq.y));
  o = vec4(vec3(0.55,0.76,0.11)*m*(1.0 - 0.75*ride)*(0.35 + 1.5*smoothstep(0.35, 0.85, bruit(vec2(vP.x*0.13, v*5.0 - uT*0.9))))*min(vI,1.0)*0.42*uFondu, 1.0); }`;

  LU.lieux.arbre = {
    titre: 'L’arbre-phare',
    * creer(N, T, graine) {
      const gl = N.gl;
      const prog = (v, f) => LU.programme(gl, v, f);
      const P = { scene: prog(VS_PLEIN, FS_SCENE), ecran: prog(VS_PLEIN, FS_ECRAN), tache: prog(VS_TACHE, FS_TACHE), point: prog(VS_POINT, FS_POINT), reflet: prog(VS_REFLET, FS_REFLET), relief: prog(VS_PLEIN, FS_CUIT_ARBRE) }; yield;
      const C = yield* creerParTranches(graine);
      const tA = T.arbre, tF = T.arbreFond, tFD = T.arbreFondD, tCiel = T.ciel, tN = LU.cuire(gl, P.relief, 1536, 1024, (u) => { gl.bindTexture(gl.TEXTURE_2D, tA); gl.uniform1i(u.uA, 0); }); gl.bindTexture(gl.TEXTURE_2D, tCiel); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); yield;
      const taches = LU.lot(gl, C.n, 1), points = LU.lot(gl, C.n, 2), reflets = LU.lot(gl, C.n, 2);
      const tex = () => gl.createTexture(), tL = tex(), tS = tex(), fL = gl.createFramebuffer(), fS = gl.createFramebuffer();
      let W = 0, H = 0, lw = 0, lh = 0, px = 1, Q = 0, Ws = 0, Hs = 0;
      const vue = new Float32Array(4), ronds = new Float32Array(40), branche = new Float32Array(3), doigts = new Map();
      let iRond = 0, choeur = 0, fondu = 0, age = 0;
      const tampon = (t, f, w, h, niveaux) => {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, N.flottant ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, N.flottant ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      };
      const taille = () => {
        const w = gl.canvas.width, h = gl.canvas.height, q = N.echelle < 0.995 ? N.echelle : 1; if (w === W && h === H && q === Q) return;
        W = w; H = h; Q = q; Ws = Math.max(2, Math.round(W * q)); Hs = Math.max(2, Math.round(H * q)); lw = Math.max(2, W >> 2); lh = Math.max(2, H >> 2);
        tampon(tL, fL, lw, lh); tampon(tS, fS, Ws, Hs);
        const k = Math.min(W / W0, H / 960); vue[2] = W / k; vue[3] = H / k; vue[0] = (W0 - vue[2]) / 2; vue[1] = (H0 - vue[3]) * (vue[3] > H0 ? 0.75 : 0.25); px = k;
      };
      const tx = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
      /* les réglages d'un nuanceur, sans rien allouer */
      const commun = (p, t) => { const u = p.u; gl.useProgram(p.p);
        if (u.uVue) gl.uniform4fv(u.uVue, vue); if (u.uRes) gl.uniform2f(u.uRes, p === P.scene ? Ws : W, p === P.scene ? Hs : H); if (u.uBruit) gl.uniform1i(u.uBruit, 6); if (u.uT) gl.uniform1f(u.uT, t); if (u.uFondu) gl.uniform1f(u.uFondu, fondu);
        if (u.uPx) gl.uniform1f(u.uPx, px); if (u.uRond) gl.uniform4fv(u.uRond, ronds); if (u.uChoeur) gl.uniform1f(u.uChoeur, choeur); if (u.uBranche) gl.uniform3fv(u.uBranche, branche); };
      const unites = (p, noms) => { gl.useProgram(p.p); noms.forEach((n, i) => gl.uniform1i(p.u[n], i)); };
      unites(P.scene, ['uA', 'uF', 'uFD', 'uL', 'uCiel', 'uN']); unites(P.ecran, ['uS']);
      const rond = (x, y, force) => { const o = iRond * 4; ronds[o] = x; ronds[o + 1] = y; ronds[o + 2] = 0; ronds[o + 3] = force; iRond = (iRond + 1) % 10; };
      const scene = (ex, ey) => { const k = W / (gl.canvas.clientWidth || W); return [vue[0] + ex * k / px, vue[1] + ey * k / px]; };

      return {
        C, vue, taille, scene, rond, lots: [taches, points, reflets],
        /* à chaque entrée le chœur est défait : il renaît sous les yeux */
        entrer() { fondu = 0; C.t = 0; for (const v of C.vols) v.choix = C.rv() * 2; for (const m of C.marches) m.i = -1; for (let i = 0; i < C.n; i++) { C.ph[i] = C.r(); C.trouble[i] = 0; } ronds.fill(0); branche[2] = 0; },
        sortir() { doigts.clear(); },
        pas(dt) {
          age += dt; fondu = Math.min(1, fondu + dt / 1.2);
          pas(C, dt);
          let s = 0; for (let i = 0; i < C.n; i++) s += C.I[i] * C.bri[i]; choeur = s / C.n / 0.45;
          for (let i = 0; i < 10; i++) { const o = i * 4; if (ronds[o + 3] <= 0) continue; ronds[o + 2] += dt; if (ronds[o + 2] > 4) ronds[o + 3] = 0; }
          branche[2] *= Math.exp(-dt * 2.2);
          if (LU.sons) LU.sons.choeur(choeur);
          /* un saut de temps en temps : une goutte, un poisson */
          if (C.r() < dt / 9) rond(150 + C.r() * 1400, 820 + C.r() * 190, 0.22 + 0.2 * C.r());
        },
        rendre(t) {
          taille();
          const a = taches.data, p = points.data; let na = 0, np = 0, nr = 0;
          for (let i = 0; i < C.n; i++) {
            const I = C.I[i]; if (I < 0.012) continue;
            const b = C.bri[i], x = C.x[i], y = C.y[i];
            let o = na * 4; a[o] = x; a[o + 1] = y + 2; a[o + 2] = 13 + 17 * ((C.a[i] * 7) % 1); a[o + 3] = I * (0.35 + b) * 0.052; na++;
            o = np * 8; p[o] = x; p[o + 1] = y; p[o + 2] = 0.9 + 1.1 * b; p[o + 3] = Math.min(1, I * 1.1) * (0.6 + 0.85 * b); p[o + 4] = (C.a[i] % 2.4) - 1.2; np++;
            if (i % 4 === 1) { const q = reflets.data, k = nr * 8; q[k] = x; q[k + 1] = y; q[k + 2] = 1.2 + 1.6 * b; q[k + 3] = I * (0.55 + 0.7 * b); nr++; }
          }
          taches.n = na; points.n = np; reflets.n = nr;
          gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fL); gl.viewport(0, 0, lw, lh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          tx(0, null); tx(1, null); tx(6, N.tBruit); commun(P.tache, t); taches.dessiner();
          tx(0, tL); gl.generateMipmap(gl.TEXTURE_2D);
          gl.disable(gl.BLEND);
          /* la scène n'est calculée que jusqu'à la ligne d'eau */
          gl.bindFramebuffer(gl.FRAMEBUFFER, fS); gl.viewport(0, 0, Ws, Hs);
          const bas = Math.max(0, Math.floor(Hs * (1 - (EAU + 10 - vue[1]) / vue[3])));
          gl.enable(gl.SCISSOR_TEST); gl.scissor(0, bas, Ws, Hs - bas);
          tx(0, tA); tx(1, tF); tx(2, tFD); tx(3, tL); tx(4, tCiel); tx(5, tN);
          commun(P.scene, t);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
          tx(0, tS); gl.generateMipmap(gl.TEXTURE_2D);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
          commun(P.ecran, t);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
          commun(P.reflet, t); reflets.dessiner(8);
          commun(P.point, t); points.dessiner();
          gl.disable(gl.BLEND);
        },
        /* le doigt : sur l'eau des rides, dans l'arbre un trouble. Coordonnées CSS de l'écran. */
        doigt(type, ex, ey, id) {
          const [x, y] = scene(ex, ey);
          if (type === 'haut') { doigts.delete(id); return; }
          let d = doigts.get(id);
          if (type === 'bas') { d = { x, y, ax: x, ay: y }; doigts.set(id, d); if (y > EAU) { rond(x, y, 1); LU.sons && LU.sons.eau(0.8); } else secouer(x, y, 105); return; }
          if (!d) return;
          const l = Math.hypot(x - d.ax, y - d.ay);
          if (y > EAU) { if (l > 46) { rond(x, y, 0.6); d.ax = x; d.ay = y; LU.sons && LU.sons.eau(0.35); } }
          else if (l > 75) { secouer(x, y, 80); d.ax = x; d.ay = y; }
          d.x = x; d.y = y;
        }
      };
      function secouer(x, y, r) { if (troubler(C, x, y, r) > 3) { branche[0] = x; branche[1] = y; branche[2] = 1; LU.sons && LU.sons.feuilles(x / W0); } }
    }
  };
})();
if (typeof module !== 'undefined') module.exports = LU;
