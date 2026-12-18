// Arachnofolies — WebGL : compilation des nuanceurs (compileShader, createProgram), fond d'aube procédural
// (BG_VS, BG_FS : prairie floue, soleil bas, bokeh, brume en psrdnoise ; nuit étoilée, songe psychédélique et
// kaléidoscope pour les points d'accroche des songes) et son rendu (BgGL), repli 2D du fond (drawFallbackBg).
// Le fond est rendu en basse résolution sur son propre canevas ; ar-rosee.js le relit comme texture pour la
// réfraction renversée des gouttes.
// Dépend de : ar-outils.js (cam, sunScreenUV, AR).
'use strict';

// ---------- Compilation ----------
function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('Shader error:', gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}
function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  gl.attachShader(p, vs); gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.warn('Link error:', gl.getProgramInfoLog(p));
    gl.deleteProgram(p);
    return null;
  }
  return p;
}
const BG_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = gl_VertexID == 0 ? vec2(-1.0,-1.0) : (gl_VertexID == 1 ? vec2(3.0,-1.0) : vec2(-1.0,3.0));
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uGaze;
uniform vec3 uCam; // x, y, zoom
uniform float uNight;
uniform float uPsy;
uniform float uPsyPulse;
uniform float uKaleido;

// psrdnoise (c) 2021 Stefan Gustavson and Ian McEwan
// Published under the MIT license. https://github.com/stegu/psrdnoise/
float psrdnoise(vec2 x, vec2 period, float alpha, out vec2 gradient) {
  vec2 uv = vec2(x.x + x.y*0.5, x.y);
  vec2 i0 = floor(uv);
  vec2 f0 = fract(uv);
  float cmp = step(f0.y, f0.x);
  vec2 o1 = vec2(cmp, 1.0-cmp);
  vec2 i1 = i0 + o1;
  vec2 i2 = i0 + vec2(1.0, 1.0);
  vec2 v0 = vec2(i0.x - i0.y * 0.5, i0.y);
  vec2 v1 = vec2(v0.x + o1.x - o1.y * 0.5, v0.y + o1.y);
  vec2 v2 = vec2(v0.x + 0.5, v0.y + 1.0);
  vec2 x0 = x - v0;
  vec2 x1 = x - v1;
  vec2 x2 = x - v2;
  vec3 iu = vec3(i0.x, i1.x, i2.x);
  vec3 iv = vec3(i0.y, i1.y, i2.y);
  vec3 hash = mod(iu, 289.0);
  hash = mod((hash*51.0 + 2.0)*hash + iv, 289.0);
  hash = mod((hash*34.0 + 10.0)*hash, 289.0);
  vec3 psi = hash * 0.07482 + alpha;
  vec2 g0 = vec2(cos(psi.x), sin(psi.x));
  vec2 g1 = vec2(cos(psi.y), sin(psi.y));
  vec2 g2 = vec2(cos(psi.z), sin(psi.z));
  vec3 w = max(0.8 - vec3(dot(x0,x0), dot(x1,x1), dot(x2,x2)), 0.0);
  vec3 w2 = w * w;
  vec3 w4 = w2 * w2;
  vec3 gdotx = vec3(dot(g0,x0), dot(g1,x1), dot(g2,x2));
  float n = dot(w4, gdotx);
  vec3 w3 = w2 * w;
  vec3 dw = -8.0 * w3 * gdotx;
  gradient = 10.9 * (w4.x*g0 + dw.x*x0 + w4.y*g1 + dw.y*x1 + w4.z*g2 + dw.z*x2);
  return 10.9 * n;
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// Creamy macro lens bokeh circle with subtle edge ring
float bokehDisc(vec2 p, vec2 c, float r, float softness) {
  float d = length(p - c);
  float fill = 1.0 - smoothstep(r - softness, r + softness, d);
  float rq = (d - r * 0.86) / (softness * 0.72 + 0.004);
  float ring = exp(-(rq * rq)) * 0.42;
  return fill * (0.62 + 0.38 * (d / (r + 1e-4))) + ring;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y); // top-down matching Canvas2D
  float asp = uRes.x / max(uRes.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * asp, uv.y - 0.5);

  // Subtle camera pan & parallax shift (deep distant meadow moves slowly)
  vec2 pan = uCam.xy * 0.00018 + uGaze * 0.055;
  vec2 dp = p + pan;

  // Base shadow palette: velvety moss & deep dawn forest green (left/center dark for silk pop)
  vec3 colDeep = vec3(0.028, 0.056, 0.044);
  vec3 colMoss = vec3(0.068, 0.118, 0.078);
  vec3 colBlue = vec3(0.062, 0.098, 0.108);
  vec3 col = mix(colBlue, colDeep, smoothstep(0.05, 0.85, uv.y));
  col = mix(col, colMoss, smoothstep(-0.6, 0.55, dp.x) * smoothstep(0.95, 0.15, uv.y));

  // Soft out-of-focus meadow foliage masses via psrdnoise
  vec2 g1, g2;
  float n1 = psrdnoise(dp * vec2(2.3, 1.7) + vec2(0.0, uTime * 0.012), vec2(0.0), uTime * 0.06, g1);
  float n2 = psrdnoise(dp * vec2(4.8, 3.6) - g1 * 0.18 + vec2(uTime * 0.018, -uTime * 0.008), vec2(0.0), -uTime * 0.08, g2);
  float foliage = smoothstep(-0.35, 0.65, n1 * 0.65 + n2 * 0.35);
  col = mix(col * 0.72, col + vec3(0.055, 0.092, 0.042), foliage * (0.45 + 0.4 * uv.y));

  // Soft vertical blurred distant reeds/grass stalks
  vec2 rp = p + pan * 1.65;
  float reedBand = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float rx = -0.82 + fi * 0.34 + sin(fi * 4.1) * 0.08;
    float tilt = sin(fi * 2.7) * 0.14 + sin(uTime * 0.45 + fi * 1.7) * 0.012 * (1.0 - uv.y);
    float w = 0.022 + mod(fi, 3.0) * 0.014;
    float dist = abs(rp.x - (rx + (uv.y - 0.5) * tilt));
    reedBand += (1.0 - smoothstep(w * 0.3, w * 2.4, dist)) * 0.24;
  }
  col *= (1.0 - clamp(reedBand, 0.0, 0.58));

  // Morning sun clearing in upper right — bright enough to softly swallow silk directly in front
  vec2 sunUv = vec2(0.80 - uGaze.x * 0.075 - uCam.x * 0.00009,
                    0.21 - uGaze.y * 0.06  - uCam.y * 0.00009);
  vec2 sunP = vec2((sunUv.x - 0.5) * asp, sunUv.y - 0.5);
  vec2 ds = p - sunP;
  float sd = length(ds);
  float sunCore = exp(-sd * sd * 9.5);
  float sunHalo = exp(-sd * sd * 2.1);
  float sunWide = exp(-sd * sd * 0.55);

  // Subtle diagonal golden sunbeams from the clearing
  float ang = atan(ds.y, ds.x);
  float rays = 0.5 + 0.5 * sin(ang * 9.0 + n1 * 1.6 + uTime * 0.08);
  rays *= smoothstep(1.3, 0.08, sd) * smoothstep(-0.3, 0.9, -ds.x + ds.y * 0.6);

  vec3 warmGold = vec3(0.98, 0.80, 0.46);
  vec3 paleDawn = vec3(1.00, 0.94, 0.78);
  vec3 oliveGlow = vec3(0.46, 0.44, 0.18);
  col += oliveGlow * sunWide * 0.36;
  col += warmGold * sunHalo * 0.52;
  col += paleDawn * sunCore * 0.82;
  col += warmGold * rays * 0.085;

  // Cool sky-dew hint top-left for chromatic balance
  vec2 coolP = vec2((-0.38 - uGaze.x * 0.04) * asp, -0.34 - uGaze.y * 0.03);
  float cd = length(p - coolP);
  col += vec3(0.14, 0.24, 0.26) * exp(-cd * cd * 3.0) * 0.55;

  // Creamy sunlit bokeh discs (dew on far meadow grass)
  float zoomBokeh = 1.0 + clamp(uCam.z - 1.0, 0.0, 3.0) * 0.12;
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    float depth = 0.55 + hash21(vec2(fi, 1.3)) * 1.45;
    vec2 bc = vec2(
      (hash21(vec2(fi, 2.7)) - 0.42) * asp * 1.32,
      (hash21(vec2(fi, 5.1)) - 0.54) * 1.12
    );
    // Cluster bokeh warmly near upper-right and gently across periphery, leaving center velvet
    bc.x += 0.18 * step(6.0, fi);
    bc -= (pan * 1.1 * depth);
    bc.x += sin(uTime * 0.25 + fi * 1.9) * 0.008;
    bc.y += cos(uTime * 0.21 + fi * 2.3) * 0.006;
    float br = (0.022 + hash21(vec2(fi, 9.2)) * 0.072) * zoomBokeh;
    float b = bokehDisc(p, bc, br, br * 0.24);
    float nearSun = exp(-dot(bc - sunP, bc - sunP) * 2.6);
    float centerKeep = smoothstep(0.12, 0.46, length(bc - vec2(-0.08, 0.04)));
    float lum = (0.05 + 0.34 * nearSun) * (0.28 + 0.72 * centerKeep) * (0.65 + 0.35 * sin(uTime * 0.6 + fi * 3.1));
    vec3 bCol = mix(vec3(0.42, 0.64, 0.46), vec3(1.0, 0.89, 0.58), clamp(nearSun * 1.3 + hash21(vec2(fi, 7.7)) * 0.35, 0.0, 1.0));
    col += bCol * b * lum;
  }

  // Drifting low morning mist using psrdnoise
  vec2 gm;
  float mist = psrdnoise(dp * vec2(1.4, 2.8) + vec2(uTime * 0.028, 0.0), vec2(0.0), uTime * 0.11, gm);
  mist = smoothstep(0.05, 0.85, mist * 0.5 + 0.5) * smoothstep(0.95, 0.25, uv.y) * smoothstep(0.0, 0.45, uv.y);
  col += mix(vec3(0.12, 0.18, 0.16), vec3(0.48, 0.42, 0.26), sunWide) * mist * 0.18;

  // Natural lens vignette (keeps edge stems dramatic)
  float vig = smoothstep(1.32, 0.38, length(p * vec2(0.88, 1.05)));
  col *= (0.48 + 0.52 * vig);

  // Delicate filmic tone curve for dawn
  vec3 dawnCol = col / (1.0 + col * 0.42);

  // "Les constellations de soie" — True deep nocturnal blacks, visual silence & distant starlight
  if (uNight > 0.001) {
    vec3 nightBase = mix(vec3(0.005, 0.010, 0.020), vec3(0.0012, 0.0022, 0.005), smoothstep(0.0, 0.92, uv.y));
    // Barely perceptible midnight foliage & reed silhouettes
    nightBase += vec3(0.004, 0.009, 0.016) * foliage * (1.0 - clamp(reedBand * 1.2, 0.0, 0.85));
    // Subtle pale lunar clearing in upper right (kept restrained to preserve true OLED blacks)
    float moonCore = exp(-sd * sd * 28.0) * (1.0 - smoothstep(0.0, 0.13, length(ds - vec2(-0.022, 0.014))) * 0.65);
    float moonHalo = exp(-sd * sd * 3.4);
    nightBase += vec3(0.055, 0.088, 0.145) * moonHalo + vec3(0.24, 0.31, 0.42) * moonCore * 0.42;
    // Sparse pinpoint distant stars in upper clearing (never flashy rings)
    vec2 starCell = floor((p + pan * 0.35) * 34.0);
    vec2 starFrac = fract((p + pan * 0.35) * 34.0) - 0.5;
    float sh = hash21(starCell);
    if (sh > 0.965 && uv.y < 0.68) {
      vec2 so = vec2(hash21(starCell + 3.1) - 0.5, hash21(starCell + 7.4) - 0.5) * 0.55;
      float dStar = length(starFrac - so);
      float tw = 0.72 + 0.28 * sin(uTime * (0.9 + sh * 2.0) + sh * 40.0);
      float stI = exp(-dStar * dStar * 190.0) * tw * smoothstep(0.68, 0.12, uv.y) * (1.0 - reedBand);
      vec3 stCol = mix(vec3(0.68, 0.82, 1.0), vec3(1.0, 0.88, 0.68), fract(sh * 17.3));
      nightBase += stCol * stI * 0.46;
    }
    nightBase *= (0.42 + 0.58 * vig);
    dawnCol = mix(dawnCol, nightBase, smoothstep(0.0, 1.0, uNight));
  }

  // "Songe Psychédélique" — Synesthetic opal nebula, breathing mandala moiré & kaleidoscopic folding!
  if (uPsy > 0.001) {
    vec2 kp = p - uGaze * 0.085;
    float kr = length(kp);
    float ka = atan(kp.y, kp.x);
    if (uKaleido > 1.5) {
      float seg = 6.2831853 / uKaleido;
      ka = mod(ka + uTime * 0.045, seg);
      ka = abs(ka - seg * 0.5);
      kp = vec2(cos(ka), sin(ka)) * kr;
    }
    vec2 gw1, gw2;
    float w1 = psrdnoise(kp * 2.15 + vec2(uTime * 0.045, -uTime * 0.032), vec2(0.0), uTime * 0.22, gw1);
    float w2 = psrdnoise(kp * 3.85 - gw1 * 0.34 + vec2(-uTime * 0.038, uTime * 0.051), vec2(0.0), -uTime * 0.31, gw2);
    float flow = w1 * 0.58 + w2 * 0.42;

    // Sacred harmonic standing-wave mandala coupled to real silk vibration energy (uPsyPulse)
    float petals = sin(ka * 6.0 + w1 * 1.9 - uTime * 0.35) * 0.5 + 0.5;
    float mandala = sin(kr * (16.0 + uPsyPulse * 8.0) - uTime * (1.1 + uPsyPulse * 1.8) + flow * 2.8);
    float rings = smoothstep(0.15, 0.98, mandala * 0.5 + 0.5) * exp(-kr * 1.15);

    // Thin-film spectral cosine palette (deep velvet cosmos -> cyan-emerald -> orchid-magenta -> liquid gold)
    float huePhase = flow * 0.46 + kr * 0.38 - uTime * 0.055 + uPsyPulse * 0.22;
    vec3 specPal = 0.5 + 0.5 * cos(6.2831853 * (huePhase + vec3(0.00, 0.33, 0.67)));
    vec3 psyBase = mix(vec3(0.014, 0.004, 0.034), vec3(0.038, 0.012, 0.072), smoothstep(0.95, 0.05, uv.y));
    psyBase += specPal * smoothstep(-0.25, 0.82, flow) * (0.16 + uPsyPulse * 0.22);
    psyBase += mix(vec3(0.18, 0.92, 0.84), vec3(0.98, 0.46, 0.92), petals) * rings * (0.11 + uPsyPulse * 0.34);

    // Floating iridescent prism-spore bokeh in deep space
    for (int j = 0; j < 10; j++) {
      float fj = float(j);
      vec2 sc = vec2(sin(uTime * 0.17 + fj * 2.1) * 0.62 * asp, cos(uTime * 0.13 + fj * 1.7) * 0.48);
      float sr = 0.035 + 0.045 * fract(fj * 0.37);
      float sb = bokehDisc(kp, sc, sr * (1.0 + uPsyPulse * 0.35), sr * 0.34);
      vec3 bTint = 0.55 + 0.45 * cos(6.2831853 * (fj * 0.13 + uTime * 0.08 + vec3(0.0, 0.33, 0.67)));
      psyBase += bTint * sb * (0.09 + uPsyPulse * 0.14);
    }
    // Keep center rich and dark enough so thin iridescent silk & spider blaze with contrast!
    psyBase *= (0.44 + 0.56 * vig);
    psyBase = psyBase / (1.0 + psyBase * 0.55);
    dawnCol = mix(dawnCol, psyBase, smoothstep(0.0, 1.0, uPsy));
  }

  float grain = (hash21(gl_FragCoord.xy + fract(uTime) * 71.0) - 0.5) * mix(0.014, 0.005, max(uNight, uPsy));
  vec3 outCol = pow(max(dawnCol + grain, vec3(1e-5)), vec3(0.96));
  fragColor = vec4(outCol, 1.0);
}`;

class BgGL {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    this.ok = false;
    if (!this.gl) return;
    const gl = this.gl;
    this.prog = createProgram(gl, BG_VS, BG_FS);
    if (!this.prog) return;
    this.vao = gl.createVertexArray();
    this.uRes = gl.getUniformLocation(this.prog, 'uRes');
    this.uTime = gl.getUniformLocation(this.prog, 'uTime');
    this.uGaze = gl.getUniformLocation(this.prog, 'uGaze');
    this.uCam = gl.getUniformLocation(this.prog, 'uCam');
    this.uNight = gl.getUniformLocation(this.prog, 'uNight');
    this.uPsy = gl.getUniformLocation(this.prog, 'uPsy');
    this.uPsyPulse = gl.getUniformLocation(this.prog, 'uPsyPulse');
    this.uKaleido = gl.getUniformLocation(this.prog, 'uKaleido');
    this.ok = true;
  }
  resize(w, h) {
    const scale = Math.min(cam.dpr, 1.25) * (AR.reglages.qualite < 0.8 ? 0.44 : 0.68);
    this.canvas.width = Math.max(16, Math.round(w * scale));
    this.canvas.height = Math.max(16, Math.round(h * scale));
  }
  render(time) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uTime, time);
    gl.uniform2f(this.uGaze, cam.gazeX, cam.gazeY);
    gl.uniform3f(this.uCam, cam.x, cam.y, cam.zoom);
    gl.uniform1f(this.uNight, cam.night);
    gl.uniform1f(this.uPsy, cam.psy);
    gl.uniform1f(this.uPsyPulse, cam.psyPulse);
    gl.uniform1f(this.uKaleido, cam.kaleido);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}


// Repli 2D (sans WebGL 2)
function drawFallbackBg(ctx) {
  const s = sunScreenUV();
  const g = ctx.createRadialGradient(s.x * cam.w, s.y * cam.h, 12, s.x * cam.w, s.y * cam.h, Math.max(cam.w, cam.h) * 0.85);
  const n = AR.doux.nuit;
  g.addColorStop(0, n > 0.5 ? '#2a3a52' : '#f4dfb0');
  g.addColorStop(0.18, n > 0.5 ? '#0c1626' : '#6a5b2c');
  g.addColorStop(0.48, n > 0.5 ? '#050a12' : '#17261c');
  g.addColorStop(1, '#03060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);
}
