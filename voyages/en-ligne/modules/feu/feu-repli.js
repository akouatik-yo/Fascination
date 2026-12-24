/* Voyages — briques/feu · le repli, quand WebGL2 ou les cibles flottantes manquent
   1. WebGL1 : une flamme procédurale en un seul shader (bruit fractal à domaine déformé, flamme qui se
      fend en deux langues, petites langues brèves, cœur incandescent, fumée, respiration et reprises),
      déclinée pour les trois scènes ; braises en canevas 2D par-dessus.
   2. Sans WebGL du tout : un dégradé animé au canevas 2D et les mêmes braises.
   Idées d’une des versions sources (bifurcation, langues, accalmies puis reprises, scintillement), réécrites ; voir NOTES.md.
   Les outils y gardent un effet simple : souffle = rafale locale, eau = la flamme baisse, essence,
   lycopode, pétard, comète = flambée et gerbe, sels = flamme teintée quelques secondes. */
(function () {
  'use strict';
  const FS1 = `precision highp float;
uniform vec2 uRes; uniform float uT, uInt, uWind, uSurge, uMode, uTintK, uGust, uGustX, uDim; uniform vec3 uTint;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), u.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), u.x), u.y); }
float fb(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * vn(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; } return v; }
// une flamme : q relatif à sa base (x horizontal, h hauteur), largeur w0, graine s
vec2 flamme(vec2 q, float w0, float s, float inten){
  float t = uT, h = q.y;
  float sway = (sin(t * 1.25 + h * 2.1 + s) * .055 + sin(t * 2.63 + .7 + s) * .028 + uWind * .42) * smoothstep(0., .85, h);
  q.x -= sway * (.35 + h * .85);
  vec2 wp = vec2(fb(q * 2.4 + vec2(s, -t * .95)), fb(q * 2.4 + vec2(5.2 + s, 1.7 - t * .72)));
  q += (wp - .5) * .42 * smoothstep(-.05, .75, h);
  float w = w0 * (1. - smoothstep(0., 1.2, h) * .72) * (.92 + .16 * inten);
  float sn = fb(vec2(q.x * 3.1 + s, h * 1.6 - t * 1.15));
  float sp = smoothstep(.38, .78, sn) * smoothstep(.18, .62, h);
  float d = mix(abs(q.x), min(abs(q.x - sp * w * .55), abs(q.x + sp * w * .55)), sp);
  float body = exp(-pow(d / max(w, .02), 2.15));
  float tn = fb(vec2(q.x * 4.2 + s, h * 2.1 - t * 1.55));
  float top = 1. - smoothstep(.52 * inten + .1, 1.38 * inten + .2, h + (tn - .5) * .6);
  float f = body * top * smoothstep(-.06, .07, h);
  float tg = fb(vec2(q.x * 7.5 + s, h * 5.2 - t * 3.4));
  f += smoothstep(.6, .86, tg) * exp(-pow(abs(d / max(w * 1.18, .02)), 2.)) * smoothstep(0., .22, h) * (1. - smoothstep(.45, 1.05, h)) * .5;
  float core = exp(-pow(abs(q.x / max(w * .42, .02)), 2.)) * exp(-pow(max(h, 0.) / .42, 1.6)) * smoothstep(-.03, .05, h);
  return vec2(f, core);
}
vec3 rampe(float f, float core){
  vec3 c = mix(vec3(.62, .09, .015), vec3(1., .4, .06), smoothstep(.02, .5, f));
  c = mix(c, vec3(1., .62, .16), smoothstep(.45, .95, f));
  return mix(c, vec3(1., .9, .66), smoothstep(.6, 1.1, core));
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; float a = uRes.x / uRes.y;
  vec2 p = uv * 2. - 1.; p.x *= a;
  float br = .9 + .09 * sin(uT * .62) + .05 * sin(uT * 1.71 + 1.3);
  float inten = (.35 + .7 * uInt) * br * (1. + uSurge * .35) * uDim;
  vec2 fc = vec2(0.); vec3 bg = vec3(.016, .012, .018);
  float gust = uGust * exp(-pow(abs((p.x - uGustX) * 1.5), 2.));
  if (uMode < .5){
    vec2 q = p - vec2(0., -.46); q.x -= gust * .25 * max(q.y, 0.);
    fc = flamme(q, .335, 0., inten);
    bg = mix(bg, vec3(.075, .048, .038), uv.y);
    float bed = exp(-pow(abs(q.x / .55), 2.)) * exp(-pow(abs((q.y + .02) / .05), 2.));
    fc.x += bed * (.55 + .3 * vn(vec2(p.x * 9., uT * .7)));
  } else if (uMode < 1.5){
    // sept cases, deux rangs décalés d'une demi-case ; chaque flamme reste dans sa case (bords fondus)
    float n = 7., cw = 2. * a / n, cx = uv.x * n, i = floor(cx), fx = fract(cx) - .5;
    float hgt = .45 + .4 * vn(vec2(i * 3.1, uT * .35));
    vec2 q = vec2(fx * cw, (p.y + .98) / hgt);
    q.x -= gust * .2 * max(q.y, 0.);
    fc = flamme(q, cw * .3, i * 7.7, inten) * smoothstep(.5, .3, abs(fx));
    float cx2 = uv.x * n + .5, i2 = floor(cx2), f2 = fract(cx2) - .5;
    vec2 q2 = vec2(f2 * cw, (p.y + .98) / (.35 + .35 * vn(vec2(i2 * 5.3, uT * .3))));
    fc = max(fc, flamme(q2, cw * .26, i2 * 3.3 + 40., inten) * .8 * smoothstep(.5, .3, abs(f2)));
    fc.x += smoothstep(.06, 0., uv.y) * (.5 + .4 * vn(vec2(p.x * 12., uT)));
  } else {
    float r = length(p), R = .3, ang = atan(p.y, p.x);
    float seg = 11., k = floor((ang / 6.2831853 + .5) * seg), fa = fract((ang / 6.2831853 + .5) * seg) - .5;
    float sw = 6.2831853 * R / seg;
    vec2 q = vec2(fa * sw, (r - R) / .5);
    fc = flamme(q, sw * .3, k * 4.1, inten * .8) * smoothstep(.5, .3, abs(fa)) * smoothstep(-.02, .04, r - R + .03);
    float core = smoothstep(R, R * .8, r), cell = fb(p * 7. + uT * .3);
    fc.x += core * (.35 + .35 * cell); fc.y += core * .12 * smoothstep(.5, .8, cell);
  }
  vec3 col = bg + vec3(1., .5, .16) * exp(-length(p - vec2(0., uMode > 1.5 ? 0. : -.3)) * 1.8) * .2 * inten;
  vec3 fl = rampe(fc.x, fc.y) * (.9 + .2 * fb(p * 9. - vec2(0., uT * 2.1)));
  fl = mix(fl, uTint * dot(fl, vec3(.3, .55, .15)) * 2., uTintK);
  col += fl * min(fc.x, 1.25) * .9 * inten + vec3(1., .8, .5) * fc.y * .25 * inten;
  float lm = max(col.r, max(col.g, col.b));
  col *= (1. - exp(-lm * 1.2)) / max(lm, 1e-4);   // compression sur le canal le plus fort : la teinte reste
  col *= mix(.55, 1., smoothstep(1.4, .4, length(p * vec2(.82, 1.))));
  col += (h21(gl_FragCoord.xy + uT) - .5) * .014;
  gl_FragColor = vec4(col, 1.);
}`;

  function creer(canvas, W, H, cfg0) {
    let w = W, h = H, gl = null, prog = null, L = {}, mode2d = false;
    const d = () => Math.min(1.5, window.devicePixelRatio || 1);
    const ov = document.createElement('canvas');
    ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    canvas.after(ov);
    const g2 = ov.getContext('2d');
    let c2 = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, depth: false, alpha: false });
      if (!gl) throw new Error('pas de WebGL');
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 aP; void main(){ gl_Position = vec4(aP, 0., 1.); }'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS1));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('liaison');
      gl.useProgram(prog);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(prog, 'aP'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['uRes', 'uT', 'uInt', 'uWind', 'uSurge', 'uMode', 'uTint', 'uTintK', 'uGust', 'uGustX', 'uDim']) L[n] = gl.getUniformLocation(prog, n);
    } catch (e) {
      gl = null; mode2d = true;
      c2 = canvas.getContext('2d');
    }
    let t = 0, surge = 0, surgeT = 0, next = 6, gust = 0, gustX = 0, tint = [1, 1, 1], tintK = 0, dim = 1, flash = 0;
    const braises = [];
    function taille(W2, H2) { w = W2; h = H2; }
    function caler() {
      const k = d(), cw = Math.round(w * k), ch = Math.round(h * k);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      if (ov.width !== cw || ov.height !== ch) { ov.width = cw; ov.height = ch; }
      return k;
    }
    function source(cfg) {
      if (cfg.scene === 'front') return [Math.random() * w, h * 0.97];
      if (cfg.scene === 'boule') { const a = Math.random() * Math.PI * 2, r = Math.min(w, h) * 0.18; return [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }
      return [w / 2 + (Math.random() - 0.5) * w * 0.2, h * 0.76];
    }
    function gerbe(x, y, n, col) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 260; braises.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, l: 0, m: 0.6 + Math.random() * 1.4, col }); }
      if (braises.length > 500) braises.splice(0, braises.length - 500);
    }
    function image(now, dt, cfg) {
      t += dt;
      if (t > next) { surgeT = surgeT > 0 ? -0.35 : 1; next = t + 5 + Math.random() * 9; }
      surge += (surgeT - surge) * (1 - Math.exp(-dt * 0.7));
      gust *= Math.exp(-dt * 2.5); tintK *= Math.exp(-dt * 0.25); dim += (1 - dim) * (1 - Math.exp(-dt * 0.4)); flash *= Math.exp(-dt * 2);
      const k = caler();
      const mode = cfg.scene === 'front' ? 1 : cfg.scene === 'boule' ? 2 : 0;
      if (gl) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(L.uRes, canvas.width, canvas.height); gl.uniform1f(L.uT, t); gl.uniform1f(L.uInt, cfg.int + flash * 0.6);
        gl.uniform1f(L.uWind, cfg.draft); gl.uniform1f(L.uSurge, Math.max(0, surge) + flash); gl.uniform1f(L.uMode, mode);
        gl.uniform3f(L.uTint, tint[0], tint[1], tint[2]); gl.uniform1f(L.uTintK, Math.min(0.85, tintK)); gl.uniform1f(L.uGust, gust); gl.uniform1f(L.uGustX, gustX); gl.uniform1f(L.uDim, dim);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        const g = c2; g.setTransform(k, 0, 0, k, 0, 0);
        g.fillStyle = '#060406'; g.fillRect(0, 0, w, h);
        const fl = (0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1)) * (0.6 + cfg.int * 0.6) * dim * (1 + Math.max(0, surge) * 0.4);
        const pts = mode === 1 ? [...Array(7)].map((_, i) => [w * (i + 0.5) / 7, h, h * 0.45]) : mode === 2 ? [[w / 2, h / 2, Math.min(w, h) * 0.42]] : [[w / 2, h * 0.78, h * 0.5]];
        for (const [x, y, r] of pts) {
          const gr = g.createRadialGradient(x, y - r * 0.25, 0, x, y - r * 0.25, r * fl);
          gr.addColorStop(0, 'rgba(255,240,200,.95)'); gr.addColorStop(0.25, 'rgba(255,170,60,.75)'); gr.addColorStop(0.6, 'rgba(200,60,10,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y - r * 0.25, r * fl, 0, Math.PI * 2); g.fill();
        }
      }
      // braises
      const g = g2; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
      if (cfg.sparks && Math.random() < 0.6 * (0.5 + cfg.int)) {
        const s = source(cfg);
        braises.push({ x: s[0], y: s[1], vx: s[2] ? s[2] * 80 : (Math.random() - 0.5) * 30, vy: s[3] ? s[3] * 80 : -(40 + Math.random() * 90), l: 0, m: 1.5 + Math.random() * 2.5 });
      }
      g.globalCompositeOperation = 'lighter';
      for (let i = braises.length - 1; i >= 0; i--) {
        const b = braises[i]; b.l += dt;
        if (b.l > b.m) { braises.splice(i, 1); continue; }
        b.vx += (cfg.draft * 60 + (Math.random() - 0.5) * 80) * dt + gust * 200 * dt * Math.exp(-Math.pow((b.x - gustX * w / 2 - w / 2) / (w * 0.3), 2));
        if (cfg.scene !== 'boule') b.vy += -20 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const a = Math.sin(Math.min(1, b.l / b.m) * Math.PI) * (0.55 + 0.45 * Math.sin(t * 9 + i));
        g.fillStyle = b.col || `rgba(255,${150 + ((i * 37) % 80)},60,${a})`;
        g.globalAlpha = b.col ? a : 1;
        g.beginPath(); g.arc(b.x, b.y, 1.2 + (i % 3) * 0.5, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    let bas = null;
    function pointeur(type, x, y, cfg) {
      if (type === 'bas') bas = { x, y };
      if (type === 'bouge' && bas && cfg.tool === 'souffle') { gust = Math.max(-1.5, Math.min(1.5, gust + (x - bas.x) / w * 6)); gustX = (x / w) * 2 - 1; bas = { x, y }; }
      if (type !== 'haut' || !bas) return;
      const k = cfg.tool;
      if (k === 'eau') { dim = 0.45; gerbe(x, y, 20, 'rgb(170,200,230)'); }
      else if (k === 'sels') { const S = window.FEU_SPECTRE.SELS, s = S[cfg.sel] || S.cu; const c = cfg.sel === 'tous' ? [1, 0.4, 1] : s.col; const m = Math.max(...c); tint = c.map((v) => v / m); tintK = 1; gerbe(x, y, 40, cfg.sel === 'tous' ? '#fff' : s.css); }
      else if (k !== 'souffle' && k !== 'buches') { flash = k === 'petard' ? 1.2 : 0.7; gerbe(x, y, k === 'comete' ? 90 : 50, k === 'comete' ? '#fff6dd' : null); }
      bas = null;
    }
    return {
      image, taille, pointeur, regler() { /* l'état est lu à chaque image */ },
      detruire() { ov.remove(); try { if (gl) { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } } catch (e) { /* rien */ } },
      get mode() { return mode2d ? 'canevas 2D' : 'WebGL1'; },
    };
  }
  window.FEU_REPLI = { creer };
})();
