/* Les lucioles — l'ouverture : le noir, une seule luciole qui grimpe sur une feuille de noisetier, trois éclats au bord, puis
   elle ouvre ses élytres et s'envole pendant qu'on recule. */
'use strict';
(function () {
  const DUREE = 13.5, ECLATS = [3.0, 4.15, 5.3], ENVOL = 6.22;
  const lueur = (s) => (s < 0 ? 0 : s < 0.16 ? LU.lisse(0, 0.16, s) : Math.exp(-(s - 0.16) / 0.30));
  /* d'abord une lueur qui monte lentement près de la lanterne, puis trois battements */
  const intensite = (t) => { let I = 0.34 * LU.lisse(0.5, 2.5, t) * (1 - 0.6 * LU.lisse(2.55, 3.0, t)); for (const e of ECLATS) I += 0.85 * lueur(t - e); return Math.min(1.1, I + 0.42 * LU.lisse(5.9, 6.7, t) + 0.35 * lueur(t - 7.05) + 0.35 * lueur(t - 7.6) + 0.35 * lueur(t - 8.15)); };
  const portee = (t) => 55 + 75 * LU.lisse(0.5, 3.0, t) + 25 * LU.lisse(3, 6, t) + 160 * LU.lisse(6, 8.5, t);
  const VS = `uniform vec4 uRect; uniform vec2 uRes; out vec2 vUv;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)); vUv = c; vec2 p = (uRect.xy + c*uRect.zw)/uRes; gl_Position = vec4(p.x*2.0-1.0, 1.0-p.y*2.0, 0, 1); }`;
  /* la matière de la feuille (couleur, nervures, relief) est calculée une seule fois */
  const FS_CUIT = `uniform sampler2D uA; uniform float uQuoi; out vec4 o;
void main(){ vec2 ts = vec2(textureSize(uA, 0)), uv = gl_FragCoord.xy/ts; vec3 alb = pow(textureLod(uA, uv, 0.0).rgb, vec3(2.2)), flou = pow(textureLod(uA, uv, 3.0).rgb, vec3(2.2));
  float lum = dot(alb, vec3(0.3,0.6,0.1)), lm = dot(flou, vec3(0.3,0.6,0.1));
  float det = clamp(pow((lum+0.015)/(lm+0.015), 1.7), 0.4, 2.6), nerf = clamp((lum - lm)*14.0, 0.0, 1.0);
  if (uQuoi < 0.5) { o = vec4(sqrt(mix(alb, vec3(lum), 0.35)*det*(2.6 + 2.0*nerf)/4.0), 1.0); return; }
  vec2 n = -vec2(textureLod(uA, uv+vec2(2.0/ts.x,0), 0.0).g - textureLod(uA, uv-vec2(2.0/ts.x,0), 0.0).g, textureLod(uA, uv+vec2(0,2.0/ts.y), 0.0).g - textureLod(uA, uv-vec2(0,2.0/ts.y), 0.0).g);
  o = vec4(n + 0.5, 0.0, 1.0); }`;
  const FS = `uniform sampler2D uA, uN; uniform float uI, uAl, uR; uniform vec2 uLant; uniform vec4 uOmbre; in vec2 vUv; out vec4 o;
const vec3 LUC = vec3(0.86, 0.92, 0.17);
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 uv = vUv; if (uv.x < 0.0 || uv.x > 1.0) discard;
  float al = smoothstep(1.06, 0.82, length((uv - vec2(0.52,0.5))*vec2(1.82, 1.9))) * smoothstep(1.0, 0.93, uv.x) * smoothstep(0.0, 0.05, uv.x) * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.9, uv.y);
  vec3 c = vec3(0.0);
  if (al > 0.0) { vec2 ts = vec2(1280.0, 853.0), dl = uLant*ts - uv*ts; float d = length(dl);
    vec3 m = texture(uA, uv).rgb; vec2 n = texture(uN, uv).rg - 0.5;
    c = m*m*4.0*LUC*uI/pow(1.0 + d*d/(uR*uR), 2.6)*clamp(1.0 + 5.0*dot(n, dl/(d+1e-3)), 0.15, 3.0);
    /* l'ombre de la bête sur la feuille : elle s'élargit et pâlit quand elle s'envole */
    vec2 q = uv*ts - uOmbre.xy; q = vec2(0.878*q.x - 0.479*q.y, 0.479*q.x + 0.878*q.y)/(vec2(150.0, 34.0)*uOmbre.z); c *= 1.0 - uOmbre.w*exp(-dot(q,q)*1.6); }
  c = 1.0 - exp(-c*1.15); c = pow(c, vec3(1.0/2.2)) + (h21(gl_FragCoord.xy) - 0.5)/255.0;
  o = vec4(c*al*uAl, al*uAl*0.96);
}`;
  /* le chemin de l'envol, dans le repère de la pente : instant, le long, vers le haut */
  const AIR = [[ENVOL - 0.3, -14, 8], [ENVOL, 0, 0], [6.6, 34, 66], [7.05, -70, 170], [7.6, -250, 120], [8.15, -190, 10], [8.7, 60, 130], [9.2, 330, 300], [9.9, 700, 470], [11, 1200, 600]];
  const cat = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  const air = (t, k) => { let i = 1; while (i < AIR.length - 3 && t > AIR[i + 1][0]) i++; const a = AIR[i - 1], b = AIR[i], c = AIR[i + 1], d = AIR[i + 2]; return cat(a[k], b[k], c[k], d[k], LU.borne((t - b[0]) / (c[0] - b[0]), 0, 1)); };
  const PENTE = -0.50, DX = 806, DY = 318;   /* le point d'où elle part, sur la feuille (1280 × 853) */
  LU.ouverture = {
    DUREE, intensite,
    * creer(N, T) {
      const gl = N.gl, P = LU.programme(gl, VS, FS), cuit = LU.programme(gl, VS_PLEIN, FS_CUIT); yield;
      const brute = T.feuille;
      const matiere = LU.cuire(gl, cuit, 1280, 853, (u) => { gl.bindTexture(gl.TEXTURE_2D, brute); gl.uniform1i(u.uA, 0); gl.uniform1f(u.uQuoi, 0); }), relief = LU.cuire(gl, cuit, 1280, 853, (u) => { gl.bindTexture(gl.TEXTURE_2D, brute); gl.uniform1i(u.uA, 0); gl.uniform1f(u.uQuoi, 1); });
      gl.deleteTexture(brute); yield;
      const b = new LU.Luciole({ graine: 12, k: 1.02 }), H = 66 * b.k, sol = (x, i) => (i > 2 ? -8 : 4) + 1.5 * Math.sin(x * 0.07);
      const FIN = 0, M = [[0.7, 1.75], [2.0, 2.65], [3.45, 3.98], [4.6, 5.12]];   /* les petites marches, entre les éclats */
      let fait = 0; b.x = FIN - 235; b.y = -H; b.pi = 0.02; b.dir = 1;
      const reg = { vue: new Float32Array(4), lampe: new Float32Array(4), ambiante: new Float32Array([0.013, 0.019, 0.036]), lumiere: new Float32Array([0.86, 0.92, 0.17]), ciel: new Float32Array([0.0035, 0.0070, 0.0160]), lueur: 0, t: 0, fondu: 1, gain: 1.8 };
      const pas = (dt) => {
        fait += dt; const t = fait, on = LU.onde; let v = 0;
        if (t < ENVOL) {
          for (const m of M) if (t > m[0] && t < m[1]) v = (88 + 26 * on(t * 3, 4)) * LU.lisse(m[0], m[0] + 0.15, t) * (1 - LU.lisse(m[1] - 0.18, m[1], t));
          if (b.x > FIN) v *= 0.2;
          b.vx += (v - b.vx) * Math.min(1, dt * 12); b.x += b.vx * dt;
          const I = intensite(t), pousse = LU.lisse(ENVOL - 0.16, ENVOL, t), ploie = LU.lisse(ENVOL - 0.5, ENVOL - 0.18, t) * (1 - pousse);
          b.y = -H + 1.4 * Math.sin(t * 16) * Math.min(1, b.vx / 40) + 1.2 * on(t * 1.1, 6) + 13 * ploie - 12 * pousse;
          b.pi += (0.03 + 0.04 * on(t * 0.9, 7) + 0.26 * LU.lisse(5.6, 6.1, t) - b.pi) * Math.min(1, dt * 7);
          b.courbe += ((I > 0.45 ? -0.34 : 0.06) + 0.12 * on(t * 1.2, 8) - b.courbe) * Math.min(1, dt * 7);
          b.palpe += ((v < 5 && on(t * 0.8, 9) > -0.1 && t < 5.6 ? 1 : 0) - b.palpe) * Math.min(1, dt * 8);
          b.tete += (0.26 * on(t * 1.1, 10) - b.tete) * Math.min(1, dt * 5); b.rentre += (0.12 + 0.2 * on(t * 0.6, 11) - b.rentre) * Math.min(1, dt * 4);
          b.ouvert = LU.lisse(5.62, 5.98, t); b.ailes = LU.lisse(5.86, 6.14, t); b.vol = 0; if (b.ailes > 0.5) b.phase += dt * 30;
          b.sx = b.x; b.sy = b.y; b.pas(dt, sol);
        } else {
          const nx = b.sx + air(t, 1) + 9 * on(t * 2.3, 12), ny = b.sy - air(t, 2) + 9 * on(t * 2.6, 13); b.vx += ((nx - b.x) / dt - b.vx) * Math.min(1, dt * 14); b.vy += ((ny - b.y) / dt - b.vy) * Math.min(1, dt * 14); b.x += b.vx * dt; b.y += b.vy * dt;
          b.vol = 1; b.ouvert = 1; b.ailes = 1; const c = b.vx < -70 ? -1 : b.vx > 40 ? 1 : b.dir; b.dir = LU.borne(b.dir + LU.borne(c - b.dir, -dt * 7, dt * 7), -1, 1);
          /* le corps suit : la pente du repère compte dans l'assiette */
          const p = 0.55 - 0.0007 * Math.abs(b.vx); b.pi += ((b.dir > 0 ? p + PENTE : p - PENTE) - b.pi) * Math.min(1, dt * 6); b.courbe += (0.15 - b.courbe) * dt * 4; b.palpe = 0; b.pas(dt, sol);
        }
      };
      return function dessiner(t, W, H_) {
        let n = 0; while (fait < t && n++ < 900) pas(1 / 60);
        const r = LU.lisse(6.0, 10.5, t), voile = 1 - LU.lisse(6.4, 9.6, t);
        if (voile <= 0) return;
        const I = intensite(t), R = portee(t), ech = (1 - 0.8 * r) * (1 + 0.05 * (1 - LU.lisse(0, 6, t)));
        const fw = Math.max(W * 0.94, H_ * 1.38) * ech, fh = fw * 853 / 1280, u = fw / 1280;
        /* le bord de la feuille glisse vers le bas à gauche pendant qu'on recule */
        const bx = W * (0.56 - 0.36 * r), by = H_ * (0.42 + 0.40 * r), x0 = bx - 800 * u, y0 = by - 255 * u;
        const B = N.betes, loin = 1 - 0.72 * LU.lisse(7.9, 9.5, t), ca = Math.cos(PENTE), sa = Math.sin(PENTE);
        const vers = (x, y) => [DX + ca * x - sa * y, DY + sa * x + ca * y];      /* pente → feuille */
        B.vider();
        /* en s'éloignant elle rapetisse autour d'elle-même */
        const o = vers(b.x, b.y); B.repere(x0 + (o[0] - (ca * b.x - sa * b.y) * loin) * u, y0 + (o[1] - (sa * b.x + ca * b.y) * loin) * u, PENTE, u * loin); b.dessiner(B, 1);
        const lp = [o[0] + (ca * (b.lx - b.x) - sa * (b.ly - b.y)) * loin, o[1] + (sa * (b.lx - b.x) + ca * (b.ly - b.y)) * loin];
        const haut = Math.max(0, -b.y - 66), pres = 1 / (1 + Math.pow(haut / 260, 2));
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, relief); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, matiere); gl.uniform1i(P.u.uA, 0); gl.uniform1i(P.u.uN, 1); gl.uniform2f(P.u.uRes, W, H_); gl.uniform1f(P.u.uI, I * (0.35 + 0.65 * pres)); gl.uniform1f(P.u.uAl, voile);
        gl.uniform4f(P.u.uRect, x0, y0, fw, fh); gl.uniform2f(P.u.uLant, lp[0] / 1280, lp[1] / 853); gl.uniform1f(P.u.uR, R + haut * 0.5); { const p = vers(b.x - 22 * b.dir, -2), e = 1 + haut / 160; gl.uniform4f(P.u.uOmbre, p[0], p[1], e, 0.62 / (e * e)); } gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        reg.vue[2] = W; reg.vue[3] = H_; const lx = x0 + lp[0] * u, ly = y0 + lp[1] * u, l = reg.lampe; l[0] = lx; l[1] = ly; l[2] = I * 0.95; l[3] = 175 * u * (0.6 + 0.4 * loin); reg.lueur = I; reg.t = t; reg.fondu = LU.lisse(0.2, 2.2, t) * (1 - LU.lisse(9.0, 9.6, t)); reg.opaque = 1 - LU.lisse(8.8, 9.6, t); B.dessiner(reg);
        /* le halo fin de la lanterne */
        N.points.n = 0; const d = N.points.data; d[0] = lx; d[1] = ly; d[2] = fw * 0.0042 * (0.5 + 0.5 * loin); d[3] = Math.min(1, I * 0.55 + 0.4 * (1 - loin)) * (1 - LU.lisse(9.2, 9.6, t)); d[4] = 1; d[5] = 2; N.points.n = 1;
        N.point2D(W, H_); gl.disable(gl.BLEND);
      };
    }
  };
  const VS_PLEIN = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
})();
