// Arachnofolies — la rosée : colliers réguliers sur la spirale collante (instabilité de Plateau-Rayleigh de la
// pellicule d'eau sur la glu hygroscopique : une perle tous les ≈ 4,8 rayons, satellites entre les perles, gouttes
// d'eau plus grosses par-dessus), gouttes rares et irrégulières sur les fils secs et aux jonctions, quantité réglable
// (0 sèche … 1 rosée lourde), masse portée par les fils (la spirale s'affaisse en chaînettes), gouttes libres qui
// glissent, fusionnent et tombent (reprises de la harpe), rendu WebGL dans le contexte de la soie : réfraction
// renversée de la scène (fond relu en petite texture), bord de Fresnel sombre, point spéculaire, caustique,
// scintillement quand la goutte se balance, disques de bokeh hors du plan de netteté.
// Dépend de : ar-outils.js, ar-gl.js (createProgram), ar-physique.js, ar-soie.js (SilkGL.apres).
'use strict';

const ROS_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aQuad;      // [-1,1]²
layout(location=1) in vec4 aPos;       // xyz, rayon (unités)
layout(location=2) in vec4 aInfo;      // éclat, graine, pendant (0 percée par le fil / 1 suspendue), balancement
uniform vec2 uRes;
uniform vec4 uCam;
uniform vec2 uGaze;
uniform float uFocusZ;
out vec2 vQ;
out vec2 vCenterUv;
out float vRp;
out float vCoc;
out float vEclat;
out float vSeed;
out float vWob;
out float vHalf;
vec2 proj(vec3 wp, out float persp) {
  persp = 1.0 / (1.0 - wp.z * 0.00145);
  return vec2((wp.x + wp.z * uGaze.x * 1.1 - uCam.x) * uCam.z * persp * uCam.w + uRes.x * 0.5,
              (wp.y + wp.z * uGaze.y * 1.1 - uCam.y) * uCam.z * persp * uCam.w + uRes.y * 0.5);
}
void main() {
  float persp;
  vec3 P = aPos.xyz;
  P.y += aPos.w * 0.28 * aInfo.z;   // goutte suspendue sous le fil
  vec2 s = proj(P, persp);
  float rp = aPos.w * uCam.z * persp * uCam.w;
  float coc = clamp(abs(P.z - uFocusZ) * 0.042 * (0.45 + uCam.z * 0.35), 0.0, 14.0) * uCam.w;
  float hs = max(rp, 0.75 * uCam.w) + coc + 1.0 * uCam.w;
  vec2 pos = s + aQuad * vec2(hs, hs * 1.06);
  vec2 clip = (pos / uRes) * 2.0 - 1.0; clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  vQ = aQuad * hs;   // px depuis le centre
  vCenterUv = s / uRes;
  vRp = rp; vCoc = coc; vEclat = aInfo.x; vSeed = aInfo.y; vWob = aInfo.w; vHalf = hs;
}`;

const ROS_FS = `#version 300 es
precision highp float;
in vec2 vQ;
in vec2 vCenterUv;
in float vRp;
in float vCoc;
in float vEclat;
in float vSeed;
in float vWob;
in float vHalf;
out vec4 fragColor;
uniform sampler2D uFond;
uniform vec2 uSunUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uNight;
uniform float uDpr;
void main() {
  float asp = uRes.x / uRes.y;
  vec2 toSun = (uSunUv - vCenterUv) * vec2(asp, 1.0);
  float dSun = length(toSun);
  vec2 sunDir = dSun > 1e-4 ? toSun / dSun : vec2(0.7, -0.7);
  sunDir.y = -sunDir.y; sunDir.y = -sunDir.y; // repère écran (y vers le bas)
  float near = exp(-dSun * dSun * 3.2);      // contre-jour : la goutte est entre l'œil et le soleil
  // Scintillement : l'éclat naît et meurt quand la goutte se balance
  float flick = 0.55 + 0.45 * sin(uTime * (2.0 + vWob * 30.0) + vSeed * 6.283);
  flick = pow(flick, 3.0) * (0.6 + vWob * 2.5) + 0.25;
  float r = max(vRp, 0.5 * uDpr);
  vec4 outc;
  if (vCoc > r * 1.2 && vCoc > 1.6 * uDpr) {
    // Bokeh : disque doux légèrement hexagonal, énergie conservée
    float R = r + vCoc;
    vec2 q = vQ / R;
    float a6 = atan(q.y, q.x);
    float hexR = 1.0 - 0.025 * cos(6.0 * a6 + 0.5);
    float dd = length(q) / hexR;
    float disc = 1.0 - smoothstep(0.86, 1.0, dd);
    float ring = exp(-pow(abs((dd - 0.9) / 0.08), 2.0)) * 0.35;
    float energy = clamp((r * r) / (R * R), 0.0, 1.0);
    vec3 refr = texture(uFond, clamp(vCenterUv, 0.0, 1.0)).rgb;
    float lum = (0.45 + 2.2 * near + vEclat * 0.8) * (r / max(r, 1.0));
    vec3 col = mix(refr * 1.3, vec3(1.0, 0.93, 0.78), 0.55) * lum * (1.0 - 0.75 * uNight);
    float a = (disc + ring) * clamp(energy * 4.0, 0.03, 0.45);
    outc = vec4(col * a, a * 0.3);
  } else if (r < 1.1 * uDpr) {
    // Perle sous le pixel : un point de lumière. Couverture ∝ surface ; toutes renvoient un peu de lumière,
    // quelques-unes (orientées) renvoient l'éclat du soleil et scintillent.
    float d = length(vQ);
    float rr = max(r, 0.55 * uDpr);
    float cov = clamp(3.14159 * r * r / (uDpr * uDpr), 0.0, 1.0) * (1.0 - smoothstep(rr - 0.35 * uDpr, rr + 0.65 * uDpr, d));
    vec3 refr = texture(uFond, clamp(vCenterUv - toSun * 0.08 / vec2(asp, 1.0), 0.0, 1.0)).rgb;
    float orient = smoothstep(0.82, 0.98, fract(vSeed * 7.31 + uTime * 0.03 * (0.5 + vWob)));
    float spark = 0.10 + (0.5 + 2.4 * near) * orient * flick + 0.6 * near;
    vec3 col = refr * 0.35 + mix(vec3(1.0, 0.95, 0.84), vec3(0.55, 0.68, 0.95) * 0.22, uNight) * spark * (0.7 + 0.3 * vEclat);
    float a = cov;
    outc = vec4(col * a, a * 0.3);
  } else {
    // Goutte résolue : lentille boule qui renverse la scène
    vec2 q = vQ / vec2(r, r * 1.06);
    float d2 = dot(q, q);
    if (d2 > 1.0 + 2.0 / r) discard;
    float edge = 1.0 - smoothstep(1.0 - 1.4 / r, 1.0 + 0.6 / r, sqrt(d2));
    float zq = sqrt(max(0.0, 1.0 - d2));
    // image renversée et comprimée d'une large part de la scène (la goutte voit environ 100°)
    vec2 spread = vec2(0.55 / asp, 0.55) * (0.7 + 0.3 * zq);
    vec2 uv = vCenterUv - q * spread;
    vec3 refr = texture(uFond, clamp(uv, 0.0, 1.0)).rgb * 1.5;
    // le bas de la goutte montre le ciel (image renversée) : plus clair
    refr += vec3(0.34, 0.36, 0.30) * smoothstep(-0.3, 0.9, q.y) * (0.4 + near) * (1.0 - uNight * 0.8);
    // soleil renversé dans la goutte : la tache lumineuse est du côté opposé au soleil
    vec2 sunImg = -sunDir * 0.45;
    float sunSpot = exp(-dot(q - sunImg, q - sunImg) / 0.05) * (0.4 + 2.2 * near);
    refr += vec3(1.0, 0.9, 0.66) * sunSpot;
    // bord de Fresnel : réflexion totale interne, anneau sombre
    float rim = smoothstep(0.55, 1.0, sqrt(d2));
    vec3 col = mix(refr, refr * 0.18 + vec3(0.05, 0.07, 0.06), rim * 0.82);
    col += vec3(0.9, 0.95, 1.0) * pow(abs(rim), 6.0) * 0.18;  // reflet du ciel tout au bord
    // fin anneau lumineux intérieur : la lumière de l'arrière-plan réfractée au bord (contre-jour)
    float ringR = (sqrt(d2) - 0.84) / 0.07;
    col += vec3(1.0, 0.95, 0.84) * exp(-ringR * ringR) * (0.22 + 1.3 * near) * (1.0 - uNight * 0.8);
    // point spéculaire net (reflet du soleil sur la face avant) et petite caustique opposée
    vec2 hs = sunDir * 0.42;
    float spec = exp(-dot(q - hs, q - hs) / 0.012) * (1.2 + 3.0 * near) * flick;
    float caus = exp(-dot(q + hs * 0.7, q + hs * 0.7) / 0.05) * (0.25 + 1.2 * near);
    col += vec3(1.0, 0.98, 0.92) * spec + vec3(1.0, 0.85, 0.55) * caus * 0.5;
    col = mix(col, col * vec3(0.32, 0.42, 0.62), uNight);
    outc = vec4(col * edge, edge * 0.92);
  }
  if (outc.a < 0.002) discard;
  fragColor = outc;
}`;

const ROSEE = {
  max: 36000,
  stride: 8,
  data: null,
  n: 0,
  ok: false,
  gl: null,
  cache: new Map(),       // strand.id -> { q, version, perles: Float32Array [t, r, pendant, graine]* }
  version: 1,
  qPosee: -1,
  sources: [],            // fonctions f(pousser, temps) pour les perles hors réseau
  fondCanvas: null, fondCtx: null, fondTex: null, fondTour: 0,
  chargeTour: 0,
  poids: 0.14,            // masse d'une unité de volume de goutte, en masse de nœud (réglage de l'affaissement)
  chargeMax: 1.6,

  // ---------- Contrat ----------
  regler(o = {}) { if (o.quantite != null) AR.reglages.rosee = clamp(+o.quantite, 0, 1); },
  // Re-pose : vide le cache des colliers et pose quelques grosses gouttes libres sur le pont, le cadre et les rayons
  poser(w) {
    this.cache.clear(); this.version++; this.chargeTour = 0;
    rosChutes.length = 0;
    const q = AR.reglages.rosee;
    const cands = w.edges.filter(e => e.active && (e.role === 'bridge' || e.role === 'frame' || e.role === 'anchor' || e.role === 'radius'));
    if (!cands.length || q < 0.05) return;
    const rng = mulberry32(911 + cands.length);
    const n = Math.round(3 + 14 * q);
    for (let i = 0; i < n; i++) {
      const e = cands[Math.floor(rng() * cands.length)];
      if (!e.drops) e.drops = [];
      e.drops.push({ t: 0.25 + rng() * 0.5, r: 1.5 + rng() * (1.5 + 2.8 * q), big: true, seed: rng() * 100, wobble: 0 });
    }
  },
  poserArete(e, o = {}) {
    e.roseeManuelle = { densite: o.densite ?? 0.05, rayon: o.rayon ?? 0.6 };
    this.version++;
  },
  goutte(edge, t, r) {
    if (!edge || !edge.active) return null;
    if (!edge.drops) edge.drops = [];
    const d = { t: clamp(t, 0.06, 0.94), r: clamp(r, 0.5, 6), big: r >= 2.5, seed: Math.random() * 100, wobble: 0.42 };
    edge.drops.push(d);
    rosFusionner(edge);
    return d;
  },
  perles(fn) { this.sources.push(fn); },
  compte() { return this.n; },

  // ---------- Installation dans le contexte WebGL de la soie ----------
  installer(silkGL) {
    if (!silkGL || !silkGL.ok) return;
    const gl = silkGL.gl;
    this.gl = gl;
    this.prog = createProgram(gl, ROS_VS, ROS_FS);
    if (!this.prog) return;
    this.data = new Float32Array(this.max * this.stride);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, this.stride * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    gl.bindVertexArray(null);
    this.u = {};
    for (const n of ['uRes', 'uCam', 'uGaze', 'uFocusZ', 'uFond', 'uSunUv', 'uTime', 'uNight', 'uDpr']) this.u[n] = gl.getUniformLocation(this.prog, n);
    this.fondCanvas = document.createElement('canvas');
    this.fondCanvas.width = 192; this.fondCanvas.height = 192;
    this.fondCtx = this.fondCanvas.getContext('2d');
    this.fondTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fondTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 40, 30, 255]));
    this.ok = true;
    silkGL.apres.push((g, s, temps) => this.dessiner(g, temps));
  },
  redimensionner(w, h) {
    if (!this.fondCanvas) return;
    this.fondCanvas.width = 192;
    this.fondCanvas.height = Math.max(64, Math.round(192 * h / w));
    this.fondTour = 0;
  },

  // ---------- Physique : masse des colliers, gouttes libres ----------
  pas(dt) {
    const w = world;
    if (++this.chargeTour % 20 === 1) rosCharges(w);
    rosGouttesLibres(w, dt);
  },

  // ---------- Rendu ----------
  dessiner(gl, temps) {
    if (!this.ok) return;
    const q = AR.doux.rosee;
    // Re-pose si la quantité a beaucoup changé
    if (Math.abs(q - this.qPosee) > 0.025) { this.qPosee = q; this.version++; }
    this.n = 0;
    rosRemplir(world, q, temps);
    for (const f of this.sources) { try { f(rosPousser, temps); } catch (e) { console.warn(e); } }
    if (!this.n) return;
    // texture de la scène (fond + photo + tiges arrière) pour la réfraction, rafraîchie toutes les 4 images
    if (this.fondTour++ % 4 === 0 && cBack) {
      const c = this.fondCtx, W = this.fondCanvas.width, H = this.fondCanvas.height;
      c.fillStyle = '#0a140f'; c.fillRect(0, 0, W, H);
      const im = MOTEUR.fondImage, photo = !this.fondTeinte && im && im.naturalWidth && AR.doux.nuit < 0.005;   // la photo couvre tout : inutile de relire la toile WebGL cachée dessous
      try { if (cBg && !photo) c.drawImage(cBg, 0, 0, W, H); if (!this.fondTeinte) c.drawImage(cBack, 0, 0, W, H); } catch (_) {}
      gl.bindTexture(gl.TEXTURE_2D, this.fondTex);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.fondCanvas); }
      catch (_) {
        // photo d'une autre origine (file://) : le canevas est « teinté », on se contente du fond procédural
        this.fondTeinte = true;
        this.fondCanvas = document.createElement('canvas');
        this.fondCanvas.width = W; this.fondCanvas.height = H;
        this.fondCtx = this.fondCanvas.getContext('2d');
        this.fondTour = 0;
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * this.stride));
    const u = this.u, s = sunScreenUV();
    gl.uniform2f(u.uRes, gl.canvas.width, gl.canvas.height);
    gl.uniform4f(u.uCam, cam.x, cam.y, cam.zoom, cam.dpr);
    gl.uniform2f(u.uGaze, cam.gazeX, cam.gazeY);
    gl.uniform1f(u.uFocusZ, cam.focusZ);
    gl.uniform2f(u.uSunUv, s.x, s.y);
    gl.uniform1f(u.uTime, temps);
    gl.uniform1f(u.uNight, cam.night);
    gl.uniform1f(u.uDpr, cam.dpr);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fondTex);
    gl.uniform1i(u.uFond, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
  },
};

// Ajoute une perle à dessiner (x, y, z, rayon, éclat, pendante 0/1, balancement)
function rosPousser(x, y, z, r, eclat = 1, pendant = 1, wob = 0, graine = 0) {
  const R = ROSEE;
  if (R.n >= R.max || !(r > 0)) return;
  let o = R.n * R.stride;
  const d = R.data;
  d[o++] = x; d[o++] = y; d[o++] = z; d[o++] = r;
  d[o++] = eclat; d[o++] = graine || ((x * 12.9898 + y * 78.233) % 1); d[o++] = pendant; d[o++] = wob;
  R.n++;
}

// Perles d'un brin, générées une fois par (brin, quantité) : [t, r, pendant, graine]*
function rosPerlesBrin(st, q) {
  const R = ROSEE;
  let c = R.cache.get(st.id);
  if (c && c.version === R.version) return c.perles;
  const rng = mulberry32(st.id * 7919 + 17);
  const out = [];
  let L = 0;
  for (const e of st.edges) L += e.rest || hypot3(e.b.x - e.a.x, e.b.y - e.a.y, e.b.z - e.a.z);
  if (q > 0.005) {
    if (st.kind === SILK_FLAG) {
      // Colliers de Plateau-Rayleigh : pas ≈ 4,8 rayons, satellites au milieu, gouttes d'eau par-dessus
      const Rm = 0.14 + 0.86 * q;
      const pitch = 4.8 * Rm * (1.05 + 0.25 * (1 - q));
      let t = rng() * pitch;
      while (t < L) {
        const big = rng() < 0.05 + 0.08 * q;
        const r = big ? Rm * (1.8 + rng() * 1.4) : arLogNormal(rng, Rm, 0.16);
        out.push(t / L, r, 0, rng());
        if (!big && q > 0.12) out.push((t + pitch * (0.5 + (rng() - 0.5) * 0.12)) / L, r * (0.24 + rng() * 0.12), 0, rng());
        t += pitch * (1 + (rng() - 0.5) * 0.16) * (big ? 1.6 : 1);
      }
    } else if (st.kind === SILK_CRIB) {
      // Laine cribellée : l'eau se dépose en gouttelettes irrégulières, moins régulières qu'un collier
      const Rm = 0.05 + 0.24 * q;
      let t = rng() * 2;
      while (t < L) { out.push(t / L, arLogNormal(rng, Rm, 0.55), 1, rng()); t += (1.2 + rng() * 3.5) / (0.5 + q); }
    } else if (st.kind === SILK_ACI && st.role === 'stabilimentum') {
      const Rm = 0.1 + 0.4 * q;
      let t = rng() * 2;
      while (t < L) { out.push(t / L, arLogNormal(rng, Rm, 0.35), 0, rng()); t += 1.8 + rng() * 3; }
    } else if (st.kind !== SILK_DRAG) {
      // Fils secs : gouttes rares, plus grosses, irrégulières, suspendues sous le fil
      const dens = 0.016 + 0.06 * q;
      const Rm = 0.45 + 1.0 * q;
      let t = -Math.log(1 - rng()) / dens;
      while (t < L) { out.push(t / L, arLogNormal(rng, Rm, 0.42), 1, rng()); t += -Math.log(1 - rng()) / dens; }
    }
  }
  const perles = new Float32Array(out);
  R.cache.set(st.id, { version: R.version, perles });
  return perles;
}

// Remplit le tampon d'instances : colliers et gouttes du réseau, gouttes libres, jonctions
function rosRemplir(w, q, temps) {
  const P = { x: 0, y: 0, z: 0 };
  for (const st of w.strands.values()) {
    if (!st.active || !st.edges.length) continue;
    const perles = rosPerlesBrin(st, q);
    if (!perles.length) continue;
    const es = st.edges;
    const courbe = es.length === 2 && es[0].active && es[1].active && es[0].b === es[1].a && (st.kind === SILK_FLAG || st.kind === SILK_CRIB || st.kind === SILK_SIGIL);
    if (courbe) {
      const a = es[0].a, m = es[0].b, b = es[1].b;
      const cx = 2 * m.x - (a.x + b.x) * 0.5, cy = 2 * m.y - (a.y + b.y) * 0.5, cz = 2 * m.z - (a.z + b.z) * 0.5;
      const wob = clamp(Math.abs(m.vz) * 0.004, 0, 0.6);
      for (let i = 0; i < perles.length; i += 4) {
        const t = perles[i], mt = 1 - t;
        const x = mt * mt * a.x + 2 * mt * t * cx + t * t * b.x;
        const y = mt * mt * a.y + 2 * mt * t * cy + t * t * b.y;
        const z = mt * mt * a.z + 2 * mt * t * cz + t * t * b.z;
        rosPousser(x, y, z, perles[i + 1], 0.6, perles[i + 2], wob, perles[i + 3]);
      }
    } else {
      // abscisse le long des arêtes actives du brin
      let tot = 0;
      for (const e of es) tot += e.rest;
      let acc = 0, k = 0;
      for (let i = 0; i < perles.length; i += 4) {
        const target = perles[i] * tot;
        while (k < es.length - 1 && acc + es[k].rest < target) { acc += es[k].rest; k++; }
        const e = es[k];
        if (!e.active) continue;
        const tt = clamp((target - acc) / (e.rest || 1), 0, 1);
        P.x = lerp(e.a.x, e.b.x, tt); P.y = lerp(e.a.y, e.b.y, tt); P.z = lerp(e.a.z, e.b.z, tt);
        const wob = clamp(Math.abs(e.a.vz + e.b.vz) * 0.002, 0, 0.6);
        rosPousser(P.x, P.y, P.z, perles[i + 1], 1.0, perles[i + 2], wob, perles[i + 3]);
      }
    }
  }
  // Gouttes aux jonctions (là où l'eau s'accumule)
  if (q > 0.05) {
    const nodes = w.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.active || !n.isJunction) continue;
      const h = ((n.id * 2654435761) >>> 0) / 4294967296;
      if (h > 0.03 + 0.10 * q) continue;
      const r = (0.25 + 0.6 * q) * (0.7 + h * 5);
      rosPousser(n.x, n.y, n.z, r, 1.0, 1, clamp(Math.abs(n.vz) * 0.003, 0, 0.6), h);
    }
  }
  // Gouttes libres (glissent, fusionnent, tombent) : arete.drops
  const edges = w.edges;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (!e.active || !e.drops) continue;
    for (const d of e.drops) {
      if (!Number.isFinite(d.r) || !Number.isFinite(d.t)) continue;
      rosPousser(lerp(e.a.x, e.b.x, d.t), lerp(e.a.y, e.b.y, d.t), lerp(e.a.z, e.b.z, d.t), d.r, 1.2, 1, clamp(d.wobble || 0, 0, 0.8), d.seed % 1);
    }
  }
  // Gouttes qui tombent
  for (const f of rosChutes) rosPousser(f.x, f.y, f.z, f.r, 1.4, 0, 0.6, f.seed);
  // Rosée hors du plan de la toile (herbes et fils devant et derrière) : disques de bokeh en gros plan
  if (q > 0.02 && cam.zoom > cam.fitZoom * 1.6) {
    const k = clamp((cam.zoom / cam.fitZoom - 1.6) / 2, 0, 1);
    const champ = rosChampBokeh();
    const nMax = Math.round(champ.length / 4 * (0.25 + 0.75 * q));
    for (let i = 0; i < nMax; i++) {
      const o = i * 4;
      rosPousser(champ[o] + cam.x * 0.15, champ[o + 1] + cam.y * 0.15, champ[o + 2], champ[o + 3] * (0.6 + 0.6 * q) * k, 1.1, 0, 0.3, (i * 0.618) % 1);
    }
  }
}

// Masse des colliers portée par les nœuds (la spirale s'affaisse sous la rosée lourde)
function rosCharges(w) {
  const q = AR.doux.rosee;
  // l'affaissement reste léger jusqu'à 0,6 et ne devient marqué qu'au-delà de 0,8
  const kq = 0.18 + 0.82 * smoothstep(0.55, 1.0, q);
  for (const n of w.nodes) if (n.active && !n.pin) n.charge = n.chargeExterne || 0;
  for (const st of w.strands.values()) {
    if (!st.active || !st.edges.length) continue;
    const perles = rosPerlesBrin(st, q);
    if (!perles.length) continue;
    let vol = 0;
    for (let i = 0; i < perles.length; i += 4) vol += perles[i + 1] ** 3;
    const es = st.edges;
    if (es.length === 2 && es[0].b === es[1].a && (st.kind === SILK_FLAG || st.kind === SILK_CRIB)) {
      const m = es[0].b;
      if (m.invMass > 0) m.charge = Math.min(ROSEE.chargeMax, m.charge + vol * ROSEE.poids * kq / Math.max(0.1, m.mass));
    } else {
      const per = vol * ROSEE.poids * kq * 0.8 / es.length;
      for (const e of es) {
        if (e.a.invMass > 0) e.a.charge = Math.min(ROSEE.chargeMax, e.a.charge + per * 0.5 / Math.max(0.1, e.a.mass));
        if (e.b.invMass > 0) e.b.charge = Math.min(ROSEE.chargeMax, e.b.charge + per * 0.5 / Math.max(0.1, e.b.mass));
      }
    }
  }
}

// ---------- Gouttes libres : glissement, fusion, chute (d'après la harpe) ----------
const rosChutes = [];
function rosFusionner(edge) {
  const ds = edge.drops;
  if (!ds || ds.length < 2) return;
  const L = Math.max(4, hypot3(edge.b.x - edge.a.x, edge.b.y - edge.a.y, edge.b.z - edge.a.z));
  for (let i = 0; i < ds.length; i++) {
    for (let j = i + 1; j < ds.length; j++) {
      const a = ds[i], b = ds[j];
      if (Math.abs(a.t - b.t) * L < (a.r + b.r) * 1.18) {
        const vA = a.r ** 3, vB = b.r ** 3, vS = vA + vB;
        a.t = (a.t * vA + b.t * vB) / vS;
        a.r = Math.min(6, Math.cbrt(vS));
        a.big = a.r >= 2.5;
        a.wobble = Math.max(a.wobble || 0, b.wobble || 0, 0.48);
        ds.splice(j, 1); j--;
      }
    }
  }
}
function rosGouttesLibres(w, dt) {
  const edges = w.edges;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (!e.active || !e.drops || !e.drops.length) continue;
    const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y;
    const L = Math.max(4, Math.hypot(dx, dy));
    const sinSlope = dy / L;
    const shake = (Math.abs(e.a.vz) + Math.abs(e.b.vz)) * 0.0025;
    for (let j = e.drops.length - 1; j >= 0; j--) {
      const d = e.drops[j];
      if (!Number.isFinite(d.wobble)) d.wobble = 0;
      d.wobble = lerp(d.wobble, clamp(shake * 0.6, 0, 0.6), 0.1);
      // le poids tire le fil
      const weight = d.r ** 3 * 185;
      if (e.a.invMass > 0) e.a.fy += weight * (1 - d.t);
      if (e.b.invMass > 0) e.b.fy += weight * d.t;
      // glissement quand la pente et les secousses vainquent l'accroche capillaire
      const pin = e.kind === SILK_FLAG ? 0.52 : 0.30;
      const drive = Math.abs(sinSlope) * (d.r / 3.1) + shake * 0.35;
      if (d.r > 1.6 && drive > pin) {
        d.t += Math.sign(sinSlope) * ((drive - pin) * 26 * dt) / L;
        if (d.t > 0.96 || d.t < 0.04) {
          const st = w.strands.get(e.strandId);
          const idx = st ? st.edges.indexOf(e) : -1;
          const nextE = st ? st.edges[d.t > 0.96 ? idx + 1 : idx - 1] : null;
          if (nextE && nextE.active) {
            e.drops.splice(j, 1);
            if (!nextE.drops) nextE.drops = [];
            d.t = d.t > 0.96 ? 0.06 : 0.94;
            nextE.drops.push(d);
            rosFusionner(nextE);
            continue;
          }
          d.t = clamp(d.t, 0.05, 0.95);
        }
      }
      // décrochage : la goutte tombe, le fil rebondit
      if (d.r > 5.35 || (d.r > 4.65 && shake > 0.52)) {
        e.drops.splice(j, 1);
        w.impulse(d.t < 0.5 ? e.a : e.b, 0, -75, 105);
        w.signalTransport.emit(e, d.t, 0.32, [0.55, 0.45, 1.0], 13);
        rosChutes.push({ x: lerp(e.a.x, e.b.x, d.t), y: lerp(e.a.y, e.b.y, d.t) + d.r, z: lerp(e.a.z, e.b.z, d.t), vy: 35, r: d.r * 0.96, seed: d.seed % 1 });
      }
    }
    if (e.drops.length > 1) rosFusionner(e);
  }
  for (let i = rosChutes.length - 1; i >= 0; i--) {
    const f = rosChutes[i];
    f.vy += 1550 * dt * 0.6;
    f.y += f.vy * dt;
    if (f.y > 900) rosChutes.splice(i, 1);
  }
}

// Champ fixe de gouttes hors plan (positions monde autour de la toile, z devant ou derrière)
let rosChamp = null;
function rosChampBokeh() {
  if (rosChamp) return rosChamp;
  const rng = mulberry32(4242), a = [];
  for (let i = 0; i < 220; i++) {
    const devant = rng() < 0.45;
    a.push((rng() - 0.5) * 700, (rng() - 0.5) * 700, devant ? 50 + rng() * 120 : -(60 + rng() * 200), 0.6 + rng() * 1.6);
  }
  return (rosChamp = new Float32Array(a));
}
