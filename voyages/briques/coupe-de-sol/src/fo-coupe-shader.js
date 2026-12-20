/* Généré à partir de src/fo-coupe.js (nuanceur FS_COUPE de la Fourmilière, texte inchangé ; champ de distance flottant R16F lu en bilinéaire) : node extraire-shader.mjs (voir NOTES.md). */
(function (FOU) { 'use strict';
  FOU.coupeShader = (GLU) => `#version 300 es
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
  float d0 = dansNid ? sdf(w) : 8.0;
  // paroi grumeleuse à l'échelle des grains, sans pointes : ondulation douce, grain de la photo (les grains clairs
  // débordent dans le vide), grain fin qui ne s'ajoute qu'en gros plan ; le bord reste lissé au pixel (couverture)
  float pres = 1.0 - smoothstep(0.0, 3.5, abs(d0));
  float zoomFin = smoothstep(2.0, 0.35, pxmm);
  float rugo = (vbruit(w * 0.45) - 0.5) * 0.8 + (lum(photo(st, 2.4)) - 0.42) * mix(0.7, 0.45, zoomFin) * uPhoto + (vbruit(w * 1.7) - 0.5) * 0.35 * (0.4 + 0.6 * zoomFin);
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
})(window.FOU = window.FOU || {});
