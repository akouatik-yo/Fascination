/* Voyages · flamme — flammes procédurales (WebGL 2) d'après le Feu : suie incandescente (corps noir), cœur bleu des gaz, ondulation de bruit, sels qui teintent la lumière.
   Global FLAMME. Aucune dépendance, aucune requête réseau. Plusieurs flammes par image (jusqu'à 12), le canvas reste transparent (alpha prémultiplié) : pose-le au-dessus de ta scène.
   const F = FLAMME.creer(canvas, { qualite: 1 });                    // null sans WebGL 2
   F.image([{ x, y, h, l, sel: 'cu' | couleur: '#40ffc0', intensite: 1, vent: 0, vie: 0..1 }], t);   // x, y = pied de la flamme en pixels CSS ; h, l = hauteur, largeur
   F.lumiere(flamme) → { r, g, b, k }   couleur et force de la lumière que la flamme jette sur la scène (à donner à ton éclairage)
   FLAMME.SELS  { cu, k, sr, b, na, li, ca, ba } : nom, formule, couleur #rrggbb (tests de flamme du laboratoire)     FLAMME.hex('#rrggbb') → [r, g, b] 0..1
   `sel` teinte le corps de la flamme comme un test de flamme ; `couleur` fait de même avec une teinte libre ; sans l'un ni l'autre : flamme de bougie (orange, cœur bleu). */
(function (g) {
  'use strict';
  const SELS = {
    cu: { nom: 'cuivre', formule: 'CuCl₂', couleur: '#00ffc6' }, k: { nom: 'potassium', formule: 'KCl', couleur: '#d06bff' }, sr: { nom: 'strontium', formule: 'SrCl₂', couleur: '#ff003c' },
    b: { nom: 'bore', formule: 'H₃BO₃', couleur: '#00ff76' }, na: { nom: 'sodium', formule: 'NaCl', couleur: '#ff8700' }, li: { nom: 'lithium', formule: 'LiCl', couleur: '#ff0072' },
    ca: { nom: 'calcium', formule: 'CaCl₂', couleur: '#ff6a1a' }, ba: { nom: 'baryum', formule: 'BaCl₂', couleur: '#b6ff3c' }
  };
  const hex = (s) => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
  const MAX = 12;
  const VS = '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }';
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT; uniform int uN;
uniform vec4 uA[${MAX}];   // pied x, pied y (px, origine en haut), hauteur, largeur
uniform vec4 uB[${MAX}];   // intensité, vent, vie, graine
uniform vec4 uC[${MAX}];   // teinte rgb, force de la teinte
out vec4 o;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
// corps noir : de la braise (rouge sombre) au blanc chaud, approché pour T entre 0 et 1
vec3 bb(float T){ T = clamp(T, 0., 1.); return vec3(smoothstep(.0, .35, T), smoothstep(.2, .75, T) * .92, smoothstep(.55, 1., T) * .85) * (.25 + 1.5 * T); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 acc = vec3(0.); float al = 0.;
  for (int i = 0; i < ${MAX}; i++){
    if (i >= uN) break;
    vec4 A = uA[i], B = uB[i], C = uC[i];
    float H = A.z, W = A.w; if (H < 1.) continue;
    vec2 q = vec2((p.x - A.x) / W, (A.y - p.y) / H);       // q.y de 0 (pied) à 1 (pointe) ; q.x en largeurs
    if (q.y < -.3 || q.y > 1.5 || abs(q.x) > 2.2) continue;
    float t = uT * (1.4 + .5 * B.w) + B.w * 31.;
    // ondulation : le haut de la flamme se laisse porter (bruit qui monte) et le vent la penche
    float wob = (fbm(vec2(q.x * 1.6 + B.w * 7., q.y * 2.4 - t * 1.9)) - .5) * (.25 + 1.1 * q.y) + B.y * q.y * q.y * .9;
    float x = q.x - wob;
    float vie = clamp(B.z, 0., 1.);
    float top = (.55 + .45 * vie) * (.9 + .1 * B.x);                    // hauteur utile
    float y = q.y / top;
    // profil : large près du pied (goutte), pointe étirée, déchirée par le bruit
    float lar = pow(max(0., 1. - y), .7) * (.5 + .5 * smoothstep(0., .18, y)) * (.35 + .4 * (1. - smoothstep(0., .35, y)) * .5 + .3);
    float tear = fbm(vec2(x * 2.3, y * 3.1 - t * 2.6 + B.w * 3.));
    float d = abs(x) / max(lar, 1e-3);
    float dens = smoothstep(1.02, .12, d + (tear - .5) * .55 * smoothstep(.1, 1., y)) * smoothstep(-.06, .1, y) * smoothstep(1.05, .82, y + (tear - .5) * .25);
    dens *= 1. - smoothstep(0., -.18, q.y) * 0.;                       // rien sous le pied
    if (dens <= .002) { continue; }
    // température : chaude au cœur et au pied, froide sur les bords et à la pointe
    float T = clamp((1. - d * .85) * (1. - y * .85) * (.7 + .5 * B.x) + (tear - .5) * .25, 0., 1.);
    vec3 col = bb(T * 1.05);
    // cœur bleu des gaz, à la base de la flamme (rayonnement de CH* et C2*)
    float bleu = smoothstep(.3, 0., y) * smoothstep(.65, .0, d) * (1. - C.w * .6);
    col += vec3(.1, .28, 1.) * bleu * .9;
    // sel : la lumière de la flamme prend la couleur des raies, en gardant sa luminosité
    float lum = dot(col, vec3(.28, .58, .14));
    col = mix(col, C.rgb * lum * 2.1 + C.rgb * smoothstep(.25, .8, T) * .35, C.w * .85);
    float a = clamp(dens * (.55 + .6 * T), 0., 1.);
    acc += col * a * (1. - al) * 1.15; al += a * (1. - al);
    // halo diffus autour de la flamme
    float hd = exp(-(x * x * .9 + (q.y - .35) * (q.y - .35) * 1.1) * 3.2) * .13 * B.x;
    acc += mix(vec3(1., .5, .18), C.rgb, C.w) * hd * (1. - al); al = min(1., al + hd * .25);
  }
  acc = 1. - exp(-acc * 1.25);                                       // tonalité : le cœur reste chaud, pas écrêté
  o = vec4(acc * al, al);
}`;
  function creer(canvas, opt) {
    opt = opt || {}; const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: !!opt.preserver }); if (!gl) return null;
    let prog = null, loc = {}, perdu = false;
    function monter() {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      loc = {}; ['uRes', 'uT', 'uN', 'uA', 'uB', 'uC'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });
    }
    monter();
    const garde = g.SOCLE && g.SOCLE.gardeGL ? g.SOCLE.gardeGL(canvas, { perdu() { perdu = true; }, restaure() { monter(); perdu = false; } }) : null;
    const F = {
      canvas, garde,
      taille() { const d = Math.min(g.devicePixelRatio || 1, 2) * (opt.qualite || 1), w = canvas.clientWidth ? Math.max(1, Math.round(canvas.clientWidth * d)) : canvas.width, h = canvas.clientHeight ? Math.max(1, Math.round(canvas.clientHeight * d)) : canvas.height; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } return d; },
      image(flammes, t) {
        if (perdu) return; const d = F.taille(); const n = Math.min(MAX, flammes.length), A = new Float32Array(MAX * 4), B = new Float32Array(MAX * 4), C = new Float32Array(MAX * 4);
        for (let i = 0; i < n; i++) {
          const f = flammes[i], col = f.sel && SELS[f.sel] ? hex(SELS[f.sel].couleur) : f.couleur ? hex(f.couleur) : [1, .55, .2], teinte = f.sel || f.couleur ? 1 : 0;
          A.set([f.x * d, f.y * d, f.h * d, (f.l || f.h * .28) * d], i * 4); B.set([f.intensite == null ? 1 : f.intensite, f.vent || 0, f.vie == null ? 1 : f.vie, f.graine == null ? i * 1.7 : f.graine], i * 4); C.set([col[0], col[1], col[2], teinte * (f.teinte == null ? 1 : f.teinte)], i * 4);
        }
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(prog);
        gl.uniform2f(loc.uRes, canvas.width, canvas.height); gl.uniform1f(loc.uT, t || 0); gl.uniform1i(loc.uN, n); gl.uniform4fv(loc.uA, A); gl.uniform4fv(loc.uB, B); gl.uniform4fv(loc.uC, C);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      lumiere(f) { const col = f.sel && SELS[f.sel] ? hex(SELS[f.sel].couleur) : f.couleur ? hex(f.couleur) : null; const base = [1, .62, .28]; const k = f.intensite == null ? 1 : f.intensite; if (!col) return { r: base[0], g: base[1], b: base[2], k }; const m = .8; return { r: base[0] * (1 - m) + col[0] * m, g: base[1] * (1 - m) + col[1] * m, b: base[2] * (1 - m) + col[2] * m, k }; },
      detruire() { try { gl.deleteProgram(prog); } catch (e) { /* */ } }
    };
    return F;
  }
  g.FLAMME = { creer, SELS, hex, MAX };
})(typeof window !== 'undefined' ? window : globalThis);
