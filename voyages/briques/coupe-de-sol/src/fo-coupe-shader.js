/* Généré à partir de src/fo-coupe.js (nuanceur FS_COUPE de la Fourmilière, texte inchangé) : node -e voir NOTES.md. */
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
void main(){
  vec2 px = gl_FragCoord.xy - uVp.xy; px.y = uVp.w - px.y;
  vec2 w = uCam.xy + (px - uVp.zw * 0.5) / uCam.z;
  float L = uNid.x, H = L * uAspectSol;
  // coordonnées dans la photo : y = 0 (surface du sol) tombe sur la ligne de terre de la photo
  vec2 st = vec2(w.x / L, uLigne + w.y / H);
  float pxmm = 1.0 / uCam.z;
  vec3 terre = photo(st, 0.0);
  float lumF = 0.62 + 0.38 * (1.0 - uNuit);
  vec3 lumT = (uAmb + uLum) * lumF;
  // cavités (champ de distance du nid, en mm ; négatif dans le vide)
  vec2 su = vec2(w.x / L, w.y / uNid.y);
  bool dansNid = su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0;
  float d = dansNid ? (texture(uSdf, su).r - 0.5) * 16.0 : 8.0;
  // paroi grumeleuse à l'échelle des grains : le bord suit le grain de la photo (les grains clairs débordent dans le vide)
  float pres = 1.0 - smoothstep(0.0, 3.5, abs(d));
  d += ((vbruit(w * 0.5) - 0.5) * 0.6 + (lum(photo(st, 2.6)) - 0.42) * 0.9 * uPhoto + (vbruit(w * 3.2) - 0.5) * 0.65 + (vbruit(w * 7.0) - 0.5) * 0.2) * mix(0.5, 1.0, pres);
  vec2 e = vec2(1.0 / L, 1.0 / uNid.y) * 1.5;   // la pente vient du canal grossier (±40 mm) : pas de paliers au cœur des grandes chambres
  vec2 g = vec2(texture(uSdf, su + vec2(e.x, 0.0)).g - texture(uSdf, su - vec2(e.x, 0.0)).g, texture(uSdf, su + vec2(0.0, e.y)).g - texture(uSdf, su - vec2(0.0, e.y)).g);
  vec2 n = normalize(g + 1e-5);       // vers l'extérieur de la cavité ; n.y < 0 au bord supérieur
  float haut = clamp(-n.y, 0.0, 1.0), bas = clamp(n.y, 0.0, 1.0);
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
    // la paroi : liseré de terre tassée ; le bord supérieur, à l'air, attrape la lumière
    float lip = smoothstep(1.6, 0.15, d) * step(0.0, d);
    vec3 tasse = terre * lumT * vec3(1.08, 1.0, 0.9);
    c = mix(c, tasse * (1.05 + 0.85 * haut - 0.25 * bas), lip * 0.9);
    c *= 1.0 - smoothstep(4.0, 1.2, d) * step(1.2, d) * 0.22 * bas;   // la cavité creuse un peu d'ombre sous elle
    if (d < 0.0) {
      // l'intérieur : le fond de la galerie, plus loin, décalé (profondeur) et assombri
      // l'intérieur : la même terre que la photo, plus loin dans l'épaisseur : assombrie et désaturée avec la profondeur
      float prof = smoothstep(0.0, -7.0, d);
      vec3 meme = photo(st + vec2(0.0, 1.8 / H), 1.2);
      float lm = lum(meme);
      vec3 v = mix(meme, vec3(lm) * vec3(1.0, 0.9, 0.78), 0.45 + 0.35 * prof) * (0.34 - 0.13 * prof) * lumT;
      v *= 0.74 + 0.46 * bas - 0.28 * haut;   // occlusion vers la voûte, plancher plus clair, sur toute la hauteur
      // paroi interne haute : dans l'ombre du surplomb
      float voute = haut * smoothstep(-4.0, -0.2, d);
      v *= 1.0 - voute * 0.82;
      // paroi interne basse et plancher : la lumière d'en haut y tombe ; grains et déblais
      float pl = bas * smoothstep(-3.6, -0.3, d);
      float grains = vbruit(w * 2.6) * 0.6 + vbruit(w * 6.3) * 0.4;
      vec3 sol = photo(st, 3.0) * lumT * (0.5 + 0.75 * grains) * vec3(1.08, 0.97, 0.86);
      v = mix(v, sol * 1.2, pl * 0.95);
      v *= 1.0 - smoothstep(0.6, 0.85, grains) * pl * 0.35;   // petits creux sombres entre les grains
      float miettes = bas * smoothstep(-1.8, -0.4, d) * smoothstep(0.55, 0.75, vbruit(w * 4.5));   // déblais granuleux au pied des parois
      v = mix(v, terre * lumT * 1.25, miettes * 0.6);
      // l'arête intérieure, juste sous le bord : une ligne d'ombre nette (épaisseur de la paroi)
      v *= 1.0 - smoothstep(-1.0, 0.0, d) * (0.35 + 0.45 * haut);
      c = v;
    }
  }
  if (uNeon > 0.5) {
    float l = lum(terre);
    vec3 b = vec3(0.012, 0.014, 0.028) + vec3(0.03, 0.06, 0.12) * smoothstep(0.3, 0.7, l) * 0.45;
    if (w.y < 0.0) b = vec3(0.005, 0.007, 0.018) + vec3(0.1, 0.5, 0.35) * smoothstep(0.3, 0.6, terre.g - terre.r) * 0.4;
    float bord = smoothstep(1.4, 0.0, abs(d));
    b += vec3(0.15, 0.75, 1.0) * bord * 0.9;
    if (d < 0.0) b = vec3(0.004, 0.006, 0.015) + vec3(0.05, 0.2, 0.4) * smoothstep(-4.0, 0.0, d) * 0.15;
    c = b;
  }
  float bordX = smoothstep(-40.0, 10.0, min(w.x, L - w.x));
  c *= mix(0.55, 1.0, bordX);
  o = vec4(c, 1.0);
}`;
})(window.FOU = window.FOU || {});
