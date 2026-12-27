/* Les lucioles — les insectes articulés. La planche peinte (images/insectes.webp) est découpée en pièces : corps déroulés en
   rubans qu'on courbe et qu'on tord comme des cylindres, pattes à trois articles qui prennent appui, antennes, élytres, ailes.
   LU.betes dessine ; LU.Luciole (Photinus, et le mâle de Lampyris) et LU.Femelle (Lampyris, sans ailes) portent la vie.
   Repère d'un insecte : tête vers +x, dos vers -y, unités de la peinture. */
'use strict';
var LU = typeof LU !== 'undefined' ? LU : require('./lu-base.js');
(function () {
  const TAU = Math.PI * 2, b01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), lisse = LU.lisse;
  /* un bruit lisse à une dimension : rien ne se répète, rien ne saute */
  const hz = (n) => { let t = Math.imul(n | 0, 0x9E3779B1); t = Math.imul(t ^ (t >>> 15), 0x85EBCA77); t = Math.imul(t ^ (t >>> 13), 0xC2B2AE3D); return ((t ^ (t >>> 16)) >>> 0) / 2147483648 - 1; };
  const onde = (x, g) => { const i = Math.floor(x), f = x - i, k = f * f * f * (f * (f * 6 - 15) + 10), a = hz(i * 73 + g * 9176), b = hz((i + 1) * 73 + g * 9176); return a + (b - a) * k; };
  LU.onde = onde;

  /* ────────── la planche : pièce → [x, y, largeur, hauteur] ────────── */
  const PL = 1024, PH = 512;
  const A = { fem: [0, 0, 640, 96], femTete: [0, 100, 62, 92], femPatte: [64, 100, 128, 20], abdo: [640, 0, 384, 96], abdoL: [640, 100, 384, 96], patte: [200, 100, 160, 20], antenne: [370, 100, 192, 12],
    thorax: [0, 200, 128, 117], thoraxL: [0, 322, 128, 117], prono: [140, 200, 92, 112], pronoL: [140, 322, 92, 112], tete: [240, 200, 62, 75], elytre: [330, 200, 324, 104], elytreL: [330, 310, 324, 104], aile: [680, 210, 228, 117] };
  /* demi-largeurs des corps, de la queue vers la tête */
  const DF = [6.5, 10.5, 15.8, 22.4, 28.1, 31.1, 33.4, 35.2, 35.9, 36.4, 36.9, 36.8, 35.8, 33.6, 30.8, 27.9, 24.9, 22.1, 19.3, 13.2, 6.0];
  const DA = [7.5, 13.4, 18.9, 20.9, 22.3, 23.6, 24.1, 24.3, 24.1, 23.9, 23.5, 23.1, 22.8];
  const bout = (u, r) => (u >= r ? 1 : Math.sqrt(Math.max(0.02, 1 - (1 - u / r) * (1 - u / r))));
  const large = (T, u) => { const x = b01(u) * (T.length - 1), i = Math.min(T.length - 2, x | 0); return T[i] + (T[i + 1] - T[i]) * (x - i); };

  /* ────────── le maillage et son nuanceur ────────── */
  const VS = `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;   /* x y u v ; travers, torsion, genre, ombre ; tangente, alpha, - */
uniform vec4 uVue; out vec2 vP; out vec2 vUv; out vec2 vS; out vec2 vT; out float vAl; flat out float vG; out float vO;
void main(){ vP = a.xy; vUv = a.zw; vS = b.xy; vG = b.z; vO = b.w; vT = c.xy; vAl = c.z; vec2 e = (a.xy - uVue.xy)/uVue.zw; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0.0, 1.0); }`;
  const FS = `
uniform sampler2D uA; uniform vec4 uLampe; /* x, y, force, portée */ uniform vec3 uAmb, uLum, uCiel; uniform vec2 uLant; /* lueur propre, seuil de la planche */
uniform float uT, uFondu, uGain, uOpaque;
in vec2 vP; in vec2 vUv; in vec2 vS; in vec2 vT; in float vAl; flat in float vG; in float vO; out vec4 o;
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  float s = clamp(vS.x, -1.0, 1.0), th = asin(s) + vS.y; vec2 uv = vUv;
  /* genres 1, 2 et 4 : un corps rond ; la torsion fait tourner la peinture autour de lui */
  if (vG > 0.5 && (vG < 2.5 || vG > 3.5)) uv.y = vUv.y + (0.5 + 0.485*sin(th))*96.0/512.0;
  vec4 a = texture(uA, uv, -0.5); a.a *= vAl*uOpaque; if (a.a < 0.01) discard;
  vec3 alb = pow(a.rgb, vec3(2.2)); float lm = dot(alb, vec3(0.3,0.6,0.1));
  vec2 e = vec2(1.5/1024.0, 1.5/512.0);
  vec2 g = vec2(texture(uA, uv+vec2(e.x,0.)).g - a.g, texture(uA, uv+vec2(0.,e.y)).g - a.g);
  vec2 t = normalize(vT + 1e-5), nd = vec2(-t.y, t.x);                         /* nd : vers le ventre */
  float z = sqrt(max(1.0 - s*s, 0.0));
  vec3 N = normalize(vec3(nd*s - (t*g.x + nd*g.y)*2.2, z + 0.25));
  vec2 d = uLampe.xy - vP; float q = dot(d,d)/(uLampe.w*uLampe.w), f = uLampe.z/pow(1.0 + q, 1.8);
  vec3 L = normalize(vec3(d, 0.42*uLampe.w));
  float dif = clamp((dot(N, L) + 0.30)/1.30, 0.0, 1.0), ras = pow(1.0 - z, 2.0)*max(dot(N.xy, normalize(d + 1e-3)), 0.0);
  float haut = max(-N.y, 0.0);
  vec3 c = alb*uAmb*(0.35 + 0.95*haut) + uCiel*haut*haut*(0.10 + lm) ;
  c += (mix(alb, vec3(lm), 0.25)*uGain*dif*dif + vec3(0.05)*ras + 0.10*pow(dif, 12.0)*(0.25 + lm))*uLum*f;
  c *= vO;
  if (vG > 0.5 && vG < 1.5) {   /* la femelle : deux bandes et deux points, sous les derniers anneaux */
    float u = vUv.x*1024.0/640.0, v = smoothstep(0.02, 0.55, sin(th));
    float l = max(smoothstep(0.150,0.163,u)*smoothstep(0.226,0.213,u), smoothstep(0.076,0.090,u)*smoothstep(0.150,0.138,u));
    l = max(l, 0.40*smoothstep(0.226,0.245,u)*smoothstep(0.300,0.270,u)); l = max(l, 0.8*smoothstep(0.020,0.008, length(vec2((u-0.052)*1.4, (abs(sin(th)-0.72)-0.0)*0.06))));
    float I = min(uLant.x, 1.0); l *= v;
    c = mix(c, vec3(0.33,0.76,0.040)*(0.55 + 1.3*sqrt(lm))*1.35*I + vec3(0.26,0.34,0.07)*pow(l, 3.0)*I*z*z, l*smoothstep(0.02,0.25,I)*0.95);
    c += vec3(0.10,0.22,0.02)*I*exp(-pow((u-0.15)/0.10, 2.0))*(0.25 + 0.75*v);   /* la lueur traverse la peau */
  }
  if (vG > 1.5 && vG < 2.5) {   /* Photinus : la lanterne peinte */
    float l = smoothstep(0.55,0.72,a.r)*smoothstep(0.50,0.68,a.g)*smoothstep(0.62,0.36,a.b); float I = uLant.x;
    c += uLum*l*0.02*vO; c = mix(c, vec3(0.92,0.98,0.030)*(0.25 + 0.75*z)*I*(0.16 + 1.9*lm*lm + 0.6*lm) + vec3(0.5,0.52,0.09)*I*I*z*z*lm*0.45, l*smoothstep(0.0,0.25,I)*vO);
    c += vec3(0.20,0.22,0.02)*I*exp(-pow((vUv.x*1024.0-640.0-62.0)/46.0, 2.0))*0.35*vO; }
  if (vG > 2.5 && vG < 3.5) c = c*1.2 + (uCiel*0.7 + uLum*f*0.12)*(0.25 + lm)*vO;            /* membrane des ailes */
  c = 1.0 - exp(-c*1.15); c = pow(max(c, 0.0), vec3(1.0/2.2))*uFondu + (h21(gl_FragCoord.xy + fract(uT)*71.0) - 0.5)/255.0;
  o = vec4(c*a.a, a.a);
}`;
  LU.betes = (gl) => {
    const P = LU.programme(gl, VS, FS), MAX = 6000, F = 12;
    const V = new Float32Array(MAX * F), I = new Uint16Array(MAX * 3), vao = gl.createVertexArray(), bv = gl.createBuffer(), bi = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bv); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, i * 16); }
    gl.bindVertexArray(null);
    let nv = 0, ni = 0, rc = 1, rs = 0, rx = 0, ry = 0, rk = 1;
    const som = (x, y, u, v, s, tw, g, o, tx, ty, al) => { const k = nv++ * F; V[k] = rx + rk * (rc * x - rs * y); V[k + 1] = ry + rk * (rs * x + rc * y); const q = rc * tx - rs * ty; ty = rs * tx + rc * ty; tx = q; V[k + 2] = u; V[k + 3] = v; V[k + 4] = s; V[k + 5] = tw; V[k + 6] = g; V[k + 7] = o; V[k + 8] = tx; V[k + 9] = ty; V[k + 10] = al; V[k + 11] = 0; };
    const B = {
      tex: null, vider() { nv = 0; ni = 0; B.repere(0, 0, 0, 1); }, get n() { return nv; },
      /* où poser les bêtes suivantes : origine, angle, échelle */
      repere(x, y, a, k) { rx = x; ry = y; rc = Math.cos(a); rs = Math.sin(a); rk = k; },
      /* un ruban le long de n points (X, Y), demi-largeurs L ; sens = côté du ventre ; T : torsion en chaque point (corps ronds) */
      ruban(r, X, Y, L, n, u0, u1, sens, genre, ombre, T, U) {
        if (nv + n * 2 > MAX) return; const d = nv;
        for (let i = 0; i < n; i++) {
          const a = i > 0 ? i - 1 : 0, b = i < n - 1 ? i + 1 : i; let tx = X[b] - X[a], ty = Y[b] - Y[a]; const q = Math.hypot(tx, ty) || 1; tx /= q; ty /= q;
          const nx = -ty * sens, ny = tx * sens, l = L[i], u = (r[0] + 1 + (r[2] - 2) * (U ? U[i] : u0 + (u1 - u0) * i / (n - 1))) / PL, rond = genre > 0.5 && genre !== 3;
          som(X[i] - nx * l, Y[i] - ny * l, u, (rond ? r[1] : r[1] + 0.6) / PH, -1, T ? T[i] : 0, genre, ombre, tx * sens, ty * sens, 1);
          som(X[i] + nx * l, Y[i] + ny * l, u, (rond ? r[1] : r[1] + r[3] - 0.6) / PH, 1, T ? T[i] : 0, genre, ombre, tx * sens, ty * sens, 1);
          if (i) { const k = d + i * 2; I[ni++] = k - 2; I[ni++] = k - 1; I[ni++] = k; I[ni++] = k; I[ni++] = k - 1; I[ni++] = k + 1; }
        }
      },
      /* une pièce plate : le coin haut-gauche (ox, oy) et ses deux côtés (ax, ay), (bx, by) ; un bombé du haut vers le bas */
      piece(r, ox, oy, ax, ay, bx, by, genre, ombre, bombe, alpha) {
        if (nv + 4 > MAX) return; const d = nv, q = Math.hypot(ax, ay) || 1, sg = ax * by - ay * bx < 0 ? -1 : 1, tx = ax / q * sg, ty = ay / q * sg;
        for (let i = 0; i < 4; i++) { const u = i & 1, v = i >> 1; som(ox + ax * u + bx * v, oy + ay * u + by * v, (r[0] + r[2] * u) / PL, (r[1] + r[3] * v) / PH, (v * 2 - 1) * bombe, 0, genre, ombre, tx, ty, alpha === undefined ? 1 : alpha); }
        I[ni++] = d; I[ni++] = d + 1; I[ni++] = d + 2; I[ni++] = d + 2; I[ni++] = d + 1; I[ni++] = d + 3;
      },
      /* o : vue, lampe [x, y, force, portée], ambiante, lumiere, ciel, lueur, t, fondu, gain */
      dessiner(o) {
        if (!ni) return; const u = P.u; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.uniform1i(u.uA, 0);
        gl.uniform4fv(u.uVue, o.vue); gl.uniform4fv(u.uLampe, o.lampe); gl.uniform3fv(u.uAmb, o.ambiante); gl.uniform3fv(u.uLum, o.lumiere); gl.uniform3fv(u.uCiel, o.ciel); gl.uniform2f(u.uLant, o.lueur, 0); gl.uniform1f(u.uT, o.t); gl.uniform1f(u.uFondu, o.fondu); gl.uniform1f(u.uGain, o.gain); gl.uniform1f(u.uOpaque, o.opaque === undefined ? 1 : o.opaque);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bv); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V, 0, nv * F); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, I, 0, ni);
        gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
      }
    };
    return B;
  };

  /* ────────── les pattes : chacune garde son appui, et ne le quitte que lorsqu'il est trop loin et que ses voisines portent ────────── */
  const VOIS = [[1, 3], [0, 2, 4], [1, 5], [0, 4], [1, 3, 5], [2, 4]];   /* 0-2 : côté proche, avant milieu arrière ; 3-5 : l'autre côté */
  class Pattes {
    constructor(o) { this.o = o; this.r = LU.graine(o.graine || 1); this.p = []; for (let i = 0; i < 6; i++) this.p.push({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, cx: 0, cy: 0, t: 1, d: 0.2, h: 8, attente: this.r() * 0.2, flane: 2 + this.r() * 6 }); this.pret = false; }
    /* repos de la patte i dans le monde ; sol(x, i) donne la hauteur */
    but(i, x, k, dir) { return x + dir * k * this.o.repos[i]; }
    poser(x, k, dir, sol) { for (let i = 0; i < 6; i++) { const p = this.p[i]; p.x = p.cx = this.but(i, x, k, dir) + (this.r() - 0.5) * this.o.pas * k * 0.7; p.y = sol(p.x, i); p.t = 1; p.vx = p.vy = 0; } this.pret = true; }
    pas(dt, x, vx, k, dir, sol, presse) {
      if (!this.pret) this.poser(x, k, dir, sol);
      const L = this.o.pas * k, sv = Math.abs(vx) > 0.6 * k ? Math.sign(vx) : 0; let leves = 0;
      for (const p of this.p) if (p.t < 1) leves++;
      for (let i = 0; i < 6; i++) {
        const p = this.p[i], home = this.but(i, x, k, dir);
        if (p.t < 1) {
          p.t = Math.min(1, p.t + dt / p.d); const u = p.t, a = u * u * (3 - 2 * u), h = Math.sin(Math.PI * Math.pow(u, 0.8)) * p.h;
          p.cx += (home + sv * L * p.av - p.cx) * Math.min(1, dt * 14) * (1 - u);          /* le but suit le corps, jusqu'au toucher */
          p.x = p.ax + (p.cx - p.ax) * a; p.y = p.ay + (sol(p.cx, i) - p.ay) * a - h;
          if (p.t >= 1) { p.y = sol(p.x, i); p.attente = 0.02 + this.r() * 0.05; }
          continue;
        }
        p.y = sol(p.x, i); p.attente -= dt; p.flane -= dt;
        const e = p.x - home, trop = sv ? e * sv < -L * (0.40 + 0.12 * onde(p.x * 0.3 + i, 5)) : Math.abs(e) > L * 0.62; let libre = leves < 3 && p.attente <= 0;
        for (const j of VOIS[i]) if (this.p[j].t < 0.85) libre = false;
        /* au repos : une patte se replace de temps en temps, sans raison */
        const flane = !sv && p.flane < 0; if (flane) p.flane = 2.5 + this.r() * 9;
        if (Math.abs(e) > L * 1.7 || (libre && (trop || flane))) { p.ax = p.x; p.ay = p.y; p.av = sv ? 0.42 + 0.16 * this.r() : (this.r() - 0.5) * 0.7; p.cx = home + sv * L * p.av + (sv ? 0 : (this.r() - 0.5) * L * 0.4); p.t = 0; p.d = LU.borne(L * 0.55 / (Math.abs(vx) + 1), 0.09, 0.26) * (0.85 + 0.3 * this.r()) * (presse || 1); p.h = this.o.leve * k * (0.7 + 0.6 * this.r()); leves++; }
      }
    }
    /* en l'air : elles pendent, traînent et se balancent */
    pendre(dt, f) { for (let i = 0; i < 6; i++) { const p = this.p[i]; f(i, p); p.vx += ((p.cx - p.x) * 260 - p.vx * 17) * dt; p.vy += ((p.cy - p.y) * 260 - p.vy * 17) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.t = 1; } this.pret = true; }
  }
  /* la patte dessinée : hanche → genou → cheville → bout ; genou vers le haut */
  const PX = new Float32Array(9), PY = new Float32Array(9), PL_ = new Float32Array(9), PU = new Float32Array(9);
  function patte(B, r, hx, hy, fx, fy, k, la, lb, lt, gros, dehors, ombre, frac, sol) {
    la *= k; lb *= k; lt *= k;
    let ax = fx - dehors * lt * 0.80, ay = fy - lt * (sol ? 0.42 : 0.55), dx = ax - hx, dy = ay - hy, d = Math.hypot(dx, dy); const max = (la + lb) * 0.985;
    if (d > max) { ax = hx + dx / d * max; ay = hy + dy / d * max; dx = ax - hx; dy = ay - hy; d = max; }
    const m = Math.max(Math.abs(la - lb) + 0.5, d), c = LU.borne((la * la + m * m - lb * lb) / (2 * la * m), -1, 1), a = Math.acos(c), base = Math.atan2(dy, dx);
    let s1 = Math.sin(base + a), s2 = Math.sin(base - a); const an = s1 < s2 ? base + a : base - a, gx = hx + Math.cos(an) * la, gy = hy + Math.sin(an) * la;
    const X = PX, Y = PY; X[0] = hx; Y[0] = hy; X[1] = (hx + gx) / 2; Y[1] = (hy + gy) / 2 - la * 0.02; X[2] = gx + (hx - gx) * 0.08; Y[2] = gy + (hy - gy) * 0.08; X[3] = gx + (ax - gx) * 0.08; Y[3] = gy + (ay - gy) * 0.08;
    X[4] = (gx + ax) / 2; Y[4] = (gy + ay) / 2; X[5] = ax; Y[5] = ay; X[6] = ax + (fx - ax) * 0.5; Y[6] = ay + (fy - ay) * 0.72; X[7] = fx; Y[7] = fy;
    const g = gros * k; PL_[0] = 6.3 * g; PL_[1] = 6.0 * g; PL_[2] = 4.8 * g; PL_[3] = 4.3 * g; PL_[4] = 3.9 * g; PL_[5] = 3.3 * g; PL_[6] = 2.8 * g; PL_[7] = 2.9 * g;
    PU[0] = 0; PU[1] = frac[0] * 0.5; PU[2] = frac[0] * 0.94; PU[3] = frac[0] * 1.06; PU[4] = (frac[0] + frac[1]) / 2; PU[5] = frac[1]; PU[6] = (frac[1] + 1) / 2; PU[7] = 1;
    B.ruban(r, X, Y, PL_, 8, 0, 1, 1, 0, ombre, null, PU);
  }
  /* une antenne : dix articles, l'angle se propage et la pointe traîne */
  const AX = new Float32Array(12), AY = new Float32Array(12), AL = new Float32Array(12);
  function antenne(B, x, y, an, courbe, L, gros, ombre) { const n = 11; let a = an; for (let i = 0; i < n; i++) { AX[i] = x; AY[i] = y; AL[i] = gros * (1 - 0.35 * i / n); a += courbe[0] / n + courbe[1] * (i / n) * 2 / n; x += Math.cos(a) * L / (n - 1); y += Math.sin(a) * L / (n - 1); } B.ruban(A.antenne, AX, AY, AL, n, 0, 1, 1, 0, ombre); }

  /* ────────── la luciole ailée (Photinus ; mâle de Lampyris avec o.lampyre) ────────── */
  const INC = 35 * Math.PI / 180, CI = Math.cos(INC), SI = Math.sin(INC);
  /* la peinture montre l'insecte penché de 35° : on le remet à plat, origine au milieu du thorax (908, 165) */
  const lx = (x, y) => (x - 908) * CI - (y - 165) * SI, ly = (x, y) => (x - 908) * SI + (y - 165) * CI;
  const HANCHES = [[950, 172], [932, 176], [892, 196]].map(([x, y]) => [lx(x, y), ly(x, y)]);
  const LONG = [[33, 37, 20], [36, 42, 21], [43, 50, 25]];
  const CX = new Float32Array(24), CY = new Float32Array(24), CL = new Float32Array(24), CT = new Float32Array(24), c2 = [0, 0];
  class Luciole {
    constructor(o) { o = o || {}; this.o = o; const g = this.g = o.graine || 1; this.r = LU.graine(g * 31 + 7); this.x = 0; this.y = 0; this.k = o.k || 1; this.dir = 1; this.pi = 0.1; this.t = this.r() * 50; this.vx = 0; this.vy = 0; this.ouvert = 0; this.ailes = 0; this.phase = 0; this.rentre = 0; this.tete = 0; this.courbe = 0; this.palpe = 0; this.vol = 0; this.appui = 0;
      this.pattes = new Pattes({ graine: g * 5 + 1, repos: [58, 14, -44, 62, 20, -36], pas: 30, leve: 11 }); }
    /* un point du corps → le monde */
    mx(x, y) { const c = Math.cos(this.pi), s = Math.sin(this.pi); const d = this.dir; return this.x + this.k * (d < 0 ? Math.min(d, -0.34) : Math.max(d, 0.34)) * (c * x + s * y); }   /* pendant le demi-tour, jamais tout à fait de face */
    my(x, y) { const c = Math.cos(this.pi), s = Math.sin(this.pi); return this.y + this.k * (-s * x + c * y); }
    pas(dt, sol) {
      this.t += dt; const t = this.t;
      if (this.vol > 0.5) {
        this.phase += dt * (31 + 3 * onde(t * 1.3, this.g + 3)); const k = this.k;
        this.pattes.pendre(dt, (i, p) => { const h = HANCHES[i % 3], loin = i > 2 ? 5 : 0, x = h[0] + [20, 2, -30][i % 3] + 3 * onde(t * 1.7 + i, this.g), y = h[1] + [40, 50, 52][i % 3] + 3 * onde(t * 2.1 + i * 3, this.g + 1); p.cx = this.mx(x + loin, y - loin) - this.vx * 0.05; p.cy = this.my(x + loin, y - loin) - this.vy * 0.03; });
      } else this.pattes.pas(dt, this.x, this.vx, this.k, this.dir < 0 ? -1 : 1, sol, this.presse);
    }
    piece(B, r, b, ombre, bombe, dx, dy, rot, px, py) {   /* une pièce de la peinture, posée à sa place, tournée de rot autour de (px, py) */
      const q = (X, Y) => { let x = lx(X, Y), y = ly(X, Y); if (rot) { const c = Math.cos(rot), s = Math.sin(rot), a = lx(px, py), e = ly(px, py); x -= a; y -= e; const u = c * x + s * y; y = -s * x + c * y + e; x = u + a; } return [this.mx(x + (dx || 0), y + (dy || 0)), this.my(x + (dx || 0), y + (dy || 0))]; };
      const o = q(b[0], b[1]), u = q(b[0] + b[2], b[1]), v = q(b[0], b[1] + b[3]); B.piece(r, o[0], o[1], u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], 0, ombre, bombe); }
    elytre(B, ouv, ombre, dx, dy) {
      /* fermé, il couvre l'abdomen ; ouvert, il se lève autour de l'épaule et montre sa largeur */
      const L = this.o.lampyre, a = -0.055 + ouv * (0.99 + 0.04 * onde(this.t * 9, this.g + 8)), c = Math.cos(a), s = Math.sin(a), l = 1 - 0.10 * ouv, e = 1 + 0.18 * ouv, hx = 1302, hy = 522, b = [1094, 500, 216, 69], CA = Math.cos(0.207), SA = Math.sin(0.207);
      const q = (X, Y) => { let x0 = X - hx, y0 = Y - hy, x = (x0 * CA - y0 * SA) * l, y = (x0 * SA + y0 * CA) * e; const u = x * c - y * s, w = x * s + y * c; const X_ = lx(921, 127) + u + dx, Y_ = ly(921, 127) + w + dy; return [this.mx(X_, Y_), this.my(X_, Y_)]; };
      const o = q(b[0], b[1]), u = q(b[0] + b[2], b[1]), v = q(b[0], b[1] + b[3]); B.piece(L ? A.elytreL : A.elytre, o[0], o[1], u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], 0, ombre, 0.85); }
    /* l'aile battante : à chaque image, quatre instants du battement, comme l'œil les fond */
    aile(B, dep, ombre, dx, dy, dec) {
      if (dep < 0.02) return; const n = 5, hx = lx(912, 140) + dx, hy = ly(912, 140) + dy, L = 172 * dep;
      for (let i = 0; i < n; i++) { const ph = (this.phase + dec + (i + 0.5 * onde(this.t * 40 + i * 7, this.g)) / n) * TAU, f = Math.sin(ph) * 0.88 * dep + 0.30, vr = Math.cos(ph);
        const sx = -(0.34 + 0.36 * Math.cos(f)) * L, sy = -Math.sin(f) * L * 0.95, cx = (-14 - 26 * Math.sin(f)) * dep - 6 * vr, cy = 58 * dep * (0.30 + 0.70 * Math.cos(f)) + 10 * vr;
        const q = (x, y) => [this.mx(x, y), this.my(x, y)], o = q(hx + sx - cx * 0.10, hy + sy - cy * 0.10), u = q(hx - cx * 0.10, hy - cy * 0.10), v = q(hx + sx + cx * 0.9, hy + sy + cy * 0.9);
        B.piece(A.aile, o[0], o[1], u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], 3, ombre, 0.3, (0.55 + 0.35 * (1 - Math.abs(vr))) * Math.min(1, dep * 1.5)); }
    }
    dessiner(B, ombre) {
      ombre = ombre || 1; const t = this.t, g = this.g, L = this.o.lampyre, k = this.k, S = this.dir < 0 ? -1 : 1, F = [0.305, 0.745], auSol = this.vol < 0.5;
      const souffle = 0.012 * Math.sin(t * 5.1 + onde(t, g) * 2);
      const ant = (loin) => { const v = this.palpe, x = lx(996, 126) - this.rentre * 10, y = ly(996, 126), hx = this.mx(x, y + this.tete * 8), hy = this.my(x, y + this.tete * 8);
        const m = 0.34 * onde(t * 0.9 + loin * 9, g + 11) + 0.16 * onde(t * 2.7 + loin * 5, g + 12) + v * 0.30 * Math.sin(t * 15 + loin * 2.2 + onde(t * 3, g) * 2), a = -(0.62 + loin * 0.30) - this.pi - m + this.vol * 0.35 + v * 0.45, dd = this.dir;
        c2[0] = 0.35 * onde(t * 1.3 + loin * 3, g + 14) + 0.25 + v * 0.2; c2[1] = 0.55 + 0.4 * onde(t * 1.9 + loin * 7, g + 15);
        const an = Math.atan2(Math.sin(a), Math.cos(a) * dd), s = dd < 0 ? -1 : 1; c2[0] *= s; c2[1] *= s; antenne(B, hx, hy, an, c2, 84 * k * (L ? 0.72 : 1), 2.7 * k, ombre * (loin ? 1.2 : 1.7)); };
      const jambe = (i) => { const h = HANCHES[i % 3], q = LONG[i % 3], loin = i > 2, p = this.pattes.p[i], hx = this.mx(h[0] + (loin ? 5 : 0), h[1] - (loin ? 6 : 0)), hy = this.my(h[0] + (loin ? 5 : 0), h[1] - (loin ? 6 : 0));
        patte(B, A.patte, hx, hy, p.x, p.y, k, q[0], q[1], q[2], 0.92, (i % 3 === 2 ? -1 : 1) * S, ombre * (loin ? 0.5 : 0.95), F, auSol); };
      ant(1); for (let i = 3; i < 6; i++) jambe(i);
      this.aile(B, this.ailes, ombre * 0.7, 6, -7, 0.03); if (this.ouvert > 0.03) this.elytre(B, this.ouvert * 0.92, ombre * 0.55, 8, -7);
      /* l'abdomen : il se courbe, bat, s'allonge */
      const n = 15, bx = lx(906, 175), by = ly(906, 175) - 7 * (1 - this.ouvert); let x = bx, y = by, a = Math.PI + 0.02 + 0.045 * (1 - this.ouvert); const l = 168 * (1 + souffle + 0.03 * this.courbe) / (n - 1);
      for (let i = n - 1; i >= 0; i--) { const q = 1 - i / (n - 1); CX[i] = this.mx(x, y); CY[i] = this.my(x, y); CL[i] = large(DA, i / (n - 1)) * bout(i / (n - 1), 0.09) * k * (1 + souffle * 1.6) * (1 - 0.10 * this.ouvert); CT[i] = 0.10 + 0.18 * this.courbe * q; const w = a - (this.courbe * 1.0 + 0.05 * onde(t * 0.7, g + 20)) * q * q * 1.1 - 0.10 * this.vol * q; x += Math.cos(w) * l; y += Math.sin(w) * l; }
      B.ruban(L ? A.abdoL : A.abdo, CX, CY, CL, n, 0, 1, S, L ? 4 : 2, ombre, CT);
      this.lx = (CX[2] + CX[3]) / 2; this.ly = (CY[2] + CY[3]) / 2 + 5 * k;
      this.piece(B, L ? A.thoraxL : A.thorax, [864, 132, 85, 78], ombre, 0.5);
      for (let i = 2; i >= 0; i--) jambe(i);
      this.piece(B, A.tete, [965, 109, 41, 50], ombre * (L ? 0.9 : 1), 0.4, -this.rentre * 11, this.rentre * 2, this.tete, 972, 132);
      ant(0);
      this.piece(B, L ? A.pronoL : A.prono, [917, 104, 61, 75], ombre, 0.55, 0, 0, this.tete * 0.25, 925, 135);
      this.aile(B, this.ailes, ombre, 0, 0, 0); this.elytre(B, this.ouvert, ombre, 0, 0);
    }
  }
  LU.Luciole = Luciole;

  /* ────────── la femelle du ver luisant : larve à six pattes, sans ailes ; son ventre porte la lanterne ────────── */
  const FH = [[0.905, 0], [0.825, 1], [0.745, 2]];
  class Femelle {
    constructor(o) { this.o = o; const g = this.g = o.graine || 3; this.r = LU.graine(g * 17 + 5); this.x = o.x; this.y0 = o.y; this.k = o.k || 1; this.dir = -1; this.t = 0; this.vx = 0; this.ax = o.x; this.bx = o.x; this.att = 1.5; this.allure = 0;
      this.leve = 0.5; this.tord = 0.4; this.vl = 0; this.vt = 0; this.sort = 0; this.palpe = 0; this.dresse = 0; this.gene = 0; this.appel = 0; this.vers = 0; this.lx = o.x; this.ly = o.y; this.y = o.y;
      this.cl = 0.8; this.ct = 0.6; this.tc = 0; this.cs = 0.5; this.ts = 0; this.lac = 0; this.tl = 6; this.ld = 0;
      this.pattes = new Pattes({ graine: g * 3 + 2, repos: [70, 42, 12, 74, 47, 18], pas: 17, leve: 7 }); }
    /* gene : le doigt trop près (0..1) ; appel : elle brille ; vers : le mâle est là (-1 à 1 : son côté, 0 : personne) */
    pas(dt, sol, gene, appel, vers) {
      this.t += dt; const t = this.t, r = this.r, g = this.g; this.gene = gene; this.appel += (appel - this.appel) * Math.min(1, dt * 1.2); this.vers += (vers - this.vers) * Math.min(1, dt * 0.9);
      /* de courtes marches, des arrêts ; dérangée, elle se fige */
      this.att -= dt;
      if (this.att < 0) { if (this.allure) { this.allure = 0; this.att = 1.2 + r() * 4.5; this.palpe = r() < 0.6 ? 0.8 + r() * 1.4 : 0; } else { this.bx = this.ax + (r() - 0.45) * 58; this.allure = 9 + r() * 12; this.att = 1.0 + r() * 2.2; } if (gene > 0.4) { this.allure = 0; this.att = 0.6; } }
      const but = this.bx - this.x, vc = this.allure && Math.abs(but) > 1.5 && gene < 0.4 ? Math.sign(but) * this.allure * (0.75 + 0.5 * onde(t * 2.3, g + 1)) * Math.min(1, Math.abs(but) / 7) : 0;
      this.vx += (vc - this.vx) * Math.min(1, dt * 5); this.x += this.vx * dt; this.y = sol(this.x, 0);
      this.pattes.pas(dt, this.x, this.vx, this.k, this.dir, sol, 1.25);
      /* l'abdomen : elle le relève, le balance et le tord pour montrer son ventre ; elle change souvent d'idée */
      this.tc -= dt; if (this.tc < 0) { this.tc = 0.9 + r() * 2.6; this.cl = 0.72 + r() * 0.62; this.ct = 0.45 + r() * 1.0; if (r() < 0.16) { this.cl *= 0.45; this.ct *= 0.5; } }
      const cl = (this.cl * (0.35 + 0.65 * this.appel) + 0.35 * Math.abs(this.vers)) * (1 - 0.88 * gene) - 0.10 * gene + 0.05 * onde(t * 1.7, g + 2), ct = (this.ct * (0.3 + 0.7 * this.appel) + 0.35 * Math.abs(this.vers)) * (1 - gene) + 0.10 * onde(t * 1.1, g + 3);
      this.vl += ((cl - this.leve) * 13 - this.vl * 5.6) * dt; this.leve += this.vl * dt; this.vt += ((ct - this.tord) * 11 - this.vt * 5.2) * dt; this.tord += this.vt * dt;
      /* le balancement de côté, par accès */
      this.tl -= dt; if (this.tl < 0) { this.lac = this.lac > 0 ? 0 : 1; this.tl = this.lac ? 1.5 + r() * 2.5 : 2 + r() * 5; } this.ld += ((this.lac * this.appel * (1 - gene)) - this.ld) * Math.min(1, dt * 2);
      /* la tête : cachée sous le bouclier, elle sort pour marcher et pour palper */
      this.palpe -= dt; this.ts -= dt; if (this.ts < 0) { this.ts = 0.8 + r() * 3.2; this.cs = r() < 0.35 ? 0.05 : 0.45 + r() * 0.55; }
      const cs = gene > 0.25 ? -0.15 : Math.max(this.cs, Math.abs(this.vx) > 2 ? 0.7 : 0, this.palpe > 0 ? 1 : 0); this.sort += (cs - this.sort) * Math.min(1, dt * (cs < this.sort ? 9 : 3.2));
      this.dresse += ((this.palpe > 0 ? 0.10 + 0.06 * onde(t * 2, g + 5) : 0.03 * onde(t * 0.8, g + 6)) - this.dresse) * Math.min(1, dt * 3);
      this.forme();
    }
    /* l'échine : 30 points de la queue (0) à la tête ; le thorax porte, l'abdomen part vers l'arrière */
    forme() {
      const n = 30, k = this.k, t = this.t, g = this.g, S = this.dir, L = 322 * k, cb = Math.min(1, Math.abs(this.vx) / 8);
      const X = CX2, Y = CY2, HL = CL2, T = CT2, h = 59 * k, base = this.y - h + 1.2 * k * onde(t * 0.9, g + 7) + 0.9 * k * cb * Math.sin(t * 9);
      /* vers l'avant depuis l'arrière du thorax */
      const iq = Math.round(0.72 * (n - 1)); let x = this.x, y = base + 1 * k, a = -0.02 + this.dresse, ds = L / (n - 1);
      for (let i = iq; i < n; i++) { const q = (i - iq) / (n - 1 - iq); X[i] = x; Y[i] = y; const w = a - 0.36 * q * q - 0.05 * q; x += S * Math.cos(w) * ds; y -= Math.sin(w) * ds; }
      x = this.x; y = base + 1 * k; const lat = this.ld * Math.sin(t * 3.1 + 0.8 * onde(t * 0.7, g + 9)) * 0.30;
      for (let i = iq - 1; i >= 0; i--) { const q = (iq - i) / iq, onq = 1 + 0.05 * (0.35 + cb) * Math.sin(t * (2.0 + 3.5 * cb) + q * 7) + 0.03 * onde(t * 0.6 + q * 2, g + 8);
        const w = -0.03 - 0.07 * Math.sin(Math.min(1, q * 1.7) * Math.PI) + this.leve * 1.75 * Math.pow(lisse(0.20, 1.05, q), 1.25) + 0.05 * onde(t * 0.8 + q * 1.5, g + 10) * q + lat * q * 0.6;
        x -= S * Math.cos(w) * ds * onq; y -= Math.sin(w) * ds * onq; X[i] = x; Y[i] = y; }
      for (let i = 0; i < n; i++) { const u = i / (n - 1), q = b01((iq - i) / iq); HL[i] = large(DF, u) * bout(u, 0.05) * k * (1 - 0.13 * this.leve * lisse(0.5, 0.9, q)) * (1 + 0.035 * Math.sin(t * (2.0 + 3.5 * cb) + q * 7 + 1.8) * q); T[i] = (this.tord * 0.95 + lat * 1.3) * lisse(0.15, 0.85, q) + 0.04; }
      const m = 4; this.lx = X[m] + (Y[m + 1] - Y[m - 1]) * 0; let tx = X[m + 1] - X[m - 1], ty = Y[m + 1] - Y[m - 1]; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d; const f = HL[m] * 0.55 * Math.sin(0.9 - 0.4 * T[m]); this.lx = X[m] - ty * S * f; this.ly = Y[m] + tx * S * f;
      this.visible = b01(0.45 + 0.55 * Math.sin(this.tord + 0.35) + 0.15 * this.leve); this.queue = [X[0], Y[0]];
    }
    dessiner(B) {
      const n = 30, k = this.k, S = this.dir, X = CX2, Y = CY2, HL = CL2, t = this.t, g = this.g, F = [0.42, 0.78]; this.forme();
      const jambe = (i) => { const j = i % 3, loin = i > 2, u = FH[j][0] * (n - 1), a = u | 0, f = u - a, hw = HL[a], hx = X[a] + (X[a + 1] - X[a]) * f + (loin ? S * 5 * k : 0), hy = Y[a] + (Y[a + 1] - Y[a]) * f + hw * (loin ? 0.45 : 0.62), p = this.pattes.p[i];
        patte(B, A.femPatte, hx, hy, p.x, p.y, k, 29, 31, 14, 0.92, (j === 2 ? -0.7 : 1) * S, loin ? 0.45 : 1, F, true); };
      for (let i = 3; i < 6; i++) jambe(i);
      /* la tête, sous le bouclier */
      const e = n - 1, tx = (X[e] - X[e - 2]), ty = (Y[e] - Y[e - 2]), q = Math.hypot(tx, ty), ux = tx / q, uy = ty / q, vx = -uy * S, vy = ux * S, hors = (this.sort * 15 - 17) * k, z = 0.80 * k, ox = X[e] + ux * hors, oy = Y[e] + uy * hors + 5 * k;
      const ant = (l) => { const m = 0.30 * onde(t * 1.1 + l * 4, g + 30) + (this.palpe > 0 ? 0.32 * Math.sin(t * 13 + l * 2.4) : 0), a = -(0.05 + 0.42 * l) - m; c2[0] = 0.7 * S; c2[1] = 0.5 * onde(t * 1.6 + l * 6, g + 31) * S; const px = ox + ux * 27 * k + vx * (2 - 6 * l) * k, py = oy + uy * 27 * k + vy * (2 - 6 * l) * k, an = Math.atan2(uy, ux) + a * S; antenne(B, px, py, an, c2, 24 * k * (0.5 + 0.5 * b01(this.sort + 0.3)), 2.3 * k, l ? 1.0 : 1.6); };
      ant(1);
      const bx = ox - ux * 6 * k - vx * 25 * k, by = oy - uy * 6 * k - vy * 25 * k; B.piece(A.femTete, bx, by, ux * 41 * z, uy * 41 * z, vx * 61 * z, vy * 61 * z, 0, 0.9, 0.5); ant(0);
      B.ruban(A.fem, X, Y, HL, n, 0, 1, S, 1, 1, CT2);
      for (let i = 2; i >= 0; i--) jambe(i);
    }
  }
  const CX2 = new Float32Array(32), CY2 = new Float32Array(32), CL2 = new Float32Array(32), CT2 = new Float32Array(32);
  LU.Femelle = Femelle;
})();
if (typeof module !== 'undefined') module.exports = LU;
