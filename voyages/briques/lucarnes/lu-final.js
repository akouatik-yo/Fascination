/* Lucarnes · le spectacle final, hors de l'écran : un calque au-dessus de la pièce, WebGL 2 instancié.
   Les cartes traversent le verre, rebondissent sur le bureau et vers nous, sèment des traînées et de l'or, puis dessinent
   en l'air une rosace, un globe et un cœur, éclatent et retombent. Aucune toile n'est recopiée : l'atlas est envoyé une fois.
   Repère : points de la page (calque), z vers le spectateur ; perspective F / (F - z). */
(function (g) {
  'use strict';
  const LU = g.LU, C = LU.cartes;
  const F = 900, T_FORME = 11.5, T_GLOBE = 15.1, T_SABLIER = 18.3, T_COEUR = 23.4, T_ECLAT = 26.8, T_FIN = 31.5;
  /* chaque victoire a ses couleurs, sa pluie et ses figures */
  const PALETTES = [
    [[0.45, 0.6, 1], [1, 0.35, 0.5], [0.35, 1, 0.75], [1, 0.65, 0.25]],
    [[1, 0.78, 0.35], [1, 0.55, 0.25], [1, 0.9, 0.6], [0.95, 0.68, 0.3]],
    [[0.3, 1, 0.65], [0.65, 0.45, 1], [0.35, 0.85, 1], [0.8, 1, 0.5]],
    [[1, 0.55, 0.75], [0.8, 0.75, 1], [1, 0.75, 0.65], [0.7, 0.95, 1]],
  ];
  const PLUIES = [[1, 0.8, 0.3], [0.8, 0.88, 1], [1, 0.55, 0.65]];
  let V = { n: 0, palette: PALETTES[0], pluie: PLUIES[0], milieu: 0, dernier: 0, sens: 1 };
  const MAX = 2600, N = 16;                                          // instances ; flottants par instance
  const VS = `#version 300 es
  layout(location=0) in vec2 q; layout(location=1) in vec4 P; layout(location=2) in vec4 R; layout(location=3) in vec4 U; layout(location=4) in vec4 K;
  uniform vec2 taille; out vec2 uv; out vec2 loc; out vec4 col; flat out float genre; out float jour;
  void main(){
    vec3 p = vec3((q - .5) * vec2(P.w, R.w), 0.);
    float cx=cos(R.x), sx=sin(R.x), cy=cos(R.y), sy=sin(R.y), cz=cos(R.z), sz=sin(R.z);
    mat3 rx = mat3(1,0,0, 0,cx,sx, 0,-sx,cx), ry = mat3(cy,0,-sy, 0,1,0, sy,0,cy), rz = mat3(cz,sz,0, -sz,cz,0, 0,0,1);
    mat3 M = rz * ry * rx;
    vec3 n = M * vec3(0,0,1);
    vec3 w = M * p + P.xyz;
    vec2 c = taille * .5;
    float e = ${F}.0 / max(${F}.0 - w.z, 120.);
    vec2 s = c + (w.xy - c) * e;
    gl_Position = vec4(s.x / taille.x * 2. - 1., 1. - s.y / taille.y * 2., 0, 1);
    genre = U.z > 0. ? 0. : -U.w;                          // 0 carte, 1 lueur, 2 étincelle, 3 voile, 4 ruban de soie
    vec2 t = q;
    uv = U.xy + t * vec2(U.z, U.w);
    if (genre == 0. && n.z < 0.) uv = vec2(0., .8) + vec2(1. - t.x, t.y) * vec2(U.z, U.w);
    loc = q * 2. - 1.; col = K;
    jour = genre == 0. ? .82 + .18 * abs(n.z) + pow(max(0., dot(normalize(n * sign(n.z)), normalize(vec3(-.4,-.5,.75)))), 24.) * .45 : 1.;
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in vec2 uv; in vec2 loc; in vec4 col; flat in float genre; in float jour; uniform sampler2D atlas; out vec4 o;
  void main(){
    if (genre == 0.) { vec4 t = texture(atlas, uv); o = vec4(t.rgb * jour, t.a) * col.a; }
    else if (genre == 1.) { float d = max(0., 1. - dot(loc, loc)); o = vec4(col.rgb * d * d * col.a, 0.); }
    else if (genre == 2.) { vec2 a = abs(loc); float d = max(0., 1. - (a.x * 9. + a.y)) + max(0., 1. - (a.y * 9. + a.x)) + max(0., .35 - dot(loc, loc)) * 2.; o = vec4(col.rgb * d * col.a, 0.); }
    else if (genre == 4.) { float d = max(0., 1. - loc.y * loc.y); o = vec4(mix(col.rgb, vec3(1), d * d * d * .55) * d * d * max(0., 1. - abs(loc.x)) * col.a, 0.); }
    else { float d = dot(loc * vec2(.8, .9), loc * vec2(.8, .9)); o = vec4(col.rgb * col.a, col.a) * (.55 + .45 * min(d, 1.)); }
  }`;

  let toile = null, gl = null, prog, uTaille, vao, tampon, tex = null;
  const data = new Float32Array(MAX * N);
  let n = 0, cartes = [], or = [], passages = [], T = 0, voile = 0, aire = 0;
  const mesure = { appels: 2, sommets: 0, remplissage: 0, instances: 0 };

  function preparerGL(c) {
    gl = c.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
    if (!gl) return false;
    const nu = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, nu(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, nu(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    uTaille = gl.getUniformLocation(prog, 'taille');
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tampon = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, N * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, C.atlas());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return true;
  }
  /* genre : 0 = carte (uv de l'atlas), sinon 1 lueur, 2 étincelle, 3 voile */
  function inst(x, y, z, l, rx, ry, rz, h, genre, carte, r, v, b, a) {
    if (n >= MAX) return;
    const i = n++ * N;
    const e = F / Math.max(F - z, 120);
    aire += Math.abs(l * h) * e * e;
    data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = l; data[i + 4] = rx; data[i + 5] = ry; data[i + 6] = rz; data[i + 7] = h;
    if (genre) { data[i + 8] = 0; data[i + 9] = 0; data[i + 10] = 0; data[i + 11] = -genre; }
    else { data[i + 8] = (carte % 13) / 13; data[i + 9] = ((carte / 13) | 0) / 5; data[i + 10] = 1 / 13; data[i + 11] = 1 / 5; }
    data[i + 12] = r; data[i + 13] = v; data[i + 14] = b; data[i + 15] = a;
  }
    function etincelles(x, y, z, k, force, col) {
    for (let i = 0; i < k && or.length < [900, 500, 260][LU.allege]; i++) {
      const a = Math.random() * 6.283, v = Math.random() * force;
      or.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.4, vz: (Math.random() - 0.3) * force, vie: 0.6 + Math.random() * 1.1, age: 0, t: 5 + Math.random() * 13, col: col || V.pluie });
    }
  }

  const Fi = (LU.final = {
    actif: false, calque: null, ecran: () => ({ x: 0, y: 0, l: 640, h: 480 }),
    get temps() { return T; },
    get formation() { return Fi.actif ? LU.borne((T - T_FORME + 1.5) / 2, 0, 1) : 0; },
    preparer() {
      if (!Fi.calque) return false;
      if (!toile) {
        toile = document.createElement('canvas');
        toile.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:6;display:none;touch-action:none';
        toile.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (T > 3) Fi.abreger(); });
        toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; Fi.arreter(); });
      }
      if (toile.parentNode !== Fi.calque) Fi.calque.appendChild(toile);
      return !!gl || preparerGL(toile);
    },
    commencer() {
      cartes = []; or = []; passages = []; T = 0; voile = 0;
      const nb = LU.traces.lire('final-n', 0);
      LU.traces.ecrire('final-n', nb + 1);
      V = { n: nb, palette: PALETTES[nb % 4], pluie: PLUIES[nb % 3], milieu: (nb + (nb / 3 | 0)) % 3, dernier: (nb + (nb / 4 | 0)) % 3, sens: nb % 2 ? -1 : 1 };
      Fi.actif = !!Fi.preparer();
      if (!Fi.actif) return;
      toile.style.display = 'block'; toile.style.pointerEvents = 'auto';
    },
    /* une carte traverse le verre : (sx, sy) et sa vitesse en points de l'écran de Lucarnes */
    sortir(c, sx, sy, vx, vy) {
      if (!Fi.actif) return;
      const e = Fi.ecran(), k = e.l / 640, H = Fi.calque.clientHeight, r = Math.random;
      const x = e.x + sx * k, y = e.y + sy * k;
      cartes.push({ c, i: cartes.length, x, y, z: 0, vx: vx * k * 1.25, vy: Math.min(vy * k, 0) - H * (0.35 + r() * 0.45), vz: H * (0.25 + r() * 0.7),
        l: 80 * k, rx: 0, ry: 0, rz: 0, wx: (r() - 0.5) * 7, wy: (r() < 0.5 ? -1 : 1) * (3 + r() * 6), wz: (r() - 0.5) * 4, trace: [], age: 0, sol: 0.86 + r() * 0.1 });
      etincelles(x, y, 0, 8, 240);
      passages.push({ x, y, t: 0, k, sol: H * 0.92, col: V.palette[C.enseigne(c)] });
    },
    abreger() { if (T < T_ECLAT) T = T_ECLAT - 0.01; else T = Math.max(T, T_FIN - 0.8); },
    arreter() {
      Fi.actif = false; cartes = []; or = []; passages = [];
      if (toile) { toile.style.display = 'none'; toile.style.pointerEvents = 'none'; }
    },
    pas(dt) {
      if (!Fi.actif) return;
      const avant = T; T += dt;
      const W = Fi.calque.clientWidth, H = Fi.calque.clientHeight, U = H;
      voile = Math.min(1, voile + dt * 0.6);
      const passe = (t) => avant < t && T >= t;
      for (const q of passages) q.t += dt;
      passages = passages.filter((q) => q.t < 0.9);
      if (passe(T_SABLIER + 2.2)) LU.son.jouer('dialogue');
      if (passe(T_FORME) || passe(T_GLOBE) || passe(T_SABLIER) || passe(T_COEUR)) { LU.son.jouer('gagne'); }
      if (passe(T_ECLAT)) {
        LU.son.jouer('boum'); LU.son.jouer('gagne');
        for (const k of cartes) {
          const dx = k.x - W / 2, dy = k.y - H * 0.46, d = Math.hypot(dx, dy) || 1, f = U * (0.6 + Math.random() * 0.9);
          k.vx = dx / d * f; k.vy = dy / d * f - U * 0.35; k.vz = (Math.random() - 0.35) * U * 1.2;
          k.wx = (Math.random() - 0.5) * 9; k.wy = (Math.random() - 0.5) * 9; k.wz = (Math.random() - 0.5) * 6; k.sol = 0.88 + Math.random() * 0.1;
        }
        for (let i = 0; i < 8; i++) etincelles(W / 2, H * 0.46, 0, 60, U * 0.9, i % 2 ? V.palette[(i / 2) % 4 | 0] : null);
      }
      const forme = T >= T_FORME && T < T_ECLAT;
      cartes.forEach((k) => {
        k.age += dt;
        if (forme) {
          const b = butee(k.i, cartes.length, T, W, H);
          const attrait = Math.min(1, (T - T_FORME) / 1.2);
          const raideur = 20 + attrait * 22, amorti = 2 * Math.sqrt(raideur) * 0.9;
          for (const a of ['x', 'y', 'z']) { const v = 'v' + a; k[v] += ((b[a] - k[a]) * raideur - k[v] * amorti) * dt; k[a] += k[v] * dt; }
          for (const a of ['rx', 'ry', 'rz']) { let d = b[a] - k[a]; d = Math.atan2(Math.sin(d), Math.cos(d)); k[a] += d * Math.min(1, dt * 6); }
          k.l += (b.l - k.l) * Math.min(1, dt * 4);
        } else {
          k.vy += U * 1.9 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
          k.rx += k.wx * dt; k.ry += k.wy * dt; k.rz += k.wz * dt;
          if (k.z > 340) { k.z = 340; k.vz = -Math.abs(k.vz) * 0.8; }
          if (k.z < -220) { k.z = -220; k.vz = Math.abs(k.vz); }
          const e = F / (F - k.z), sx = W / 2 + (k.x - W / 2) * e;
          if (sx < 20 && k.vx < 0) k.vx = -k.vx * 0.85; else if (sx > W - 20 && k.vx > 0) k.vx = -k.vx * 0.85;
          const sol = H / 2 + (H * k.sol - H / 2) / e - k.l * 0.5;           // le bureau, au même endroit de l'image à toute profondeur
          if (k.y > sol && k.vy > 0 && (T < T_ECLAT || T < T_FIN)) {
            k.y = sol; const choc = k.vy;
            k.vy = -k.vy * (T < T_ECLAT ? 0.74 : 0.42); k.wx *= -0.7; k.wy *= 0.85;
            if (choc > U * 0.35) { LU.son.jouer('rebond'); etincelles(k.x, k.y + k.l * 0.5, k.z, 7, 150); k.vz += Math.random() * U * 0.16; }
            if (T > T_ECLAT && choc < U * 0.5) { k.vy = 0; k.vx *= 0.9; k.vz *= 0.9; k.wz *= 0.9; k.rx += (1.25 - k.rx) * Math.min(1, dt * 8); k.ry *= 0.9; k.wx = k.wy = 0; }
          }
        }
        k.trace.unshift(k.x, k.y, k.z);
        if (k.trace.length > [36, 24, 15][LU.allege]) k.trace.length = [36, 24, 15][LU.allege];
      });
      if (T > 5 && T < T_ECLAT + 1.5) for (let i = 0; i < 4; i++) if (Math.random() < 0.45 && or.length < [850, 450, 220][LU.allege])       // la pluie d'or
        or.push({ x: Math.random() * W, y: -20, z: (Math.random() - 0.5) * 300, vx: (Math.random() - 0.5) * 30, vy: U * (0.15 + Math.random() * 0.25), vz: 0, vie: 3, age: 0, t: 4 + Math.random() * 10, col: V.pluie, pluie: true });
      for (let i = or.length - 1; i >= 0; i--) {
        const p = or[i];
        p.age += dt; if (!p.pluie) { p.vy += U * 0.6 * dt; p.vx *= 1 - dt; p.vz *= 1 - dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.age > p.vie) or.splice(i, 1);
      }
      if (T > T_FIN) Fi.arreter();
    },
    dessiner() {
      if (!Fi.actif || !gl) return;
      const W = Fi.calque.clientWidth, H = Fi.calque.clientHeight;
      const k = Math.min(g.devicePixelRatio || 1, Math.sqrt([1.3e6, 8e5, 4.5e5][LU.allege] / Math.max(1, W * H)));
      const pw = Math.round(W * k), ph = Math.round(H * k);
      if (toile.width !== pw || toile.height !== ph) { toile.width = pw; toile.height = ph; }
      const fondu = LU.borne((T_FIN - T) / 1.6, 0, 1);
      n = 0; aire = 0;
      inst(W / 2, H / 2, 0, W, 0, 0, 0, H, 3, 0, 0.04, 0.02, 0.1, 0.62 * voile * fondu);
      if (T > T_FORME) { const a = LU.borne((T - T_FORME) / 2, 0, 1) * LU.borne((T_ECLAT + 1 - T), 0, 1); inst(W / 2, H * 0.46, 0, H * 1.25, 0, 0, 0, H * 1.25, 1, 0, 0.9, 0.55, 0.25, a * (0.24 + 0.05 * Math.sin(T * 5))); }
      const tri = cartes.slice().sort((a, b) => a.z - b.z);
      const vif = T > T_FORME + 1.5 && T < T_ECLAT ? 0.4 : 1;
      for (const q of passages) {                                   // là où le verre est traversé : l'éclat, et sa lueur sur le bureau
        const a = Math.max(0, 1 - q.t / 0.9), d = (60 + q.t * 150) * q.k * 1.4;
        if (q.t < 0.35) inst(q.x, q.y, 2, d * 1.7, 0, 0, q.t * 2, d * 1.7, 2, 0, 1, 0.95, 0.8, (1 - q.t / 0.35) * 0.9);
        inst(q.x, q.y, 0, d, 0, 0, 0, d, 1, 0, q.col[0], q.col[1], q.col[2], a * 0.4);
        inst(q.x, q.sol, 0, d * 2.6, 0, 0, 0, d * 0.5, 1, 0, q.col[0], q.col[1], q.col[2], a * 0.55 * fondu);
      }
      const pas = [1, 1, 1][LU.allege];
      for (const c of tri) {
        const t = c.trace, col = V.palette[C.enseigne(c.c)];
        for (let j = 0; j + 5 < t.length; j += 3 * pas) {           // la traîne de soie : un ruban, large et pâle, un fil clair dedans
          const dx = t[j] - t[j + 3], dy = t[j + 1] - t[j + 4], d = Math.hypot(dx, dy);
          if (d < 1.5) continue;
          const court = Math.min(1, c.l * 0.45 / d);            // trop vite : le fil s'efface au lieu de barrer la pièce
          const u = 1 - j / t.length, x = t[j] - dx / 2, y = t[j + 1] - dy / 2, z = t[j + 2] - 1, an = Math.atan2(dy, dx);
          inst(x, y, z, d * 2, 0, 0, an, c.l * (0.12 + 0.62 * u), 4, 0, col[0], col[1], col[2], 0.5 * u * u * court * court * fondu * vif);
          if (!LU.allege && (T < T_FORME || T > T_ECLAT)) inst(x, y, z, d * 2, 0, 0, an, c.l * 0.1 * u + 1.5, 4, 0, col[0], col[1], col[2], 0.8 * u * court * fondu * vif);
        }
        if (!LU.allege) {                                           // son reflet sur le bois ciré
          const e = F / (F - c.z), sol = H / 2 + (H * (c.sol || 0.92) - H / 2) / e, haut = sol - c.y;
          if (haut < c.l * 2.6 && T < T_FORME + 0.3) inst(c.x, sol + haut * 0.75, c.z - 2, c.l, -c.rx, c.ry, -c.rz, -c.l * 1.05, 0, c.c, 1, 1, 1, 0.2 * (1 - Math.max(0, haut) / (c.l * 2.6)) * fondu);
        }
        if (!LU.allege) inst(c.x, c.y, c.z - 0.5, c.l * 1.6, 0, 0, 0, c.l * 1.9, 1, 0, col[0], col[1], col[2], 0.1 * fondu * vif);
        inst(c.x, c.y, c.z, c.l, c.rx, c.ry, c.rz, c.l * 1.4, 0, c.c, 1, 1, 1, fondu);
      }
      for (const p of or) {
        const a = Math.min(1, (p.vie - p.age) * 2) * fondu * (0.65 + 0.35 * Math.sin(p.age * 23 + p.t));
        const d = p.t * (p.pluie ? 1.25 : 1.5) * H / 390;
        inst(p.x, p.y, p.z, d, 0, 0, 0, p.pluie ? d * 2.2 : d, 2, 0, p.col[0], p.col[1], p.col[2], a);
      }
      gl.viewport(0, 0, pw, ph);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.uniform2f(uTaille, W, H);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * N));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      mesure.instances = n; mesure.sommets = n * 4; mesure.remplissage = aire / (W * H);
    },
    etat: () => Object.assign({ T, cartes: cartes.length, or: or.length, variante: V.n, allege: LU.allege, toile: toile ? toile.width * toile.height : 0 }, mesure),
  });

  /* les figures en l'air */
  const doux = (a, b, x) => { const u = LU.borne((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  function butee(i, total, t, W, H) {
    const cx = W / 2, cy = H * 0.47, b = { z: 0, rx: 0, ry: 0, rz: 0 };
    if (t < T_GLOBE) {                                              // la rosace : trois couronnes qui tournent à contresens
      const [k, m, R, sens] = i < 26 ? [i, 26, 0.38, 1] : i < 43 ? [i - 26, 17, 0.25, -1] : [i - 43, 9, 0.12, 1];
      const a = k / m * 6.2832 + (t - T_FORME) * 0.45 * sens * V.sens;
      const onde = Math.max(0, Math.sin((t - T_FORME) * 2.6 - k / m * 6.2832 - (i < 26 ? 0 : 1.5)));
      b.x = cx + Math.cos(a) * R * H * 1.12; b.y = cy + Math.sin(a) * R * H; b.z = onde * 90;
      b.ry = onde > 0.85 ? (onde - 0.85) * 21 : 0; b.rz = a + 1.5708; b.l = H * (i < 26 ? 0.082 : i < 43 ? 0.074 : 0.066);
    } else if (t < T_SABLIER) {
      const u = t - T_GLOBE;
      if (V.milieu === 0) {                                         // le globe
        const v = 1 - (i + 0.5) / total * 2, r = Math.sqrt(1 - v * v), a = i * 2.39996 + u * 1.5 * V.sens, R = H * 0.38;
        b.x = cx + Math.cos(a) * r * R; b.y = cy + v * R; b.z = Math.sin(a) * r * R;
        b.ry = 1.5708 - a; b.rx = Math.asin(v) * 0.7; b.l = H * 0.088;
      } else if (V.milieu === 1) {                                  // la double hélice
        const k = (i >> 1) / 26, a = k * 9.4 + (i % 2) * 3.1416 + u * 2.2 * V.sens;
        b.x = cx + (k - 0.5) * H * 1.5; b.y = cy + Math.cos(a) * H * 0.3; b.z = Math.sin(a) * H * 0.22;
        b.rx = Math.sin(a) * 0.45; b.l = H * 0.07;
      } else {                                                      // la galaxie à quatre bras
        const bras = i % 4, k = (i >> 2) / 13, a = bras * 1.5708 + k * 3.6 + u * 1.3 * V.sens, R = H * (0.07 + k * 0.5);
        b.x = cx + Math.cos(a) * R; b.y = cy + Math.sin(a) * R * 0.62; b.z = Math.sin(a) * R * 0.45;
        b.rz = a; b.rx = 0.7; b.l = H * (0.05 + k * 0.045);
      }
    } else if (t < T_COEUR) {                                       // le sablier de la maison : le sable coule, il se retourne
      const u = t - T_SABLIER, tour = doux(2.2, 3.1, u) * Math.PI;
      let x, y, z = 0, ang = 0;
      if (i < 32) {                                                 // les montants : deux plateaux et deux flancs galbés
        if (i < 12) { const k = (i % 6) / 5 - 0.5; x = k * 0.58; y = i < 6 ? -0.4 : 0.4; ang = 1.5708; }
        else { const j = i - 12, cote = j % 2 ? 1 : -1, k = (j >> 1) / 9 * 2 - 1; x = cote * (0.035 + 0.22 * Math.pow(Math.abs(k), 0.75)); y = k * 0.33; ang = Math.atan2(cote * Math.sign(k || 1) * 0.2, 0.33) * -1; }
        b.l = H * 0.06;
      } else {                                                      // le sable : vingt cartes passent une à une par le goulot
        const j = i - 32, v = u < 2.2 ? u / 2.2 : u < 3.1 ? 1 : (u - 3.1) / 1.9, sens = u < 3.1 ? 1 : -1;
        const q = LU.borne(v * 24 - j, 0, 1), rang = j;
        const etage = (r) => { let n2 = 0, c2 = 0; while (r >= c2 + n2 + 1) { n2++; c2 += n2; } return [n2, r - c2, n2 + 1]; };
        const [eh, kh, nh] = etage(rang), [eb, kb, nb] = etage(19 - rang);
        const haut = [(kh - (nh - 1) / 2) * 0.055, -0.06 - eh * 0.048], bas = [(kb - (nb - 1) / 2) * 0.062, 0.34 - (5 - eb) * 0.048];
        if (q <= 0) [x, y] = haut; else if (q >= 1) [x, y] = bas;
        else { x = q < 0.5 ? haut[0] * (1 - q * 2) : bas[0] * (q * 2 - 1); y = q < 0.5 ? haut[1] * (1 - q * 2) : bas[1] * (q * 2 - 1); ang = q * 9; z = 0.05 * Math.sin(q * 3.14); }
        if (sens < 0) { x = -x; y = -y; }                           // après le retournement, le haut est l'ancien bas
        b.l = H * 0.05;
      }
      const c2 = Math.cos(tour), s2 = Math.sin(tour);
      b.x = cx + (x * c2 - y * s2) * H; b.y = cy + (x * s2 + y * c2) * H; b.z = z * H + 10; b.rz = ang + tour;
    } else {
      const u = i / total * 6.2832, dedans = i % 4 === 3 ? 0.62 : 1;
      const bat = 1 + 0.07 * Math.pow(Math.max(0, Math.sin((t - T_COEUR) * 5.5)), 6);
      const valse = (t - T_COEUR) > 2 ? Math.min(6.2832, Math.max(0, (t - T_COEUR - 2) * 9 - i * 0.12)) : 0;
      b.l = H * 0.08; b.z = (bat - 1) * 900 + (dedans < 1 ? 30 : 0); b.ry = valse;
      if (V.dernier === 0) {                                        // le cœur qui bat
        const e = H * 0.0225 * dedans * bat, s = Math.sin(u);
        b.x = cx + 16 * s * s * s * e * 1.08; b.y = cy - (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * e - H * 0.03;
        b.rz = s * 0.25;
      } else if (V.dernier === 1) {                                 // la grande étoile
        const p = i / total * 10, k = p | 0, f2 = p - k, coin = (m) => { const a = m * 0.6283 - 1.5708, r = m % 2 ? 0.17 : 0.41; return [Math.cos(a) * r, Math.sin(a) * r]; };
        const a = coin(k), z2 = coin(k + 1);
        b.x = cx + (a[0] + (z2[0] - a[0]) * f2) * H * bat * dedans; b.y = cy + (a[1] + (z2[1] - a[1]) * f2) * H * bat * dedans + H * 0.02;
        b.rz = u;
      } else {                                                      // la maison à la lucarne allumée
        const traits = [[-0.34, 0.36, -0.34, -0.04, 7], [0.34, -0.04, 0.34, 0.36, 7], [-0.3, 0.36, 0.3, 0.36, 9], [-0.43, -0.02, 0, -0.4, 11], [0, -0.4, 0.43, -0.02, 11], [-0.11, 0.02, 0.11, 0.02, 2], [-0.11, 0.2, 0.11, 0.2, 2], [-0.11, 0.05, -0.11, 0.17, 1], [0.11, 0.05, 0.11, 0.17, 1], [0, 0.07, 0, 0.15, 1]];
        let j = i, s = 0;
        while (j >= traits[s][4]) { j -= traits[s][4]; s++; }
        const [x1, y1, x2, y2, m] = traits[s], f2 = (j + 0.5) / m;
        b.x = cx + (x1 + (x2 - x1) * f2) * H * bat; b.y = cy + (y1 + (y2 - y1) * f2) * H * bat; b.l = H * 0.062;
        b.rz = s === 3 ? -0.75 : s === 4 ? 0.75 : s === 2 || s === 5 || s === 6 ? 1.5708 : 0; b.z = s > 4 ? 45 : 0;
      }
    }
    return b;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
