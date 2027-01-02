/* Lucarnes · le tube : la toile 640 × 480 sur un verre bombé (trame fine, balayage discret, halo, reflet de la cabane
   aux guirlandes). La lisibilité passe avant tout. La même courbure sert à retrouver le point touché. */
(function (g) {
  'use strict';
  const LU = g.LU, K = 0.022;
  const VS = `#version 300 es
  out vec2 v; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); v = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0, 1); }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 v; uniform sampler2D t; uniform float temps, allume, sobre; uniform vec4 ondes[4]; out vec4 o;
  vec2 bombe(vec2 u){ vec2 c = u * 2. - 1.; c *= 1. + ${K} * c.yx * c.yx; return c * .5 + .5; }
  void main(){
    vec2 u = bombe(v);
    vec2 c = v * 2. - 1.;
    float bord = smoothstep(0., .006, u.x) * smoothstep(1., .994, u.x) * smoothstep(0., .008, u.y) * smoothstep(1., .992, u.y);
    float onde = 0., eclat = 0.;
    for (int i = 0; i < 4; i++) {
      vec4 w = ondes[i];
      if (w.w <= 0.) continue;
      vec2 d = (u - w.xy) * vec2(1.333, 1.);
      float r = length(d) + 1e-4, a = exp(-pow((r - w.z * .95) / .035, 2.)) * max(0., 1. - w.z / .8);
      u += d / r * a * .018; onde += a; eclat += exp(-r * r * 160.) * max(0., 1. - w.z * 4.);
    }
    vec3 col = texture(t, u).rgb;
    col += onde * vec3(1., .88, .62) * .32 + eclat * vec3(1., .96, .85) * .8;
    vec3 halo = vec3(0);
    for (int i = 0; i < 8 && sobre < 1.5; i++) { float a = float(i) * .785; vec3 s = texture(t, u + vec2(cos(a) / 640., sin(a) / 480.) * (i % 2 == 0 ? 3. : 6.)).rgb; halo += max(s - .5, 0.); }
    col += halo * .075;
    float y = gl_FragCoord.y;
    col *= 1. - .085 * step(.66, fract(y / 3.));                                   // balayage
    float m = mod(gl_FragCoord.x, 3.);
    col *= m < 1. ? vec3(1.04, .975, .975) : m < 2. ? vec3(.975, 1.04, .975) : vec3(.975, .975, 1.04);   // trame
    col += .022 * smoothstep(.12, 0., abs(fract(v.y - temps * .11) - .5));          // la bande qui descend
    col *= 1.05 - .2 * dot(c * c, c * c);
    float l = 1. - smoothstep(0., .02, abs(v.y - .5) - allume * allume * .5);     // à l'allumage, une ligne qui s'ouvre
    col = col * l + (1. - allume) * l * .6;
    float r = 0.;                                                                    // le reflet de la cabane et de ses guirlandes
    vec3 reflet = vec3(0);
    for (int i = 0; i < 9; i++) {
      float f = float(i) / 8.;
      vec2 p = vec2(.04 + f * .36, .055 + .075 * sin(f * 3.1416));
      float d = length((v - p) * vec2(1.33, 1.));
      reflet += mix(vec3(1., .7, .3), vec3(1., .45, .4), mod(float(i), 3.) / 2.) * (smoothstep(.016, .004, d) * .16 + .0012 / (d * d * 30. + .02)) * (.85 + .15 * sin(temps * 1.7 + float(i) * 2.3));
    }
    float toit = abs(v.y - (.16 + abs(v.x - .86) * .9));
    reflet += vec3(1., .8, .55) * smoothstep(.006, 0., toit) * step(.74, v.x) * step(v.x, .97) * .05;
    col += reflet * .55;
    col += vec3(.75, .82, 1.) * .045 * smoothstep(.5, 0., length((v - vec2(.28, -.02)) * vec2(.7, 2.2)));
    o = vec4(col * bord, 1);
  }`;

  LU.ecran = function (toileSource) {
    const c = document.createElement('canvas');
    c.style.cssText = 'position:absolute;display:block;touch-action:none;border-radius:2.5%/3.5%;background:#05040c';
    let gl = null, prog, tex, u = {};
    const v4 = new Float32Array(16);
    function preparer() {
      gl = c.getContext('webgl2', { antialias: false, alpha: false });
      if (!gl) return;
      const nu = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
      prog = gl.createProgram(); gl.attachShader(prog, nu(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, nu(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      for (const n of ['temps', 'allume', 'sobre', 'ondes']) u[n] = gl.getUniformLocation(prog, n);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    }
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
    c.addEventListener('webglcontextrestored', () => preparer());
    preparer();
    const secours = gl ? null : c.getContext('2d');
    return {
      toile: c,
      dessiner(temps, allume, ondes, sobre) {
        const dpr = Math.min(g.devicePixelRatio || 1, 2);
        const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
        if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; }
        if (secours) { secours.drawImage(toileSource, 0, 0, c.width, c.height); return; }
        if (!gl) return;
        gl.viewport(0, 0, c.width, c.height);
        gl.useProgram(prog);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, toileSource);
        gl.uniform1f(u.temps, temps % 1000); gl.uniform1f(u.allume, allume); gl.uniform1f(u.sobre, sobre || 0);
        v4.fill(0);
        (ondes || []).slice(-4).forEach((w, i) => v4.set([w.x / 640, w.y / 480, w.age, 1], i * 4));
        gl.uniform4fv(u.ondes, v4);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      /* point de la page (relatif au verre) → point de la toile 640 × 480 */
      versToile(px, py) {
        const x = px / c.clientWidth * 2 - 1, y = py / c.clientHeight * 2 - 1;
        return [(x * (1 + K * y * y) * 0.5 + 0.5) * 640, (y * (1 + K * x * x) * 0.5 + 0.5) * 480];
      },
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
