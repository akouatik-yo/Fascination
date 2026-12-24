// Arachnofolies — rendu de la soie : fils plus fins que le pixel rendus par couverture, reflet anisotrope d'un
// cylindre (Kajiya-Kay) qui dessine les arcs lumineux autour du soleil, irisation de diffraction près du soleil,
// perles de glu en macro, flou de profondeur, nuit (lune et lueurs de vibration), soie des songes ; courbes
// quadratiques pour les chaînettes de la spirale de capture (SILK_VS, SILK_FS, SilkGL) ; envoi du réseau
// (submitSilkToGL), contrat SOIE (dessiner, segment, courbe) ; nœuds de cément, restes de l'auxiliaire, brins
// coupés et repli 2D.
// Dépend de : ar-outils.js, ar-gl.js (createProgram), ar-physique.js.
'use strict';

const SILK_NSUB = 6; // sous-segments d'une courbe

const SILK_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;   // x : t le long du fil [0,1], y : côté [-1,1]
layout(location=1) in vec4 aP0;       // xyz, w = abscisse du fil au départ (unités)
layout(location=2) in vec4 aP1;       // xyz, w = longueur
layout(location=3) in vec4 aC;        // point de contrôle xyz, w = 1 si courbe
layout(location=4) in vec4 aMeta;     // rayon optique, type de soie, tension, opacité

uniform vec2 uRes;    // pixels physiques
uniform vec4 uCam;    // cx, cy, zoom, dpr
uniform vec2 uGaze;
uniform float uFocusZ;
uniform float uTime;
uniform float uWind;

out float vSide;      // distance signée au centre du fil (px)
out float vHalf;
out float vCore;      // demi-largeur réelle (px, peut être << 1)
out float vCoc;
out float vKind;
out float vStrain;
out float vAlpha;
out float vU;
out vec3 vTan;
out vec3 vWorld;
out vec2 vScreenUv;

vec2 proj(vec3 wp) {
  float persp = 1.0 / (1.0 - wp.z * 0.00145);
  return vec2((wp.x + wp.z * uGaze.x * 1.1 - uCam.x) * uCam.z * persp * uCam.w + uRes.x * 0.5,
              (wp.y + wp.z * uGaze.y * 1.1 - uCam.y) * uCam.z * persp * uCam.w + uRes.y * 0.5);
}
vec3 curveAt(float t) {
  if (aC.w < 0.5) return mix(aP0.xyz, aP1.xyz, t);
  float mt = 1.0 - t;
  return mt * mt * aP0.xyz + 2.0 * mt * t * aC.xyz + t * t * aP1.xyz;
}
vec3 curveTan(float t) {
  if (aC.w < 0.5) return aP1.xyz - aP0.xyz;
  return 2.0 * (1.0 - t) * (aC.xyz - aP0.xyz) + 2.0 * t * (aP1.xyz - aC.xyz);
}

void main() {
  if (aMeta.w <= 0.001) { gl_Position = vec4(-2.0, -2.0, 0.0, 1.0); return; }
  float t = aCorner.x;
  vec3 P = curveAt(t);
  // Frisson des fils légers au vent (la spirale frémit plus que les rayons)
  float light = (aMeta.y > 1.5 && aMeta.y < 2.5) || aMeta.y > 4.5 ? 1.0 : 0.25;
  P.z += sin(uTime * 7.3 + aP0.w * 0.21 + t * 3.1) * uWind * 0.6 * light * sin(3.14159 * t);
  vec3 T3 = curveTan(t);
  vec2 s = proj(P);
  vec2 s2 = proj(P + normalize(T3 + vec3(1e-6)) * 0.5);
  vec2 dir = s2 - s;
  float dl = length(dir);
  dir = dl > 1e-5 ? dir / dl : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float persp = 1.0 / (1.0 - P.z * 0.00145);
  // largeur optique : croît moins vite que le grossissement (un fil de quelques microns reste fin en macro)
  float corePx = aMeta.x * pow(uCam.z * persp, 0.5) * uCam.w;
  float coc = clamp(abs(P.z - uFocusZ) * 0.042 * (0.45 + uCam.z * 0.35), 0.0, 9.0) * uCam.w;
  float halfPx = max(corePx, 0.5 * uCam.w) + 1.1 * uCam.w + coc;
  // petit débord aux extrémités pour souder les segments
  vec2 ext = vec2(0.0);
  if (aC.w < 0.5) ext = dir * (t < 0.5 ? -0.6 : 0.6) * uCam.w;
  vec2 pos = s + ext + nrm * aCorner.y * halfPx;
  vec2 clip = (pos / uRes) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  vSide = aCorner.y * halfPx;
  vHalf = halfPx;
  vCore = corePx;
  vCoc = coc;
  vKind = aMeta.y;
  vStrain = aMeta.z;
  vAlpha = aMeta.w;
  vU = aP0.w + t * aP1.w;
  vTan = T3;
  vWorld = P;
  vScreenUv = pos / uRes;
}`;

const SILK_FS = `#version 300 es
precision highp float;
in float vSide;
in float vHalf;
in float vCore;
in float vCoc;
in float vKind;
in float vStrain;
in float vAlpha;
in float vU;
in vec3 vTan;
in vec3 vWorld;
in vec2 vScreenUv;
out vec4 fragColor;

uniform vec4 uCam;
uniform vec3 uEye;      // œil (unités monde)
uniform vec3 uL;        // direction vers le soleil (ou la lune), normalisée
uniform vec2 uSunUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uInspect;
uniform float uNight;
uniform float uPsy;
uniform float uMagic;
uniform float uIrid;
uniform float uExpo;
uniform vec3 uTint;
uniform float uRosee;

void main() {
  float px = uCam.w;
  float d = abs(vSide);
  // Couverture : un fil de largeur w (px) est rendu sur au moins un pixel, avec une opacité ∝ w.
  float w = 2.0 * vCore;
  float wd = max(w, px);
  float wb = wd + 2.0 * vCoc;                      // élargi par le flou de profondeur
  float prof = 1.0 - smoothstep(wb * 0.5 - 0.55 * px, wb * 0.5 + 0.55 * px, d);
  float cov = clamp(w / px, 0.0, 1.0) * (wd / wb) * prof;
  if (cov < 0.002) discard;

  // Reflet anisotrope : un cylindre ne renvoie la lumière que sur le cône d'axe T ; on le voit quand T ⟂ (L+V).
  vec3 T = normalize(vTan + vec3(1e-6));
  vec3 V = normalize(uEye - vWorld);
  vec3 LV = uL + V;
  float hl = length(LV);
  float th = hl > 1e-3 ? dot(T, LV) / hl : 0.0;
  float g = max(0.0, 1.0 - th * th);
  bool crib = vKind > 4.5 && vKind < 5.5;
  bool aci = vKind > 6.5;
  float sharp = crib ? 6.0 : (aci ? 10.0 : 70.0);
  float kk = pow(g, sharp) ;
  float kkWide = pow(g, sharp * 0.12);
  // Diffusion vers l'avant : très forte près du soleil (angle θ entre la vue et la lumière directe)
  float cf = clamp(dot(V, -uL), -1.0, 1.0);
  float theta = acos(cf);
  float fwd = exp(-theta * theta / (2.0 * 0.20 * 0.20));
  float fwdWide = exp(-theta * theta / (2.0 * 0.55 * 0.55));

  // Teinte de la soie selon la glande
  vec3 col = vec3(0.86, 0.90, 0.88);
  if (vKind > 0.5 && vKind < 1.5) col = vec3(0.80, 0.86, 0.84);          // auxiliaire
  else if (vKind > 1.5 && vKind < 2.5) col = vec3(0.94, 0.95, 0.92);     // capture (glu)
  else if (vKind > 2.5 && vKind < 3.5) col = vec3(1.0, 0.97, 0.88);      // fil en cours
  else if (crib) col = vec3(0.80, 0.87, 1.0);                            // laine cribellée : bleutée, mate
  else if (aci) col = vec3(0.97, 0.97, 0.95);
  col *= uTint;
  vec3 warm = vec3(1.0, 0.88, 0.62);
  col = mix(col, col * warm * 1.1, fwdWide * 0.7);

  // Perles de glu (Plateau-Rayleigh), visibles seulement quand leur pas dépasse quelques pixels (macro)
  float bead = 0.0;
  if (vKind > 1.5 && vKind < 2.5) {
    float pitch = 0.55;
    float pitchPx = pitch * uCam.z * uCam.w;
    float ph = fract(vU / pitch) - 0.5;
    bead = exp(-ph * ph * 60.0) * smoothstep(2.5, 6.0, pitchPx) * (1.0 - smoothstep(0.05, 0.3, uRosee));
    cov *= 0.75 + 0.9 * bead;
  }
  if (crib) {
    // laine : légère granulosité le long du fil
    // laine peignée : des milliers de fibrilles autour de deux axes, bord flou et grain irrégulier
    float grain = 0.6 + 0.4 * sin(vU * 9.0 + sin(vU * 2.3) * 3.0) * sin(vU * 23.0 + 1.7);
    float duvet = 1.0 - smoothstep(0.0, wb * 0.5 + px, d) * 0.5;
    cov *= grain * duvet;
  }

  // Irisation : franges de diffraction de fils de quelques microns, à 4–30° du soleil, sur les fils qui brillent
  vec3 irid = 0.5 + 0.5 * cos(6.2831853 * (theta / 0.17 + vec3(0.0, 0.33, 0.67)));
  float iridAmt = uIrid * smoothstep(0.03, 0.09, theta) * smoothstep(0.62, 0.22, theta) * (aci || crib ? 0.25 : 1.0);

  float glint = crib ? kkWide * (0.3 + 1.1 * fwd) : kk * (0.9 + 9.0 * fwd) + kkWide * (0.25 + 1.6 * fwd) * (aci ? 1.6 : 1.0);
  float ambient = crib ? 0.62 : (aci ? 0.36 : 0.26);
  float bright = (ambient + 0.55 * fwdWide + glint + bead * 0.9) * uExpo;
  vec3 c = col * bright;
  c = mix(c, c * (0.55 + 0.9 * irid), clamp(iridAmt * (kk * 1.4 + kkWide * 0.25), 0.0, 0.85));

  // Nuit : lune pâle et silence ; la soie ne s'allume que là où elle vibre
  if (uNight > 0.001 && uInspect < 0.5) {
    float vib = clamp(vStrain - 0.11, 0.0, 1.6);
    float shimmer = 0.65 + 0.35 * sin(vU * 0.24 - uTime * 16.0);
    float live = clamp(vib * (0.85 + 0.3 * shimmer), 0.0, 1.35);
    vec3 rest = vec3(0.30, 0.42, 0.60) * (0.22 + kkWide * 0.5 + kk * 2.2);
    vec3 nightCol = mix(rest, mix(vec3(0.66, 0.87, 1.0), vec3(1.0, 0.86, 0.58), clamp(live * 0.68, 0.0, 1.0)) * (0.6 + live * 1.6), clamp(live * 1.4, 0.0, 1.0));
    c = mix(c, nightCol, uNight);
  }
  // Soie des songes : irisation complète, ondes stationnaires
  if ((uMagic > 0.01 || uPsy > 0.001) && uInspect < 0.5) {
    float vib = clamp(vStrain - 0.08, 0.0, 1.8);
    float opd = dot(T, V) * 1.9 + dot(T, uL) * 1.3 + vU * 0.045 - uTime * (0.55 + uPsy * 1.35) + vib * 1.6;
    vec3 spec = 0.54 + 0.46 * cos(6.2831853 * (opd + vec3(0.0, 0.31, 0.64)));
    if (vKind > 3.5 && vKind < 4.5) spec = mix(spec, vec3(1.0, 0.86, 0.98), 0.42);
    float mb = clamp(uMagic * 0.72 + uPsy * 0.88, 0.0, 1.0);
    c = mix(c, (c + 0.25) * spec * (1.2 + vib), mb);
  }
  if (uInspect > 0.5) {
    float sN = clamp(vStrain * 1.4, 0.0, 1.0);
    c = sN < 0.5 ? mix(vec3(0.38, 0.68, 0.64), vec3(0.96, 0.92, 0.72), sN * 2.0) : mix(vec3(0.96, 0.92, 0.72), vec3(1.0, 0.5, 0.24), (sN - 0.5) * 2.0);
    c *= 1.4;
  }
  // Sortie prémultipliée : la soie ajoute surtout de la lumière (alpha faible, couleur forte)
  float a = cov * vAlpha;
  float occl = crib || aci ? 0.55 : 0.22;
  fragColor = vec4(c * a, a * occl);
}`;

class SilkGL {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    this.ok = false;
    this.maxSegs = 24000;
    this.stride = 16;
    this.data = new Float32Array(this.maxSegs * this.stride);
    this.count = 0;
    this.apres = []; // rendus supplémentaires dans le même contexte (gouttes) : f(gl, silkGL, temps)
    if (!this.gl) return;
    const gl = this.gl;
    this.prog = createProgram(gl, SILK_VS, SILK_FS);
    if (!this.prog) return;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const strip = [];
    for (let i = 0; i <= SILK_NSUB; i++) { const t = i / SILK_NSUB; strip.push(t, -1, t, 1); }
    this.qbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.qbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, this.stride * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    gl.bindVertexArray(null);
    this.u = {};
    for (const n of ['uRes', 'uCam', 'uGaze', 'uFocusZ', 'uTime', 'uWind', 'uEye', 'uL', 'uSunUv', 'uInspect', 'uNight', 'uPsy', 'uMagic', 'uIrid', 'uExpo', 'uTint', 'uRosee']) {
      this.u[n] = gl.getUniformLocation(this.prog, n);
    }
    this.ok = true;
  }
  resize(w, h) {
    this.canvas.width = Math.max(16, Math.round(w * cam.dpr));
    this.canvas.height = Math.max(16, Math.round(h * cam.dpr));
  }
  begin() { this.count = 0; }
  // Segment droit (compatibilité : même signature que le moteur reçu)
  push(x0, y0, z0, u0, x1, y1, z1, len, radius, kind, strain, alpha) {
    if (this.count >= this.maxSegs) return;
    let o = this.count * 16;
    const d = this.data;
    d[o++] = x0; d[o++] = y0; d[o++] = z0; d[o++] = u0;
    d[o++] = x1; d[o++] = y1; d[o++] = z1; d[o++] = len;
    d[o++] = 0; d[o++] = 0; d[o++] = 0; d[o++] = 0;
    d[o++] = radius; d[o++] = kind; d[o++] = strain; d[o++] = alpha;
    this.count++;
  }
  // Courbe quadratique (contrôle c)
  pushCurve(x0, y0, z0, u0, cx, cy, cz, x1, y1, z1, len, radius, kind, strain, alpha) {
    if (this.count >= this.maxSegs) return;
    let o = this.count * 16;
    const d = this.data;
    d[o++] = x0; d[o++] = y0; d[o++] = z0; d[o++] = u0;
    d[o++] = x1; d[o++] = y1; d[o++] = z1; d[o++] = len;
    d[o++] = cx; d[o++] = cy; d[o++] = cz; d[o++] = 1;
    d[o++] = radius; d[o++] = kind; d[o++] = strain; d[o++] = alpha;
    this.count++;
  }
  // Position de l'œil et direction de la lumière (soleil le jour, lune la nuit : même place dans l'image)
  lumiere() {
    const s = sunScreenUV();
    const S = screenToWorld(s.x * cam.w, s.y * cam.h, 0);
    const ze = 1 / 0.00145;
    const E = [cam.x - cam.gazeX * 1.1 * ze, cam.y - cam.gazeY * 1.1 * ze, ze];
    let lx = S.x - E[0], ly = S.y - E[1], lz = -ze;
    const l = Math.hypot(lx, ly, lz) || 1;
    return { E, L: [lx / l, ly / l, lz / l], sun: s };
  }
  flush(time, inspect) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const li = this.lumiere();
    this.derniereLumiere = li;
    if (this.count > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.prog);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.count * 16));
      const u = this.u;
      const E = AR.espece;
      const tint = (E && E.teinteSoie) || [1, 1, 1];
      gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform4f(u.uCam, cam.x, cam.y, cam.zoom, cam.dpr);
      gl.uniform2f(u.uGaze, cam.gazeX, cam.gazeY);
      gl.uniform1f(u.uFocusZ, cam.focusZ);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uWind, clamp(Math.abs(world.wind) * 0.5 + (world.gust || 0), 0, 3));
      gl.uniform3f(u.uEye, li.E[0], li.E[1], li.E[2]);
      gl.uniform3f(u.uL, li.L[0], li.L[1], li.L[2]);
      gl.uniform2f(u.uSunUv, li.sun.x, li.sun.y);
      gl.uniform1f(u.uInspect, inspect ? 1 : 0);
      gl.uniform1f(u.uNight, cam.night);
      gl.uniform1f(u.uPsy, cam.psy);
      gl.uniform1f(u.uMagic, cam.magic);
      gl.uniform1f(u.uIrid, AR.reglages.iridescence);
      gl.uniform1f(u.uExpo, SOIE.exposition);
      gl.uniform3f(u.uTint, tint[0], tint[1], tint[2]);
      gl.uniform1f(u.uRosee, AR.doux.rosee);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SILK_NSUB + 1) * 2, this.count);
    }
    for (const f of this.apres) f(gl, this, time);
  }
}

// ---------- Envoi du réseau au rendu ----------
const SILK_COURBES = new Set([SILK_FLAG, SILK_CRIB, SILK_SIGIL]);
function submitSilkToGL(silkGL, world, spider, builder, time) {
  silkGL.begin();
  for (const st of world.strands.values()) {
    const es = st.edges;
    if (!st.active || !es.length) continue;
    // Spirale de capture : un brin = deux arêtes autour d'un nœud milieu → une chaînette (courbe)
    if (es.length === 2 && SILK_COURBES.has(st.kind) && es[0].active && es[1].active && es[0].b === es[1].a) {
      const a = es[0].a, m = es[0].b, b = es[1].b;
      const cx = 2 * m.x - (a.x + b.x) * 0.5, cy = 2 * m.y - (a.y + b.y) * 0.5, cz = 2 * m.z - (a.z + b.z) * 0.5;
      const strain = Math.max(es[0].strain, es[1].strain);
      silkGL.pushCurve(a.x, a.y, a.z, es[0].uOffset, cx, cy, cz, b.x, b.y, b.z, es[0].rest + es[1].rest, es[0].radius, es[0].kind, strain, es[0].alpha);
      continue;
    }
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (!e.active) continue;
      silkGL.push(e.a.x, e.a.y, e.a.z, e.uOffset, e.b.x, e.b.y, e.b.z, e.rest, e.radius, e.kind, e.strain, e.alpha);
    }
  }
  if (!spider || !builder) return;
  // Fil tiré des filières de l'araignée
  if (builder.dragAnchor) {
    const da = builder.dragAnchor;
    const len = hypot3(spider.spinX - da.x, spider.spinY - da.y, spider.spinZ - (da.z || 0));
    if (len > 1.2) {
      const k = builder.dragKind;
      silkGL.push(da.x, da.y, da.z || 0, builder.capUOffset, spider.spinX, spider.spinY, spider.spinZ, len,
        k === SILK_FLAG ? 0.17 : (k === SILK_ACI ? 0.4 : 0.22), k === SILK_FLAG || k === SILK_ACI || k === SILK_SIGIL ? k : SILK_DRAG, 0.28, 0.95);
    }
  }
  // Rayon provisoire rembobiné devant l'araignée au retour
  if (builder.provisional) {
    const pr = builder.provisional;
    silkGL.push(pr.ax, pr.ay, pr.az, 0, pr.bx, pr.by, pr.bz, hypot3(pr.bx - pr.ax, pr.by - pr.ay, pr.bz - pr.az), 0.16, SILK_DRAG, 0.08, 0.6);
  }
  // Premier pont porté par la brise (fil ondulant)
  if (builder.driftLine) {
    const dl = builder.driftLine;
    const segs = 18;
    let px = spider.spinX, py = spider.spinY, pz = spider.spinZ;
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const wave = Math.sin(u * 5.5 - time * 6.5) * 14 * u * (1 - dl.t * 0.55);
      const sag = Math.sin(u * Math.PI) * 22 * (1 - dl.t * 0.35);
      const nx = lerp(spider.spinX, dl.bx, u);
      const ny = lerp(spider.spinY, dl.by, u) + sag + wave;
      const nz = lerp(spider.spinZ, dl.bz, u) + Math.cos(u * 4.2 - time * 5.0) * 10 * u;
      silkGL.push(px, py, pz, u * 200, nx, ny, nz, 18, 0.2, SILK_DRAG, 0.1, 0.9 * (1 - u * 0.35));
      px = nx; py = ny; pz = nz;
    }
  }
}

// ---------- Contrat : SOIE ----------
const SOIE = {
  gl: null,           // instance SilkGL (créée par le moteur)
  exposition: 1,      // gain global de la lumière de la soie
  dessiner(world, opts = {}) {
    const g = this.gl;
    if (!g || !g.ok) return false;
    submitSilkToGL(g, world, opts.araignee || null, opts.chantier || null, opts.temps || 0);
    if (opts.lueurs) opts.lueurs(g);
    g.flush(opts.temps || 0, !!opts.inspect);
    return true;
  },
  // Fils hors physique (à appeler pendant MOTEUR.crochets.soie)
  segment(x0, y0, z0, x1, y1, z1, o = {}) {
    const g = this.gl; if (!g) return;
    g.push(x0, y0, z0, o.u || 0, x1, y1, z1, hypot3(x1 - x0, y1 - y0, z1 - z0), o.rayon ?? 0.3, o.kind ?? SILK_ACI, o.tension || 0, o.alpha ?? 1);
  },
  courbe(x0, y0, z0, cx, cy, cz, x1, y1, z1, o = {}) {
    const g = this.gl; if (!g) return;
    g.pushCurve(x0, y0, z0, o.u || 0, cx, cy, cz, x1, y1, z1, hypot3(x1 - x0, y1 - y0, z1 - z0), o.rayon ?? 0.3, o.kind ?? SILK_ACI, o.tension || 0, o.alpha ?? 1);
  },
};

// ---------- Nœuds de cément, restes frisés de l'auxiliaire, dernière attache ----------
function drawJunctionsAndRemnants(ctx, world, time) {
  const showMarks = world.showAttachMarks;
  const zoom = cam.zoom;
  const nodes = world.nodes;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (!n.active) continue;
    // Tiny curled auxiliary-spiral silk remnant left on radius (Zschokke 1993!)
    if (n.remnant && zoom > 1.6) {
      const rr = n.remnant.size * zoom * n.sp;
      ctx.save();
      ctx.translate(n.sx, n.sy);
      ctx.rotate(n.remnant.ang);
      ctx.strokeStyle = 'rgba(246,238,216,0.4)';
      ctx.lineWidth = Math.max(0.4, 0.14 * zoom);
      ctx.beginPath();
      ctx.arc(rr * 0.55, 0, rr * 0.65, 0.3, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();
    }
    // Delicate real silk-cement bead at true bonded junctions (distinguishes junction from visual crossing!)
    if (n.isJunction && zoom > 2.6) {
      const kr = clamp(0.22 * zoom * n.sp, 0.5, 2.4);
      ctx.fillStyle = n.pin ? 'rgba(248,236,204,0.5)' : 'rgba(252,244,222,0.32)';
      ctx.beginPath();
      ctx.arc(n.sx, n.sy, kr, 0, TAU);
      ctx.fill();
    }
  }

  // Subtle macro-style reticle on the single most recent attachment (only if recent or zoomed close)
  if (showMarks && world.lastAttachments.length) {
    const recent = world.lastAttachments[world.lastAttachments.length - 1];
    const n = recent && recent.node;
    if (n && n.active) {
      const age = world.simTime - recent.time;
      if (age < 12 || zoom > 1.9) {
        const fade = age < 12 ? clamp(1 - age / 12, 0.28, 0.95) : 0.42;
        const r = Math.max(5.5, 4.5 * zoom);
        ctx.save();
        ctx.strokeStyle = `rgba(240,201,125,${fade * 0.72})`;
        ctx.lineWidth = 1;
        // Four delicate corner ticks (NOT a glowing ring!)
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5 + Math.PI * 0.25;
          ctx.beginPath();
          ctx.moveTo(n.sx + Math.cos(a) * r, n.sy + Math.sin(a) * r);
          ctx.lineTo(n.sx + Math.cos(a) * (r + 3.8), n.sy + Math.sin(a) * (r + 3.8));
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
}

// ---------- Brins coupés ----------
function drawCutStubs(ctx, world, time) {
  if (!world.cutStubs.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const st of world.cutStubs) {
    const n = st.node;
    if (!n || !n.active) continue;
    const p = worldToScreen(n.x, n.y, n.z);
    const len = st.len * cam.zoom * p.p;
    const sway = Math.sin(time * 2.8 + st.phase) * 0.28 + world.wind * 0.24;
    // Drooping frayed whisker waving lightly in morning breeze
    const ang = lerp(st.ang, Math.PI * 0.5, 0.42) + sway;
    const mx = p.x + Math.cos(ang) * len * 0.55;
    const my = p.y + Math.sin(ang) * len * 0.55 + len * 0.12;
    const ex = p.x + Math.cos(ang + sway * 0.4) * len;
    const ey = p.y + Math.sin(ang + sway * 0.4) * len + len * 0.22;
    ctx.strokeStyle = st.kind === SILK_FLAG ? 'rgba(248,240,214,0.68)' : 'rgba(242,232,202,0.72)';
    ctx.lineWidth = Math.max(0.65, st.radius * cam.zoom * 1.25);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    // Tiny curled end bead on severed tip
    ctx.fillStyle = 'rgba(255,248,224,0.78)';
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.7, 0.85 * cam.zoom), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawFallbackSilk(ctx, world, spider, builder) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const e of world.edges) {
    if (!e.active) continue;
    ctx.lineWidth = Math.max(0.65, e.radius * cam.zoom * 1.4);
    ctx.strokeStyle = e.kind === SILK_FLAG
      ? 'rgba(255,244,214,0.72)'
      : (e.kind === SILK_MI ? 'rgba(220,232,226,0.5)' : 'rgba(248,236,204,0.85)');
    ctx.beginPath();
    ctx.moveTo(e.a.sx, e.a.sy);
    ctx.lineTo(e.b.sx, e.b.sy);
    ctx.stroke();
  }
  if (builder.dragAnchor) {
    const sp = worldToScreen(spider.spinX, spider.spinY, spider.spinZ);
    const da = worldToScreen(builder.dragAnchor.x, builder.dragAnchor.y, builder.dragAnchor.z || 0);
    ctx.strokeStyle = 'rgba(255,248,224,0.88)';
    ctx.lineWidth = Math.max(0.8, 0.45 * cam.zoom * 1.4);
    ctx.beginPath(); ctx.moveTo(da.x, da.y); ctx.lineTo(sp.x, sp.y); ctx.stroke();
  }
  ctx.restore();
}

