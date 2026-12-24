/* Voyages · fumée — bouffées de fumée éclairées (WebGL 2), d'après les feux d'artifice : chaque bouffée est un disque de bruit dont le relief
   reçoit la lumière des sources voisines (flammes, éclats). Global FUMEE. Canvas transparent (alpha prémultiplié) : pose-le au-dessus de ta scène.
   const F = FUMEE.creer(canvas, { max: 600 });                               // null sans WebGL 2
   F.bouffee(x, y, r, { vx, vy, vie: 6, opacite: .5, couleur: '#8a8f98', croissance: 1.6, devant: false, graine });   // x, y, r en pixels CSS (y vers le bas)
   F.lumiere(i, { x, y, couleur: '#ffb060', force: 1, rayon: 200 })              // quatre lumières (i = 0..3) ; F.lumiere(i, null) l'éteint
   F.ambiance('#202838')                                                        // lumière de fond (le côté sans source)
   F.maj(dt, { vent: 12, flottabilite: 18, turbulence: 10 })                    // fait monter, grossir, pâlir ; retire les bouffées mortes
   F.dessiner(t)     F.n (bouffées vivantes)     F.vider()
   Couleurs de fumée suggérées : FUMEE.TEINTES = { blanche, grise, noire, brune, soufre } */
(function (g) {
  'use strict';
  const TEINTES = { blanche: '#e8ecef', grise: '#8a8f98', noire: '#2a2a2e', brune: '#6a5a4a', soufre: '#c9c27a' };
  const hex = (s) => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
  const VS = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform vec2 uRes;
out vec2 vQ; out vec4 vC; out vec2 vPos; out float vA;
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(-1., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(-1., 1.) : k == 3 ? vec2(-1., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  vec2 pos = aP.xy + cn * aP.z;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  vQ = cn; vC = aC; vPos = aP.xy; vA = aP.w;
}`;
  const FS = `#version 300 es
precision highp float;
in vec2 vQ; in vec4 vC; in vec2 vPos; in float vA;
uniform vec4 uLP[4]; uniform vec4 uLC[4]; uniform vec3 uAmb; uniform float uT, uDpr;
out vec4 o;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a * vn(p); p = p * 2.07 + 5.3; a *= .5; } return s; }
float champ(vec2 q, float s){ return fbm(q * 1.05 + vec2(s * 13.1, s * 7.7) + vec2(uT * .02, -uT * .03)); }
void main(){
  float r2 = dot(vQ, vQ); if (r2 >= 1.) discard;
  float s = vC.w, m = 1. - r2; m *= m;
  float n = champ(vQ, s);
  float d = m * smoothstep(.2, .8, n * .9 + m * .4);
  if (d < .003) discard;
  // relief : gradient du bruit comme normale, éclairé par les sources
  vec2 e = vec2(.16, 0.);
  vec2 gr = vec2(champ(vQ + e.xy, s) - champ(vQ - e.xy, s), champ(vQ + e.yx, s) - champ(vQ - e.yx, s)) / (2. * e.x);
  vec3 nr = normalize(vec3(-gr * .55 + vQ * .55, .9));
  vec3 lum = uAmb;
  for (int i = 0; i < 4; i++){
    if (uLC[i].a <= 0.) continue;
    vec2 dv = uLP[i].xy - vPos; float dist = length(dv) / max(uLP[i].z, 1.);
    vec3 L = normalize(vec3(dv / max(length(dv), 1.), .45));
    float dif = clamp(dot(nr, L) * .75 + .25, 0., 1.);
    lum += uLC[i].rgb * uLC[i].a * dif / (1. + dist * dist * 1.6);
  }
  vec3 col = vC.rgb * lum;
  float a = d * vA;
  o = vec4(col * a, a);
}`;
  function creer(canvas, opt) {
    opt = opt || {}; const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
    const MAX = opt.max || 600; let prog, loc, vao, buf, perdu = false;
    const P = []; const lights = [null, null, null, null]; let amb = [.12, .13, .16], temps = 0;
    function monter() {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      loc = {}; ['uRes', 'uLP', 'uLC', 'uAmb', 'uT', 'uDpr'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });
      vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MAX * 8 * 4, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
    }
    monter();
    if (g.SOCLE && g.SOCLE.gardeGL) g.SOCLE.gardeGL(canvas, { perdu() { perdu = true; }, restaure() { monter(); perdu = false; } });
    const F = {
      canvas, get n() { return P.length; },
      bouffee(x, y, r, o) {
        o = o || {}; if (P.length >= MAX) P.shift(); const c = hex(o.couleur || TEINTES.grise);
        P.push({ x, y, r, r0: r, vx: o.vx || 0, vy: o.vy == null ? -10 : o.vy, age: 0, vie: o.vie || 6, op: o.opacite == null ? .5 : o.opacite, cr: o.croissance == null ? 1.6 : o.croissance, c, s: o.graine == null ? Math.random() * 100 : o.graine });
      },
      lumiere(i, l) { lights[i] = l ? { x: l.x, y: l.y, c: hex(l.couleur || '#ffb060'), k: l.force == null ? 1 : l.force, r: l.rayon || 200 } : null; },
      ambiance(c) { amb = hex(c); }, vider() { P.length = 0; },
      maj(dt, o) {
        o = o || {}; const vent = o.vent || 0, fl = o.flottabilite == null ? 18 : o.flottabilite, tu = o.turbulence == null ? 10 : o.turbulence; temps += dt;
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i]; p.age += dt; if (p.age >= p.vie) { P.splice(i, 1); continue; }
          const k = p.age / p.vie;
          p.vy += (-fl * (1 - k) - p.vy * .35) * dt; p.vx += ((vent - p.vx) * .4 + (Math.sin(temps * .9 + p.s) + Math.sin(temps * 1.7 + p.s * 2.3)) * tu * .5) * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.r = p.r0 * (1 + (p.cr - 1) * Math.sqrt(k));
        }
      },
      dessiner(t) {
        if (perdu) return; const d = Math.min(g.devicePixelRatio || 1, 2), w = canvas.clientWidth ? Math.max(1, Math.round(canvas.clientWidth * d)) : canvas.width, h = canvas.clientHeight ? Math.max(1, Math.round(canvas.clientHeight * d)) : canvas.height; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!P.length) return;
        const D = new Float32Array(P.length * 8); P.forEach((p, i) => { const k = p.age / p.vie, a = p.op * Math.min(1, p.age * 2.5) * (1 - k * k); D.set([p.x * d, p.y * d, p.r * d, a, p.c[0], p.c[1], p.c[2], p.s], i * 8); });
        const LP = new Float32Array(16), LC = new Float32Array(16); lights.forEach((l, i) => { if (!l) return; LP.set([l.x * d, l.y * d, l.r * d, 0], i * 4); LC.set([l.c[0], l.c[1], l.c[2], l.k], i * 4); });
        gl.useProgram(prog); gl.uniform2f(loc.uRes, w, h); gl.uniform4fv(loc.uLP, LP); gl.uniform4fv(loc.uLC, LC); gl.uniform3f(loc.uAmb, amb[0], amb[1], amb[2]); gl.uniform1f(loc.uT, t == null ? temps : t); gl.uniform1f(loc.uDpr, d);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, P.length); gl.bindVertexArray(null);
      },
      detruire() { try { gl.deleteProgram(prog); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); } catch (e) { /* */ } }
    };
    return F;
  }
  g.FUMEE = { creer, TEINTES, hex };
})(typeof window !== 'undefined' ? window : globalThis);
