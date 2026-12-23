/* Voyages — la goutte (global GOUTTE) : des gouttes d'eau qui réfractent la scène. Brique générique.
   Généralisée de la rosée d'Arachnofolies (`ar-rosee.js`), dont elle garde le rendu à l'identique pour une goutte sphérique :
   - goutte résolue : lentille boule qui renverse et comprime une large part de la scène (≈ 100°), bas de la goutte plus clair
     (le ciel renversé), tache du soleil renversée, bord sombre de Fresnel (réflexion totale interne), reflet du ciel tout au
     bord, fin anneau intérieur en contre-jour, point spéculaire net qui scintille quand la goutte se balance, petite caustique ;
   - goutte plus petite qu'un pixel : un point de lumière de couverture proportionnelle à sa surface, quelques-unes orientées
     renvoient l'éclat du soleil ;
   - goutte hors du plan de netteté : disque de bokeh légèrement hexagonal, énergie conservée.
   Ajouts : position et rayon donnés en pixels (l'hôte projette lui-même : toile, vitre, feuille, écran de la boutique),
   aplatissement (0 : perle sphérique de rosée ; 1 : goutte posée sur une vitre, champ de vue plus étroit, ombre portée claire),
   teinte, scène à réfracter donnée par l'hôte (canevas, image ou texture), vitre de pluie (gouttes qui grossissent, glissent,
   fusionnent et laissent une traînée de gouttelettes).
   Dépend de : gl/gl.js (VGL). Écrit pour Voyages (GPL-3.0).

   const G = GOUTTE.creer(C, { max: 30000 })
   G.fond(canevas | image | texture VGL, { reduire: 256 })   // la scène vue à travers les gouttes (relue en petite texture)
   G.vider()  G.ajouter(x, y, r, { eclat, graine, balancement, flou, aplati, teinte })   (pixels de la cible)
   G.dessiner(cible | null, { soleil: [u, v], nuit, temps, dpr })
   const V = GOUTTE.vitre({ largeur, hauteur, densite })  V.pas(dt, inclinaison) ; V.pour(f) ; V.toucher(x, y)
   Détails : NOTES.md */
(function () {
  'use strict';

  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos;       // x, y (px de la cible, y vers le bas), rayon (px), flou (px)
layout(location=1) in vec4 aInfo;      // éclat, graine, balancement, aplatissement
layout(location=2) in vec4 aTeinte;    // teinte de l'eau (rgb), pendante (0 percée par un fil, 1 suspendue)
uniform vec2 uRes;
out vec2 vQ; out vec2 vCenterUv; out float vRp, vCoc, vEclat, vSeed, vWob, vApl; out vec3 vTeinte;
void main(){
  int k = gl_VertexID;
  vec2 quad = vec2(k == 1 || k == 3 ? 1. : -1., k >= 2 ? 1. : -1.);
  vec2 s = aPos.xy;
  s.y += aPos.z * .28 * aTeinte.w;                     // la goutte suspendue pend sous son fil
  float rp = aPos.z, coc = aPos.w;
  float hs = max(rp, .75) + coc + 1.;
  vec2 pos = s + quad * vec2(hs, hs * 1.06);
  vec2 clip = (pos / uRes) * 2. - 1.; clip.y = -clip.y;
  gl_Position = vec4(clip, 0., 1.);
  vQ = quad * hs; vCenterUv = s / uRes;
  vRp = rp; vCoc = coc; vEclat = aInfo.x; vSeed = aInfo.y; vWob = aInfo.z; vApl = aInfo.w; vTeinte = aTeinte.rgb;
}`;

  const FS = `#version 300 es
precision highp float;
in vec2 vQ; in vec2 vCenterUv; in float vRp, vCoc, vEclat, vSeed, vWob, vApl; in vec3 vTeinte;
out vec4 fragColor;
uniform sampler2D uFond;
uniform vec2 uSunUv, uRes;
uniform float uTime, uNight, uDpr, uFondY;   // uFondY : 1 si la texture de fond a son origine en haut (canevas), 0 sinon
vec3 fond(vec2 uv){ uv = clamp(uv, 0., 1.); return texture(uFond, vec2(uv.x, mix(1. - uv.y, uv.y, uFondY))).rgb; }
void main(){
  float asp = uRes.x / uRes.y;
  vec2 toSun = (uSunUv - vCenterUv) * vec2(asp, 1.);
  float dSun = length(toSun);
  vec2 sunDir = dSun > 1e-4 ? toSun / dSun : vec2(.7, -.7);
  float near = exp(-dSun * dSun * 3.2);      // contre-jour : la goutte est entre l'œil et le soleil
  float flick = .55 + .45 * sin(uTime * (2. + vWob * 30.) + vSeed * 6.283);
  flick = pow(flick, 3.) * (.6 + vWob * 2.5) + .25;
  float r = max(vRp, .5 * uDpr);
  vec3 tint = vTeinte;
  vec4 outc;
  if (vCoc > r * 1.2 && vCoc > 1.6 * uDpr){
    // bokeh : disque doux légèrement hexagonal, énergie conservée
    float R = r + vCoc;
    vec2 q = vQ / R;
    float a6 = atan(q.y, q.x);
    float hexR = 1. - .025 * cos(6. * a6 + .5);
    float dd = length(q) / hexR;
    float disc = 1. - smoothstep(.86, 1., dd);
    float ring = exp(-pow(abs((dd - .9) / .08), 2.)) * .35;
    float energy = clamp((r * r) / (R * R), 0., 1.);
    vec3 refr = fond(vCenterUv);
    float lum = (.45 + 2.2 * near + vEclat * .8) * (r / max(r, 1.));
    vec3 col = mix(refr * 1.3, vec3(1., .93, .78), .55) * lum * (1. - .75 * uNight) * tint;
    float a = (disc + ring) * clamp(energy * 4., .03, .45);
    outc = vec4(col * a, a * .3);
  } else if (r < 1.1 * uDpr){
    // perle sous le pixel : un point de lumière, couverture ∝ surface ; quelques-unes, bien orientées, renvoient le soleil
    float d = length(vQ);
    float rr = max(r, .55 * uDpr);
    float cov = clamp(3.14159 * r * r / (uDpr * uDpr), 0., 1.) * (1. - smoothstep(rr - .35 * uDpr, rr + .65 * uDpr, d));
    vec3 refr = fond(vCenterUv - toSun * .08 / vec2(asp, 1.));
    float orient = smoothstep(.82, .98, fract(vSeed * 7.31 + uTime * .03 * (.5 + vWob)));
    float spark = .10 + (.5 + 2.4 * near) * orient * flick + .6 * near;
    vec3 col = refr * .35 + mix(vec3(1., .95, .84), vec3(.55, .68, .95) * .22, uNight) * spark * (.7 + .3 * vEclat);
    outc = vec4(col * cov, cov * .3);
  } else {
    // goutte résolue : lentille qui renverse la scène ; aplatie (vitre), son champ se resserre et son bord s'élargit
    vec2 q = vQ / vec2(r, r * mix(1.06, 1., vApl));
    float d2 = dot(q, q);
    if (d2 > 1. + 2. / r) discard;
    float edge = 1. - smoothstep(1. - 1.4 / r, 1. + .6 / r, sqrt(d2));
    float zq = sqrt(max(0., 1. - d2));
    float champ = mix(.55, .22, vApl);
    vec2 spread = vec2(champ / asp, champ) * (.7 + .3 * zq);
    vec2 uv = vCenterUv - q * spread;
    vec3 refr = fond(uv) * mix(1.5, 1.25, vApl);
    refr += vec3(.34, .36, .30) * smoothstep(-.3, .9, q.y) * (.4 + near) * (1. - uNight * .8) * (1. - .6 * vApl);
    vec2 sunImg = -sunDir * .45;
    float sunSpot = exp(-dot(q - sunImg, q - sunImg) / .05) * (.4 + 2.2 * near);
    refr += vec3(1., .9, .66) * sunSpot;
    // bord de Fresnel : réflexion totale interne, anneau sombre (plus large sur une goutte aplatie)
    float rim = smoothstep(mix(.55, .62, vApl), 1., sqrt(d2));
    vec3 col = mix(refr, refr * .18 + vec3(.05, .07, .06), rim * mix(.82, .72, vApl));
    col += vec3(.9, .95, 1.) * pow(abs(rim), 6.) * .18;
    float ringR = (sqrt(d2) - .84) / .07;
    col += vec3(1., .95, .84) * exp(-ringR * ringR) * (.22 + 1.3 * near) * (1. - uNight * .8);
    vec2 hs = sunDir * .42;
    float spec = exp(-dot(q - hs, q - hs) / .012) * (1.2 + 3. * near) * flick;
    float caus = exp(-dot(q + hs * .7, q + hs * .7) / .05) * (.25 + 1.2 * near);
    col += vec3(1., .98, .92) * spec + vec3(1., .85, .55) * caus * .5;
    col = mix(col, col * vec3(.32, .42, .62), uNight);
    col *= mix(vec3(1.), tint, .6 + .4 * zq);
    outc = vec4(col * edge, edge * .92);
  }
  if (outc.a < .002) discard;
  fragColor = outc;
}`;

  const STRIDE = 12;
  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    const max = opts.max || 30000;
    let P = null, vao = null, buf = null, tex = null, canv = null, ctx2 = null, texTaille = [1, 1], fondY = 1, n = 0;
    const data = new Float32Array(max * STRIDE);
    function init() {
      P = C.programme(VS, FS, 'goutte');
      vao = gl.createVertexArray(); buf = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      tex = C.texture(1, 1, { donnees: new Uint8Array([20, 40, 30, 255]) });
    }
    init();
    // la scène à réfracter : un canevas ou une image (relue en petite texture), ou une texture VGL déjà sur le GPU
    function fond(src, o) {
      o = o || {};
      if (!src) return;
      if (src.t && src.w) { fondExterne = src; fondY = o.origineHaut ? 1 : 0; return; }
      fondExterne = null; fondY = 1;
      const red = o.reduire || 256;
      const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
      if (!w || !h) return;
      const k = Math.min(1, red / Math.max(w, h));
      const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
      if (!canv) { canv = document.createElement('canvas'); ctx2 = canv.getContext('2d'); }
      if (canv.width !== W || canv.height !== H) { canv.width = W; canv.height = H; }
      try { ctx2.drawImage(src, 0, 0, W, H); } catch (e) { return; }
      if (texTaille[0] !== W || texTaille[1] !== H) { C.liberer(tex); tex = C.texture(W, H, { source: canv }); texTaille = [W, H]; }
      else { try { C.envoyer(tex, canv); } catch (e) { /* image d'une autre origine : on garde l'ancienne */ } }
    }
    let fondExterne = null;
    function vider() { n = 0; }
    function ajouter(x, y, r, o) {
      if (n >= max || !(r > 0)) return;
      o = o || {};
      const t = o.teinte;
      data.set([x, y, r, o.flou || 0, o.eclat != null ? o.eclat : 1, o.graine != null ? o.graine : ((x * 12.9898 + y * 78.233) % 1 + 1) % 1, o.balancement || 0, o.aplati || 0,
        t ? t[0] : 1, t ? t[1] : 1, t ? t[2] : 1, o.pendant || 0], n * STRIDE);
      n++;
    }
    // r : { soleil: [u, v] (0..1, y vers le bas), nuit 0..1, temps (s), dpr }
    function dessiner(cible, r) {
      r = r || {};
      if (!n || !P || C.perdu) return;
      C.versCible(cible);
      const w = cible ? cible.w : gl.drawingBufferWidth, h = cible ? cible.h : gl.drawingBufferHeight;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * STRIDE);
      C.utiliser(P, {
        uRes: [w, h], uFond: fondExterne || tex, uFondY: fondExterne ? fondY : 1, uSunUv: r.soleil || [0.8, 0.15],
        uTime: r.temps != null ? r.temps : performance.now() / 1000, uNight: r.nuit || 0, uDpr: r.dpr || 1,
      });
      gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }
    return {
      fond, vider, ajouter, dessiner, get compte() { return n; }, max,
      restaurer() { init(); texTaille = [1, 1]; },
      liberer() { C.liberer(P); C.liberer(tex); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); },
    };
  }

  /* ── vitre de pluie : des gouttes qui naissent, grossissent, glissent quand leur poids l'emporte, fusionnent,
        et laissent derrière elles une traînée de gouttelettes. Positions et rayons en pixels CSS. ── */
  function vitre(o) {
    o = o || {};
    let W = o.largeur || 400, H = o.hauteur || 800;
    const gouttes = [];
    const rmin = o.rmin || 1.2, rmax = o.rmax || 9;
    let densite = o.densite != null ? o.densite : 1, graineN = 1;
    const alea = () => { graineN = (graineN * 16807) % 2147483647; return graineN / 2147483647; };
    function nouvelle(x, y, r) {
      const g = { x, y, r, vx: 0, vy: 0, graine: alea(), coll: 0.2 + alea() * 0.8, traine: 0, vie: 0 };
      gouttes.push(g); return g;
    }
    // la vitre commence déjà embuée de gouttelettes
    function remplir() {
      gouttes.length = 0;
      const n = Math.round(W * H / 900 * densite);
      for (let i = 0; i < n; i++) { const r = rmin * (0.6 + Math.pow(alea(), 3) * 3.2); nouvelle(alea() * W, alea() * H, r); }
    }
    remplir();
    // inclinaison : vecteur de gravité dans le plan de la vitre (défaut : vers le bas)
    function pas(dt, grav) {
      dt = Math.min(dt, 0.05);
      const gx = grav ? grav[0] : 0, gy = grav ? grav[1] : 1;
      // pluie qui arrive
      const arrivees = densite * dt * W * H / 9000;
      for (let i = 0; i < arrivees || alea() < arrivees - i; i++) {
        if (i > 20) break;
        const r = rmin + Math.pow(alea(), 2.2) * (rmax * 0.55);
        nouvelle(alea() * W, alea() * H, r);
      }
      // glissement : au-dessus d'une masse critique la goutte se décroche ; la vitre l'accroche (l'hystérésis de l'angle de contact)
      for (const g of gouttes) {
        g.vie += dt;
        const lourd = g.r > rmax * 0.42 * (0.7 + 0.6 * g.coll);
        if (lourd) {
          const v = 18 * (g.r - rmax * 0.3) * (0.6 + 0.4 * Math.sin(g.vie * 7 + g.graine * 20));
          g.vx += (gx * v - g.vx) * Math.min(1, dt * 6) + (alea() - 0.5) * 40 * dt;
          g.vy += (gy * v - g.vy) * Math.min(1, dt * 6);
          // la traînée : de petites gouttelettes laissées derrière, la goutte maigrit un peu
          g.traine += Math.hypot(g.vx, g.vy) * dt;
          if (g.traine > g.r * 1.6) {
            g.traine = 0;
            const rr = g.r * (0.18 + alea() * 0.16);
            nouvelle(g.x - g.vx * 0.02 + (alea() - 0.5) * g.r * 0.6, g.y - g.vy * 0.02, rr);
            g.r = Math.sqrt(Math.max(rmin * rmin, g.r * g.r - rr * rr * 0.6));
          }
        } else { g.vx *= Math.exp(-dt * 8); g.vy *= Math.exp(-dt * 8); }
        g.x += g.vx * dt; g.y += g.vy * dt;
      }
      // fusions (grille de voisinage) : les volumes s'ajoutent (r³), la plus grosse garde sa place
      const cell = rmax * 2.2, cols = Math.ceil(W / cell) + 1, grille = new Map();
      for (let i = 0; i < gouttes.length; i++) {
        const g = gouttes[i]; if (g.mort) continue;
        const cx = Math.floor(g.x / cell), cy = Math.floor(g.y / cell);
        for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
          const l = grille.get(yy * cols + xx); if (!l) continue;
          for (const j of l) {
            const h = gouttes[j]; if (h.mort) continue;
            const d = Math.hypot(g.x - h.x, g.y - h.y);
            if (d < (g.r + h.r) * 0.82) {
              const [A, B] = g.r >= h.r ? [g, h] : [h, g];
              const va = A.r ** 3, vb = B.r ** 3;
              A.r = Math.cbrt(va + vb); A.vx = (A.vx * va + B.vx * vb) / (va + vb); A.vy = (A.vy * va + B.vy * vb) / (va + vb);
              A.x += (B.x - A.x) * vb / (va + vb) * 0.4; A.y += (B.y - A.y) * vb / (va + vb) * 0.4;
              B.mort = true;
            }
          }
        }
        if (!g.mort) { const k = cy * cols + cx; let l = grille.get(k); if (!l) grille.set(k, l = []); l.push(i); }
      }
      // ménage : les mortes, celles sorties de la vitre, une population bornée
      for (let i = gouttes.length - 1; i >= 0; i--) {
        const g = gouttes[i];
        if (g.mort || g.y > H + 20 || g.y < -40 || g.x < -40 || g.x > W + 40) gouttes.splice(i, 1);
      }
      const plafond = (o.plafond || 2600) * Math.max(0.3, densite);
      while (gouttes.length > plafond) gouttes.splice(Math.floor(alea() * gouttes.length * 0.5), 1);
    }
    return {
      pas, remplir,
      pour(f) { for (const g of gouttes) f(g); },
      toucher(x, y, r) { nouvelle(x, y, r || rmax * 0.9); },
      essuyer(x, y, rayon) { for (const g of gouttes) if (Math.hypot(g.x - x, g.y - y) < rayon) g.mort = true; },
      taille(w, h) { W = w; H = h; },
      densite(d) { densite = Math.max(0, d); },
      get nombre() { return gouttes.length; },
    };
  }

  window.GOUTTE = { creer, vitre };
})();
