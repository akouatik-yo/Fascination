/* Fourmilière (Voyages) — la coupe : le nid vu de côté, comme dans une fourmilière d'observation.
   Terre en strates (photo de coupe, ou bouchon dessiné en strates humides tant qu'elle manque), cavités tirées
   d'un champ de distance calculé sur le graphe du nid (chambres et galeries creusées, à moitié creusées,
   éboulées : la terre se referme et se rouvre), parois tassées éclairées d'en haut, fond des cavités en
   profondeur, herbe et ciel au-dessus de la surface, racines et cailloux des planches pris dans la terre (jamais
   sur le tracé d'une galerie prévue), couvain posé sur le plancher des chambres (œufs, larves, cocons), jardin
   de champignon des coupeuses, tas de déchets, et les fourmis de profil (corps « profil » cuits dans l'atlas).
   Dépend de : fo-outils.js, fo-gl.js, fo-colonie.js, fo-nid.js ; appelé par fo-rendu.js. */
(function (FOU) {
  'use strict';
  const O = FOU.outils, GLU = FOU.gl, K = FOU.colonie;
  const { TAU, clamp, lerp, angleDiff } = O;

  const FS_COUPE = `#version 300 es
precision highp float;
uniform vec4 uVp; uniform vec3 uCam; uniform vec2 uNid; // largeur, profondeur
uniform sampler2D uSol; uniform sampler2D uSdf; uniform sampler2D uFond;
uniform float uFondOk; uniform vec3 uLum; uniform vec3 uAmb; uniform float uNeon; uniform float uNuit; uniform float uTemps; uniform float uAspectSol; uniform float uPluie;
uniform float uLigne; uniform float uPhoto;   // fraction de la photo où commence la terre ; 1 = vraie photo (avec herbe et ciel)
out vec4 o;
${GLU.GLSL_BRUIT}
float lum(vec3 c){ return dot(c, vec3(0.3, 0.55, 0.15)); }
vec3 photo(vec2 st, float lod) {
  // la photo couvre la largeur du nid ; au-delà, miroir horizontal (sans couture) ; sous le bas, miroir vertical
  st.x = abs(mod(st.x + 1.0, 2.0) - 1.0);
  if (st.y > 1.0) st.y = 2.0 - st.y;
  return texture(uSol, vec2(st.x, max(st.y, 0.002)), lod).rgb;
}
uniform float uSdfK;   // texels du champ de distance par mm
float sdf(vec2 w) {
  vec2 uv = w * uSdfK / vec2(textureSize(uSdf, 0));
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 40.0;
  return texture(uSdf, uv).r;
}
// lecture bicubique (B-spline en quatre lectures bilinéaires) : en gros plan, la paroi est une courbe, plus une suite de facettes d'un millimètre
float sdfLisse(vec2 w) {
  vec2 n = vec2(textureSize(uSdf, 0)), p = w * uSdfK;
  if (p.x < 0.0 || p.y < 0.0 || p.x > n.x || p.y > n.y) return 40.0;
  p -= 0.5; vec2 f = fract(p), i = p - f, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - 0.5 + w1 / g0) / n, h1 = (i + 1.5 + w3 / g1) / n;
  return g0.y * (g0.x * texture(uSdf, h0).r + g1.x * texture(uSdf, vec2(h1.x, h0.y)).r) + g1.y * (g0.x * texture(uSdf, vec2(h0.x, h1.y)).r + g1.x * texture(uSdf, h1).r);
}
void main(){
  vec2 px = gl_FragCoord.xy - uVp.xy; px.y = uVp.w - px.y;
  vec2 w = uCam.xy + (px - uVp.zw * 0.5) / uCam.z;
  float L = uNid.x, H = L * uAspectSol;
  // coordonnées dans la photo : y = 0 (surface du sol) tombe sur la ligne de terre de la photo
  vec2 st = vec2(w.x / L, uLigne + w.y / H);
  float pxmm = 1.0 / uCam.z;
  vec3 terre = photo(st, 0.0);
  // grain fin en gros plan : la photo reprise six fois plus petite (tournée), ramenée à sa moyenne locale
  float magC = uCam.z * L / float(textureSize(uSol, 0).x);
  float fdC = smoothstep(1.0, 3.0, magC) * step(0.0, w.y);
  if (fdC > 0.001) {
    vec2 tq = mat2(0.6, 0.8, -0.8, 0.6) * st * vec2(1.0, uAspectSol) * 6.1 + vec2(0.31, 0.77);
    tq = abs(mod(tq + 1.0, 2.0) - 1.0);
    float gq = lum(texture(uSol, tq).rgb) / max(0.04, lum(texture(uSol, tq, 4.0).rgb));
    terre *= mix(1.0, clamp(gq, 0.6, 1.45), fdC * 0.5);
  }
  float lumF = 0.62 + 0.38 * (1.0 - uNuit);
  vec3 lumT = (uAmb + uLum) * lumF;
  // cavités : champ de distance du nid en mm (flottant, négatif dans le vide), lu en bilinéaire
  vec2 su = vec2(w.x / L, w.y / uNid.y);
  bool dansNid = su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0;
  float d0 = dansNid ? sdfLisse(w) : 8.0;
  // paroi grumeleuse à l'échelle des grains, sans pointes : ondulation douce, grain de la photo (les grains clairs
  // débordent dans le vide), grain fin qui ne s'ajoute qu'en gros plan ; le bord reste lissé au pixel (couverture)
  float pres = 1.0 - smoothstep(0.0, 3.5, abs(d0));
  float zoomFin = smoothstep(2.0, 0.35, pxmm);
  float rugo = (vbruit(w * 0.45) - 0.5) * 0.8 + (lum(photo(st, 2.4 + zoomFin)) - 0.42) * mix(0.7, 0.45, zoomFin) * uPhoto + (vbruit(w * 1.7) - 0.5) * 0.35 * (0.4 + 0.6 * zoomFin);
  float d = d0 + rugo * mix(0.45, 1.0, pres);
  float aa = max(0.1, pxmm * 0.85);
  float vide = 1.0 - smoothstep(-aa, aa, d);            // part du pixel dans la cavité
  // où sont la voûte et le plancher : sondes verticales (robustes même au milieu d'une galerie étroite)
  float dH1 = sdf(w - vec2(0.0, 0.9)), dH2 = sdf(w - vec2(0.0, 2.4));
  float dB1 = sdf(w + vec2(0.0, 0.9)), dB2 = sdf(w + vec2(0.0, 2.4));
  float voute = max(smoothstep(-0.6, 0.9, dH1), 0.6 * smoothstep(-0.6, 0.9, dH2));       // le plafond est juste au-dessus
  float plancher = max(smoothstep(-0.6, 0.9, dB1), 0.55 * smoothstep(-0.6, 0.9, dB2));    // le sol est juste en dessous
  float linteau = (1.0 - smoothstep(-0.4, 0.6, dB1)) * step(0.0, d);   // terre au-dessus d'une cavité (bord supérieur)
  float seuil = (1.0 - smoothstep(-0.4, 0.6, dH1)) * step(0.0, d);     // terre sous une cavité (bord inférieur)
  vec3 c;
  if (w.y < 0.0 && uPhoto < 0.5) {
    // bouchon : ciel et herbe dessinés
    vec3 ciel = mix(vec3(0.95, 0.78, 0.52), vec3(0.42, 0.52, 0.62), clamp(-w.y / 120.0, 0.0, 1.0));
    ciel = mix(ciel, vec3(0.05, 0.07, 0.12), uNuit * 0.85);
    float brin = step(-w.y, (3.0 + 10.0 * vbruit(vec2(w.x * 0.9, 0.0))) * smoothstep(0.35, 0.05, abs(fract(w.x * 0.6) - 0.5)));
    c = mix(ciel, vec3(0.12, 0.16, 0.06) * lumF, brin);
  } else if (st.y < 0.0) {
    // au-dessus de la photo : le décor du lieu, flou, ou un ciel
    vec3 ciel = mix(vec3(0.96, 0.84, 0.62), vec3(0.6, 0.7, 0.82), clamp(-st.y * 3.0, 0.0, 1.0));
    if (uFondOk > 0.5) ciel = texture(uFond, vec2(fract(w.x / (L * 1.6) + 0.3), clamp(0.55 + st.y * 1.2, 0.02, 0.98)), 3.0).rgb;
    c = ciel * (1.0 - uNuit * 0.85) + vec3(0.01, 0.015, 0.03) * uNuit;
  } else {
    // la photo : herbe et racines en haut, strates dessous
    c = terre * (w.y < 0.0 ? lumF : 1.0) * (w.y < 0.0 ? vec3(1.0) : lumT * 1.05);
    c *= w.y < 0.0 ? 1.0 : (1.0 - clamp(w.y / uNid.y, 0.0, 1.2) * 0.12);
  }
  if (w.y >= 0.0) {
    // grain fin de la terre (relief tiré de la photo), éclairé d'en haut
    float eps = max(0.6, pxmm) / H;
    float gy = lum(photo(st + vec2(0.0, eps), 0.0)) - lum(photo(st - vec2(0.0, eps), 0.0));
    float gx = lum(photo(st + vec2(eps * uAspectSol, 0.0), 0.0)) - lum(photo(st - vec2(eps * uAspectSol, 0.0), 0.0));
    c *= 1.0 + clamp(-gy * 2.2 - gx * 0.8, -0.25, 0.25);
    // la paroi, côté terre : un liseré de terre tassée, plus lisse ; le bord supérieur (linteau) attrape la lumière,
    // le bord inférieur (seuil) est un peu dans l'ombre portée du rebord
    float lip = smoothstep(max(1.2, pxmm * 3.0), 0.1, d) * step(0.0, d);
    vec3 tasse = photo(st, 1.6) * lumT * vec3(1.08, 1.0, 0.9);
    c = mix(c, tasse * (1.02 + 0.28 * linteau - 0.1 * seuil), lip * 0.55);
    c += lumT * terre * smoothstep(0.6, 0.05, d) * step(0.0, d) * linteau * 0.26;   // arête du linteau, éclairée
    // l'intérieur : la même terre, plus loin dans l'épaisseur (le fond de la cavité) ; jamais noir
    float prof = smoothstep(0.0, -6.0, d);
    vec3 meme = photo(st + vec2(0.0, 1.6 / H), 1.4);
    float lm = lum(meme);
    vec3 fond = mix(meme, vec3(lm) * vec3(1.0, 0.92, 0.82), 0.25 + 0.2 * prof) * lumT * (0.5 - 0.14 * prof);
    fond *= mix(vec3(1.0), vec3(0.86, 0.9, 1.04), 0.4 * prof);          // l'ombre profonde vire un peu au froid (ciel)
    // voûte : à l'ombre du surplomb, de plus en plus sombre vers le plafond
    fond *= 1.0 - 0.58 * voute * (1.0 - 0.3 * prof);
    // plancher : la lumière d'en haut y tombe ; grains, déblais, petits creux entre les grains
    float grains = vbruit(w * 2.6) * 0.6 + vbruit(w * 6.3) * 0.4;
    vec3 sol = photo(st, 2.2) * lumT * (0.62 + 0.55 * grains) * vec3(1.06, 0.98, 0.88);
    fond = mix(fond, sol, plancher * 0.88);
    fond *= 1.0 - smoothstep(0.62, 0.88, grains) * plancher * 0.28;
    float miettes = plancher * smoothstep(0.58, 0.78, vbruit(w * 4.5 + 3.0));
    fond = mix(fond, terre * lumT * 1.1, miettes * 0.5);
    // épaisseur de la paroi juste sous le linteau : une ombre douce ; au pied, le bord du plancher s'éclaire
    float bordIn = smoothstep(-1.1, 0.0, d);
    fond *= 1.0 - bordIn * voute * 0.32;
    fond += lumT * terre * bordIn * plancher * 0.18;
    fond = max(fond, terre * lumT * 0.2);                                 // aucune zone noire
    c = mix(c, fond, vide);
  }
  if (uNeon > 0.5) {
    float l = lum(terre);
    vec3 b = vec3(0.012, 0.014, 0.028) + vec3(0.03, 0.06, 0.12) * smoothstep(0.3, 0.7, l) * 0.45;
    if (w.y < 0.0) b = vec3(0.005, 0.007, 0.018) + vec3(0.1, 0.5, 0.35) * smoothstep(0.3, 0.6, terre.g - terre.r) * 0.4;
    float bord = smoothstep(1.4, 0.0, abs(d));
    b += vec3(0.15, 0.75, 1.0) * bord * 0.9;
    b = mix(b, vec3(0.014, 0.02, 0.04) + vec3(0.05, 0.2, 0.4) * smoothstep(-4.0, 0.0, d) * 0.18 + vec3(0.06, 0.3, 0.45) * plancher * 0.08, vide);
    c = b;
  }
  float bordX = smoothstep(-40.0, 10.0, min(w.x, L - w.x));
  c *= mix(0.55, 1.0, bordX);
  o = vec4(c, 1.0);
}`;

  // ligne de terre de chaque photo de coupe (fraction de la hauteur) : au-dessus, l'herbe et le ciel de la photo
  const LIGNE = { jardin: 0.125, prairie: 0.2, tropical: 0.115 };

  // ---------- Bouchon de terre en coupe (strates humides) ----------
  function terreBouchon(type) {
    const Wc = 512, Hc = 768, cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc; const g = cv.getContext('2d');
    const im = g.createImageData(Wc, Hc), d = im.data;
    const pal = type === 'tropical' ? [[40, 26, 18], [92, 46, 26], [150, 72, 36], [176, 96, 50]] : type === 'prairie' ? [[44, 34, 24], [78, 56, 36], [122, 92, 60], [168, 140, 98]] : [[48, 34, 24], [90, 62, 40], [118, 86, 58], [140, 110, 78]];
    for (let y = 0; y < Hc; y++) for (let x = 0; x < Wc; x++) {
      const u = x / Wc, v = y / Hc;
      const ond = (O.fbm2(u * 3, v * 0.6, 5, 3) - 0.5) * 0.12;
      const t = clamp(v + ond, 0, 1) * 3;
      const k = Math.min(2, Math.floor(t)), f = t - k;
      const c0 = pal[k], c1 = pal[k + 1];
      const gr = O.fbm2(u * 90, v * 135, 9, 2), gros = O.fbm2(u * 14, v * 21, 3, 3), fin = O.hash2(x >> 1, y >> 1, 4);
      const m = 0.7 + gr * 0.45 + (gros - 0.5) * 0.32 + (fin - 0.5) * 0.16 + (O.hash2(x, y, 1) - 0.5) * 0.08;
      const i = (y * Wc + x) * 4;
      for (let q = 0; q < 3; q++) d[i + q] = clamp(lerp(c0[q], c1[q], O.lisse(0.6, 1, f)) * m, 0, 255);
      d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    // quelques galets clairs
    const rng = O.mulberry32(type.length * 31);
    for (let k = 0; k < 40; k++) { const x = rng() * Wc, y = 60 + rng() * (Hc - 60), r = 2 + rng() * 7; const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); gr.addColorStop(0, 'rgba(200,190,170,0.8)'); gr.addColorStop(1, 'rgba(70,60,50,0.7)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.7, rng() * 3, 0, TAU); g.fill(); }
    return cv;
  }

  // ---------- Champ de distance des cavités ----------
  const SDF_K = 1;   // texels par mm (le champ est flottant et lu en bilinéaire : le bord reste lisse au pixel)
  function construireSdf(nid) {
    const Wd = Math.ceil(nid.largeur * SDF_K), Hd = Math.ceil(nid.profondeur * SDF_K), ik = 1 / SDF_K;
    const F = nid._sdf && nid._sdf.length === Wd * Hd ? nid._sdf : new Float32Array(Wd * Hd);
    F.fill(40);
    const RACC = 5;
    const boite = (x0, y0, x1, y1, f) => {
      const I0 = Math.max(0, Math.floor(x0 * SDF_K)), I1 = Math.min(Wd - 1, Math.ceil(x1 * SDF_K)), J0 = Math.max(0, Math.floor(y0 * SDF_K)), J1 = Math.min(Hd - 1, Math.ceil(y1 * SDF_K));
      for (let j = J0; j <= J1; j++) for (let i = I0; i <= I1; i++) {
        // union douce (rayon ~ RACC mm) : une galerie s'évase en entrant dans une chambre, au lieu d'y laisser une pointe de terre
        const v = f((i + 0.5) * ik, (j + 0.5) * ik), k = j * Wd + i, u = F[k], e = RACC - Math.abs(v - u);
        F[k] = Math.min(u, v) - (e > 0 ? e * e / (4 * RACC) : 0);
      }
    };
    // chambres : ellipses (aplaties) creusées en proportion de leur état ; plancher plat
    for (const n of nid.noeuds) {
      if (n.etat < 0.05) continue;
      const e = n.type === 'entree' ? 1 : Math.sqrt(n.etat);
      const rx = n.rx * e, ry = n.ry * e;
      boite(n.x - rx - 8, n.y - ry - 8, n.x + rx + 8, n.y + ry + 8, (x, y) => {
        const dx = (x - n.x) / rx, dy = (y - n.y) / ry;
        const ang = Math.atan2(dy, dx);
        const bosse = 1 + 0.13 * Math.sin(ang * 3 + n.idx * 1.7) + 0.07 * Math.sin(ang * 5 + n.idx * 0.9);
        const dl = Math.sqrt(dx * dx + dy * dy) / bosse;
        let d = (dl - 1) * Math.min(rx, ry);
        const pl = y - (n.y + ry * 0.78); if (pl > 0) d = Math.max(d, pl);   // plancher aplati
        return d;
      });
    }
    // galeries : courbes de Bézier en segments ; une galerie en cours n'est creusée que depuis son départ
    const T = { x: 0, y: 0, tx: 0, ty: 0 };
    for (let k = 0; k < nid.aretes.length; k++) {
      const a = nid.aretes[k]; if (a.etat < 0.03) continue;
      const na = nid.noeuds[a.a], nb = nid.noeuds[a.b];
      const depuisA = na.etat >= nb.etat;
      const N = 12, r = a.w * 0.5;
      const pts = [];
      for (let s = 0; s <= N; s++) {
        let u = s / N; if (a.etat < 0.97) { u = depuisA ? u * a.etat : 1 - u * a.etat; }
        const uu = 1 - u; pts.push([uu * uu * na.x + 2 * uu * u * a.kx + u * u * nb.x, uu * uu * na.y + 2 * uu * u * a.ky + u * u * nb.y]);
      }
      // la galerie entière d'un coup (ses segments ne doivent pas s'ajouter entre eux), un peu irrégulière en largeur
      let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const p of pts) { bx0 = Math.min(bx0, p[0]); by0 = Math.min(by0, p[1]); bx1 = Math.max(bx1, p[0]); by1 = Math.max(by1, p[1]); }
      boite(bx0 - r - 7, by0 - r - 7, bx1 + r + 7, by1 + r + 7, (x, y) => {
        let m = 1e9, um = 0;
        for (let s = 0; s < N; s++) {
          const x0 = pts[s][0], y0 = pts[s][1], dx = pts[s + 1][0] - x0, dy = pts[s + 1][1] - y0, l2 = dx * dx + dy * dy || 1;
          const t = clamp(((x - x0) * dx + (y - y0) * dy) / l2, 0, 1), ex = x - x0 - dx * t, ey = y - y0 - dy * t, q = ex * ex + ey * ey;
          if (q < m) { m = q; um = s + t; }
        }
        return Math.sqrt(m) - r * (1 + 0.1 * Math.sin(um * 1.9 + k * 2.3));
      });
    }
    void T;
    nid._sdf = F;
    return { W: Wd, H: Hd, d: F };
  }
  // distance au tracé prévu (toutes chambres et galeries, creusées ou non), pour placer le décor
  function distancePlan(nid, x, y) {
    let d = 1e9;
    for (const n of nid.noeuds) { const dx = (x - n.x) / (n.rx + 4), dy = (y - n.y) / (n.ry + 4); d = Math.min(d, (Math.sqrt(dx * dx + dy * dy) - 1) * Math.min(n.rx, n.ry)); }
    for (const a of nid.aretes) {
      const na = nid.noeuds[a.a], nb = nid.noeuds[a.b];
      for (let s = 0; s < 10; s++) { const u = s / 10, uu = 1 - u; const px = uu * uu * na.x + 2 * uu * u * a.kx + u * u * nb.x, py = uu * uu * na.y + 2 * uu * u * a.ky + u * u * nb.y; d = Math.min(d, Math.hypot(x - px, y - py) - a.w); }
    }
    return d;
  }

  // ---------- Préparation (au chargement d'une scène) ----------
  function preparer(R, monde) {
    const gl = R.gl; if (!gl) return;
    if (!R.progCoupe) R.progCoupe = GLU.programme(gl, GLU.VS_PLEIN, FS_COUPE, 'coupe');
    const co = monde.colonies[monde.coupeCol];
    const C = R.coupe || (R.coupe = { sols: {}, texSdf: null, fond: null });
    C.co = co; C.nid = co && co.nid; C.version = -1; C.tSdf = 0; C.decor = [];
    if (!C.nid) return;
    const typeSol = (monde.sc.coupe && monde.sc.coupe.sol) || 'jardin';
    C.typeSol = typeSol;
    if (!C.sols[typeSol]) {
      const IM = O.images(), src = IM && IM.coupes && IM.coupes[typeSol];
      const s = { tex: GLU.texture(gl, src && O.srcValide(src) ? 1 : 0, 1, src && O.srcValide(src) ? { donnees: new Uint8Array([70, 50, 34, 255]) } : { source: terreBouchon(typeSol), mip: true, repete: false }), aspect: 1.5 };
      C.sols[typeSol] = s;
      if (src && O.srcValide(src)) O.chargerImage(src, (img) => { if (!img) return; const t = GLU.texture(gl, 0, 0, { source: img, mip: true, aniso: true }); gl.deleteTexture(s.tex); s.tex = t; s.aspect = img.height / img.width; s.photo = true; });
    }
    // fond au-dessus du sol : la photo du lieu
    C.fondOk = 0;
    const IM = O.images(), fsrc = IM && IM.decors && IM.decors[monde.sc.fond];
    if (C.fond) { gl.deleteTexture(C.fond); C.fond = null; }
    C.fond = GLU.texture(gl, 1, 1, { donnees: new Uint8Array([60, 50, 40, 255]) });
    if (fsrc && O.srcValide(fsrc)) O.chargerImage(fsrc, (img) => { if (!img || !R.coupe || R.coupe.nid !== C.nid) return; const t = GLU.texture(gl, 0, 0, { source: img, mip: true }); gl.deleteTexture(C.fond); C.fond = t; C.fondOk = 1; });
    // décor pris dans la terre : racines (en haut), cailloux, coquille, charbon (jamais sur le tracé prévu)
    const rng = O.mulberry32(monde.graine ^ 0x5bd1e995);
    const nid = C.nid, Lg = nid.largeur, Pr = nid.profondeur;
    const essais = [
      { o: [0, 1, 2, 3, 21], n: 9, t: [26, 60], zone: [0.02, 0.35], ang: 1 }, { o: [4, 5, 24, 10], n: 3, t: [30, 55], zone: [0.05, 0.45], ang: 1 },
      { o: [6, 7, 22, 23], n: 7, t: [8, 22], zone: [0.12, 1.0], ang: 0 }, { o: [8, 17, 12, 20, 13], n: 4, t: [9, 18], zone: [0.15, 0.95], ang: 0 }
    ];
    for (const g of essais) for (let k = 0; k < g.n * 6 && C.decor.filter(x => x.g === g).length < g.n; k++) {
      const x = Lg * (0.03 + rng() * 0.94), y = Pr * (g.zone[0] + rng() * (g.zone[1] - g.zone[0])), t = g.t[0] + rng() * (g.t[1] - g.t[0]);
      if (distancePlan(nid, x, y) < t * 0.3) continue;
      C.decor.push({ g, objet: g.o[(rng() * g.o.length) | 0], x, y, t, a: g.ang ? (Math.PI / 2 + (rng() - 0.5) * 1.6) * (rng() < 0.3 ? 0.4 : 1) : rng() * TAU });
    }
  }

  // ---------- Dessin ----------
  function dessiner(R, monde, camC, vp, alpha, o) {
    const gl = R.gl, C = R.coupe; if (!gl || !C || !C.nid) return;
    const nid = C.nid, co = C.co, P = monde.P;
    // champ de distance : reconstruit quand le nid change (au plus deux fois par seconde)
    if ((nid.sale && monde.t - C.tSdf > 0.5) || !C.texSdf) {
      nid.sale = false; C.tSdf = monde.t;
      const s = construireSdf(nid);
      // champ flottant (R16F, filtrable en WebGL 2) : ni paliers ni dents de scie au bord des chambres en gros plan
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (C.texSdf && C.sdfW === s.W && C.sdfH === s.H) { gl.bindTexture(gl.TEXTURE_2D, C.texSdf); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.W, s.H, gl.RED, gl.FLOAT, s.d); }
      else {
        if (C.texSdf) gl.deleteTexture(C.texSdf);
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, s.W, s.H, 0, gl.RED, gl.FLOAT, s.d);
        C.texSdf = t; C.sdfW = s.W; C.sdfH = s.H;
      }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    }
    const z = camC.z * o.dpr * o.rs;
    gl.viewport(vp.x, vp.y, vp.w, vp.h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(vp.x, vp.y, vp.w, vp.h);
    // la terre
    const pr = R.progCoupe, u = pr.u, L = R.lumiere;
    gl.useProgram(pr.p);
    gl.uniform4f(u.uVp, vp.x, vp.y, vp.w, vp.h); gl.uniform3f(u.uCam, camC.x, camC.y, z); gl.uniform2f(u.uNid, nid.largeur, nid.profondeur); gl.uniform1f(u.uSdfK, SDF_K);
    const sol = C.sols[C.typeSol];
    gl.uniform1f(u.uAspectSol, sol.aspect || 1.5); gl.uniform1f(u.uFondOk, C.fondOk); gl.uniform1f(u.uLigne, sol.photo ? (LIGNE[C.typeSol] || 0.13) : 0); gl.uniform1f(u.uPhoto, sol.photo ? 1 : 0);
    const nuit = o.nuit;
    gl.uniform3f(u.uLum, lerp(0.95, 0.42, nuit), lerp(0.86, 0.5, nuit), lerp(0.72, 0.72, nuit));
    gl.uniform3f(u.uAmb, lerp(0.32, 0.08, nuit), lerp(0.3, 0.09, nuit), lerp(0.3, 0.14, nuit));
    gl.uniform1f(u.uNeon, o.neon ? 1 : 0); gl.uniform1f(u.uNuit, nuit); gl.uniform1f(u.uTemps, monde.t); gl.uniform1f(u.uPluie, monde.pluie);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sol.tex); gl.uniform1i(u.uSol, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, C.texSdf); gl.uniform1i(u.uSdf, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, C.fond); gl.uniform1i(u.uFond, 2);
    gl.disable(gl.BLEND); gl.bindVertexArray(R.vaoVide); GLU.pleinEcran(gl); gl.enable(gl.BLEND);

    // instances de la coupe (lots préfixés « k »)
    for (const [kk, l] of R.lots) if (kk[0] === 'k') l.vider();
    const lot = R.lot;
    const neon = o.neon;
    // décor dans la terre
    const pc = R.planche('coupe');
    const avecPhoto = C.sols[C.typeSol] && C.sols[C.typeSol].photo;
    for (const d of C.decor) { if (avecPhoto && d.g.ang) continue; R.poserObjet(lot('kd:coupe'), null, pc, d.objet, d.x, d.y, d.a, d.t, 0, avecPhoto ? 0.7 : 0.82, 1, 0); }
    // couvain sur les planchers
    const pv = R.planche('couvain');
    for (const n of nid.noeuds) {
      if (n.etat < 0.6) continue;
      const fy = FOU.nid.plancher(n);
      if (n.type === 'couvain') {
        // le couvain est posé sur le plancher, en tas : œufs en grappes, larves couchées, cocons alignés
        const types = [[0, 1, 2, 3], [4, 5, 6, 7, 16, 17], [8, 9, 10, 11, 14, 15]];
        const demi = n.rx * Math.sqrt(Math.max(0.36, n.etat)) * 0.55;
        let k = 0;
        for (let q = 2; q >= 0; q--) {
          const nb = Math.min(9, Math.round(Math.max(0, n.couvain[q]) * 0.55));
          for (let m = 0; m < nb; m++, k++) {
            const h = O.hash2(n.idx, k, 7), x = n.x + (h - 0.5) * 2 * demi * (0.6 + 0.4 * (q / 2));
            const t = q === 0 ? 3.0 : q === 1 ? 2.4 + O.hash2(k, n.idx, 3) * 1.0 : 3.3;
            const ob = types[q][k % types[q].length];
            const asp = (pv.rects[ob] && pv.rects[ob][4]) || 0.6, larg = asp > 1 ? t / asp : t, haut = larg * asp;
            const etage = (k % 4 === 3) ? haut * 0.6 : 0;   // quelques-uns posés sur les autres
            R.poserObjet(lot('kc:couvain'), null, pv, ob, x, fy - haut * 0.48 - etage, (O.hash2(k, 1, n.idx) - 0.5) * 0.25, t, 0, 0.95, 1, 0);
          }
        }
      } else if (n.type === 'jardin' && n.jardin > 0.02) {
        // le jardin de champignon : des masses posées sur le plancher, qui montent avec les feuilles livrées
        const pj = R.planche('jardin');
        const demi = n.rx * Math.sqrt(Math.max(0.36, n.etat)) * 0.62, ryE = n.ry * Math.sqrt(Math.max(0.36, n.etat));
        const nb = Math.min(7, Math.round(n.jardin * 5) + 1);
        for (let m = 0; m < nb; m++) {
          const h = (m + 0.5) / nb, x = n.x + (h - 0.5) * 2 * demi;
          const ob = [12, 13, 14, 15, 16, 14][m % 6];
          const asp = (pj.rects[ob] && pj.rects[ob][4]) || 0.6;
          const t = Math.min(demi * 0.9, ryE * (0.8 + n.jardin * 0.5) / Math.max(0.4, asp)) * (0.8 + O.hash2(m, n.idx, 2) * 0.3);
          const larg = asp > 1 ? t / asp : t, haut = larg * asp;
          R.poserObjet(lot('kj:jardin'), null, pj, ob, x, fy - haut * 0.46, (O.hash2(n.idx, m, 5) - 0.5) * 0.12, t, 0, 1, 1, 0);
        }
      } else if (n.type === 'dechets') {
        const pj = R.planche('jardin');
        const asp = (pj.rects[17] && pj.rects[17][4]) || 0.6, t = n.rx * 0.9; R.poserObjet(lot('kj:jardin'), null, pj, 17, n.x, fy - t * asp * 0.45, 0, t, 0, 0.9, 1, 0);
      } else if (n.type === 'reserve' && co.reserve > 30) {
        const pg = R.planche('graines'); const nb = Math.min(7, Math.round(co.reserve / 50));
        for (let m = 0; m < nb; m++) R.poserObjet(lot('kj:graines'), null, pg, [3, 4, 0, 2, 6][m % 5], n.x + (O.hash2(m, n.idx, 4) - 0.5) * n.rx, fy - 0.9, O.hash2(n.idx, m, 1) * 6, 2.8, 0, 1, 1, 0);
      }
    }
    // fourmis de profil
    if (!o.masquer) {
      const T = { x: 0, y: 0 };
      for (let i = 0; i < P.n; i++) {
        if (P.lieu[i] !== K.L_NID || P.col[i] !== co.index) continue;
        const x = lerp(P.px[i], P.cx[i], alpha), y = lerp(P.py[i], P.cy[i], alpha);
        const a = P.a[i];
        const flip = P.h[i] < 0;
        const Lm = co.E.L_mm * P.taille[i], uu = Lm / 20;
        // le point de référence du dessin est 7 unités au-dessus des pieds
        const ang = flip ? -a : a;
        T.x = x + 7.05 * uu * Math.sin(ang); T.y = y - 7.05 * uu * Math.cos(ang);
        R.poserFourmi(lot('kf:atlas'), null, i, T.x, T.y, ang, true, flip, 1, neon, false);
        if (P.charge[i]) R.poserCharge('kq', null, i, T.x, T.y + 2 * uu, ang, true, flip);
      }
    }
    for (const [kk, l] of R.lots) if (kk[0] === 'k' && l.n) l.envoyer();
    // dessin : décor, jardin, couvain, fourmis, charges
    R.uniformesSprite(camC.x, camC.y, z, vp.w, vp.h);
    const pu = R.progSprite.u;
    gl.uniform3f(pu.uL, -0.35, -0.72, 0.6);
    gl.uniform3f(pu.uSoleil, lerp(0.95, 0.4, nuit), lerp(0.88, 0.45, nuit), lerp(0.78, 0.62, nuit));
    gl.uniform3f(pu.uAmb, lerp(0.34, 0.1, nuit), lerp(0.32, 0.11, nuit), lerp(0.32, 0.16, nuit));
    for (const p of ['kd', 'kj', 'kc', 'kf', 'kq']) R.tirerPrefixe(p);
    gl.disable(gl.SCISSOR_TEST);
  }
  FOU.coupe = { preparer, dessiner, construireSdf };
})(window.FOU = window.FOU || {});
