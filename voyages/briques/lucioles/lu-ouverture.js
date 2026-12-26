/* Les lucioles — l'ouverture : le noir, une seule luciole sur une feuille de noisetier, trois éclats, puis on recule. */
'use strict';
(function () {
  const DUREE = 13.5, ECLATS = [3.0, 4.15, 5.3];
  const lueur = (s) => (s < 0 ? 0 : s < 0.16 ? LU.lisse(0, 0.16, s) : Math.exp(-(s - 0.16) / 0.30));
  /* d'abord une lueur qui monte lentement près de la lanterne, puis trois battements */
  const intensite = (t) => { let I = 0.34 * LU.lisse(0.5, 2.5, t) * (1 - 0.6 * LU.lisse(2.55, 3.0, t)); for (const e of ECLATS) I += 0.85 * lueur(t - e); return Math.min(1.1, I + 0.3 * LU.lisse(6.0, 6.8, t)); };
  const portee = (t) => 55 + 75 * LU.lisse(0.5, 3.0, t) + 25 * LU.lisse(3, 6, t) + 160 * LU.lisse(6, 8.5, t);
  const VS = `uniform vec4 uRect; uniform vec2 uRes; out vec2 vUv;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)); vUv = c; vec2 p = (uRect.xy + c*uRect.zw)/uRes; gl_Position = vec4(p.x*2.0-1.0, 1.0-p.y*2.0, 0, 1); }`;
  const FS = `uniform sampler2D uA; uniform float uI, uAl, uT, uBete; uniform vec2 uLant; in vec2 vUv; out vec4 o;
const vec3 LUC = vec3(0.86, 0.92, 0.17);
uniform float uR;
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 uv = vUv;
  if (uBete > 0.5) { /* pattes et antennes qui cherchent */
    uv.x += sin(uT*4.3 + uv.x*23.0)*0.006*smoothstep(0.68, 0.95, uv.y) * step(0.3, uv.x);
    uv.y += sin(uT*3.1 + uv.x*9.0)*0.014*smoothstep(0.66, 0.95, uv.x)*smoothstep(0.55, 0.0, uv.y); }
  vec4 a = texture(uA, uv); vec3 alb = pow(a.rgb, vec3(2.2)), c; float al = a.a;
  vec2 ts = vec2(textureSize(uA, 0)); vec2 px = uv*ts, dl = uLant*ts - px; float d = length(dl); vec2 g = dl/(d+1e-3);
  if (uBete > 0.5) {
    float bord = clamp(a.a - texture(uA, uv + g*2.5/ts).a, 0.0, 1.0);
    float lant = smoothstep(0.55, 0.75, a.r)*smoothstep(0.55, 0.75, a.g)*smoothstep(0.6, 0.35, a.b)*(1.0-smoothstep(50.0, 90.0, d));
    c = alb*(vec3(0.012,0.017,0.035)*smoothstep(0.0,0.3,uI) + LUC*uI*(0.06 + 0.9/(1.0+d*d/2500.0))) + LUC*uI*bord*0.12 + vec3(0.85,1.0,0.25)*lant*uI*2.2;
    al *= smoothstep(0.0, 0.25, uI);
    c *= 1.0;
  } else {
    vec3 flou = pow(textureLod(uA, uv, 3.0).rgb, vec3(2.2));
    float lum = dot(alb, vec3(0.3,0.6,0.1)), lm = dot(flou, vec3(0.3,0.6,0.1));
    vec2 n = -vec2(texture(uA, uv+vec2(2.0/ts.x,0)).g - texture(uA, uv-vec2(2.0/ts.x,0)).g, texture(uA, uv+vec2(0,2.0/ts.y)).g - texture(uA, uv-vec2(0,2.0/ts.y)).g);
    float relief = clamp(1.0 + 5.0*dot(n, g), 0.15, 3.0);
    float det = clamp(pow((lum+0.015)/(lm+0.015), 1.7), 0.4, 2.6);
    float f = 1.0/pow(1.0 + d*d/(uR*uR), 2.6);
    float nerf = clamp((lum - lm)*14.0, 0.0, 1.0);
    c = mix(alb, vec3(lum), 0.35)*det*LUC*uI*f*(2.6 + 2.0*nerf)*relief;
    al = smoothstep(1.06, 0.82, length((uv - vec2(0.52,0.5))*vec2(1.82, 1.9))) * smoothstep(1.0, 0.93, uv.x) * smoothstep(0.0, 0.05, uv.x) * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.9, uv.y);
  }
  c = 1.0 - exp(-c*1.15); c = pow(c, vec3(1.0/2.2)) + (h21(gl_FragCoord.xy) - 0.5)/255.0;
  o = vec4(c*al*uAl, al*uAl*(uBete > 0.5 ? 1.0 : 0.96));
}`;
  LU.ouverture = {
    DUREE, intensite,
    creer(N, images) {
      const gl = N.gl, P = LU.programme(gl, VS, FS), feuille = LU.texture(gl, images.feuille), bete = LU.texture(gl, images.luciole);
      return function dessiner(t, W, H) {
        const r = LU.lisse(6.0, 10.5, t), voile = 1 - LU.lisse(6.4, 9.6, t);
        if (voile <= 0) return;
        const I = intensite(t), R = portee(t), ech = (1 - 0.8 * r) * (1 + 0.05 * (1 - LU.lisse(0, 6, t)));
        const fw = Math.max(W * 0.94, H * 1.38) * ech, fh = fw * 853 / 1280;
        /* la bête est en (720, 440) sur la feuille ; ce point glisse vers le bas à gauche pendant qu'on recule */
        const bx = W * (0.56 - 0.36 * r), by = H * (0.42 + 0.40 * r), x0 = bx - fw * 800 / 1280, y0 = by - fh * 255 / 853;
        const lw = fw * 0.27, lh = lw * 248 / 330, lx = bx - lw * 0.14, ly = by - lh * 0.83;
        gl.useProgram(P.p); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.u.uA, 0); gl.uniform2f(P.u.uRes, W, H); gl.uniform1f(P.u.uI, I); gl.uniform1f(P.u.uAl, voile); gl.uniform1f(P.u.uT, t);
        gl.bindTexture(gl.TEXTURE_2D, feuille); gl.uniform4f(P.u.uRect, x0, y0, fw, fh); gl.uniform2f(P.u.uLant, 800 / 1280, 255 / 853); gl.uniform1f(P.u.uR, R); gl.uniform1f(P.u.uBete, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindTexture(gl.TEXTURE_2D, bete); gl.uniform4f(P.u.uRect, lx, ly, lw, lh); gl.uniform2f(P.u.uLant, 0.14, 0.83); gl.uniform1f(P.u.uBete, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        /* le halo fin de la lanterne */
        N.points.n = 0; const d = N.points.data; d[0] = bx; d[1] = by; d[2] = fw * 0.0042; d[3] = I * 0.55 * voile; d[4] = 1; d[5] = 0; N.points.n = 1;
        gl.useProgram(N.P0.point.p); gl.uniform4f(N.P0.point.u.uVue, 0, 0, W, H); gl.uniform1f(N.P0.point.u.uFondu, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); N.points.dessiner();
        gl.disable(gl.BLEND);
      };
    }
  };
})();
