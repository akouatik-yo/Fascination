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
out vec4 o;
${GLU.GLSL_BRUIT}
void main(){
  vec2 px = gl_FragCoord.xy - uVp.xy; px.y = uVp.w - px.y;
  vec2 w = uCam.xy + (px - uVp.zw * 0.5) / uCam.z;
  float L = uNid.x;
  // terre : la photo de coupe couvre la largeur du nid ; au-delà, elle est répétée en miroir
  vec2 st = vec2(w.x / L, w.y / (L * uAspectSol) * 0.94 + 0.06);   // le haut de la photo (herbe) reste au-dessus du sol
  st.x = abs(mod(st.x + 1.0, 2.0) - 1.0);
  st.y = abs(mod(st.y + 1.0, 2.0) - 1.0);
  vec3 terre = texture(uSol, st).rgb;
  float prof = clamp(w.y / uNid.y, 0.0, 1.5);
  terre *= 1.0 - prof * 0.22;
  // cavités
  vec2 su = vec2(w.x / L, w.y / uNid.y);
  float d = (texture(uSdf, su).r - 0.5) * 16.0;   // mm, négatif dans le vide
  vec2 e = vec2(1.0 / L, 1.0 / uNid.y) * 1.2;
  float dx = (texture(uSdf, su + vec2(e.x, 0.0)).r - texture(uSdf, su - vec2(e.x, 0.0)).r);
  float dy = (texture(uSdf, su + vec2(0.0, e.y)).r - texture(uSdf, su - vec2(0.0, e.y)).r);
  vec2 n = normalize(vec2(dx, dy) + 1e-5);       // vers l'extérieur de la cavité (dans la terre)
  bool dansNid = su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0;
  if (!dansNid) d = 8.0;
  vec3 c;
  float lumF = 0.62 + 0.38 * (1.0 - uNuit);
  if (w.y < 0.0) {
    // au-dessus du sol : décor flou (photo du lieu) ou ciel, herbe à contre-jour
    vec3 ciel = mix(vec3(0.95, 0.78, 0.52), vec3(0.42, 0.52, 0.62), clamp(-w.y / 120.0, 0.0, 1.0));
    ciel = mix(ciel, vec3(0.05, 0.07, 0.12), uNuit * 0.85);
    if (uFondOk > 0.5) { vec2 fu = vec2(fract(w.x / (L * 1.4) + 0.2), clamp(1.0 + w.y / (L * 0.5), 0.02, 0.98)); ciel = mix(ciel, texture(uFond, fu, 2.5).rgb * (1.0 - uNuit * 0.8), 0.85); }
    // herbe en deux plans : au fond, claire et floue ; devant, sombre et nette, brins penchés de tailles variées
    float herbeF = 0.0, herbeA = 0.0;
    for (int k = 0; k < 6; k++) {
      float f = float(k);
      float lar = 1.6 + f * 0.9, cel = floor(w.x / lar), u = fract(w.x / lar);
      float hh = (4.0 + 16.0 * h21(vec2(cel, f * 3.1))) * (k < 3 ? 1.0 : 0.6);
      float pen = (h21(vec2(cel, f + 9.0)) - 0.5) * 0.9;
      float y = -w.y; float t = clamp(y / hh, 0.0, 1.0);
      float centre = 0.5 + pen * t * t * 2.0;
      float larg = 0.22 * (1.0 - t) + 0.02;
      float brin = step(abs(u - centre), larg) * step(y, hh);
      if (k < 3) herbeA = max(herbeA, brin); else herbeF = max(herbeF, brin);
    }
    vec3 cFond = mix(ciel, vec3(0.42, 0.48, 0.22) * lumF, 0.45);
    vec3 cAvant = vec3(0.1, 0.13, 0.05) * lumF + vec3(0.35, 0.3, 0.1) * (1.0 - uNuit) * 0.18;
    c = mix(ciel, cFond, herbeF);
    c = mix(c, cAvant, herbeA);
    float herbe = max(herbeA, herbeF);
    if (uNeon > 0.5) c = mix(vec3(0.01, 0.012, 0.03), vec3(0.1, 0.6, 0.4) * 0.6, herbe * 0.5);
  } else {
    // strates : liseré d'humus sous la surface
    float hum = 1.0 - smoothstep(0.0, 6.0, w.y);
    terre = mix(terre, terre * 0.55 + vec3(0.03, 0.02, 0.01), hum * 0.6);
    vec3 lumT = uAmb + uLum * (0.75 + 0.25 * (1.0 - prof));
    c = terre * lumT * lumF;
    // paroi tassée : un liseré net, clair en bas de la cavité (le plancher éclairé d'en haut), plus sombre au plafond
    float faceHaut = clamp(-n.y, 0.0, 1.0), faceBas = clamp(n.y, 0.0, 1.0);
    float liser = smoothstep(1.1, 0.25, d) * step(0.0, d);
    c = mix(c, terre * lumT * lumF * (1.05 + 0.35 * faceBas - 0.25 * faceHaut) * vec3(1.06, 1.0, 0.92), liser * 0.85);
    c *= 1.0 - smoothstep(5.0, 1.5, d) * step(1.5, d) * 0.18;
    if (d < 0.0) {
      // l'intérieur : très sombre, le fond de la galerie à peine visible ; bord intérieur plus noir (épaisseur de la paroi)
      float fond = smoothstep(0.0, -6.0, d);
      vec3 arriere = texture(uSol, st * 0.95 + 0.021, 1.2).rgb * vec3(0.95, 0.8, 0.66);
      vec3 vide = arriere * (0.42 + 0.2 * fond) * (lumT * lumF) + vec3(0.025, 0.017, 0.01) * lumF;
      vide *= 1.0 - smoothstep(-1.4, 0.0, d) * 0.6;
      // le plancher : une bande de grains éclairés
      float pl = smoothstep(-3.0, -0.6, d) * smoothstep(0.2, 0.8, faceBas);
      vide += terre * pl * 0.35 * lumF * (0.8 + 0.4 * vbruit(w * 3.0));
      // la voûte : ombre douce
      vide *= 1.0 - faceHaut * smoothstep(-4.0, 0.0, d) * 0.4;
      c = vide;
    }
    if (uNeon > 0.5) {
      float l = dot(terre, vec3(0.3, 0.5, 0.2));
      vec3 b = vec3(0.012, 0.014, 0.028) + vec3(0.03, 0.06, 0.12) * smoothstep(0.35, 0.65, l) * 0.5;
      float bord = smoothstep(1.4, 0.0, abs(d));
      b += vec3(0.15, 0.75, 1.0) * bord * 0.9;
      if (d < 0.0) b = vec3(0.004, 0.006, 0.015) + vec3(0.05, 0.2, 0.4) * smoothstep(-4.0, 0.0, d) * 0.15;
      c = b;
    }
    // ligne de sol
    c = mix(c, c * 0.6, smoothstep(1.5, 0.0, w.y) * 0.5);
  }
  // hors de la coupe : la terre s'assombrit doucement
  float bordX = smoothstep(-30.0, 10.0, min(w.x, L - w.x));
  c *= mix(0.45, 1.0, bordX);
  o = vec4(c, 1.0);
}`;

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
  function construireSdf(nid) {
    const Wd = Math.ceil(nid.largeur), Hd = Math.ceil(nid.profondeur);
    const F = nid._sdf && nid._sdf.length === Wd * Hd ? nid._sdf : new Float32Array(Wd * Hd);
    F.fill(8);
    const boite = (x0, y0, x1, y1, f) => {
      const i0 = Math.max(0, Math.floor(x0)), i1 = Math.min(Wd - 1, Math.ceil(x1)), j0 = Math.max(0, Math.floor(y0)), j1 = Math.min(Hd - 1, Math.ceil(y1));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = f(i + 0.5, j + 0.5); const k = j * Wd + i; if (v < F[k]) F[k] = v; }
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
      for (let s = 0; s < N; s++) {
        const [x0, y0] = pts[s], [x1, y1] = pts[s + 1];
        boite(Math.min(x0, x1) - r - 6, Math.min(y0, y1) - r - 6, Math.max(x0, x1) + r + 6, Math.max(y0, y1) + r + 6, (x, y) => {
          const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
          const t = clamp(((x - x0) * dx + (y - y0) * dy) / l2, 0, 1);
          return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) - r;
        });
      }
    }
    void T;
    nid._sdf = F;
    const out = new Uint8Array(Wd * Hd * 4);
    for (let k = 0; k < Wd * Hd; k++) { const v = clamp(0.5 + F[k] / 16, 0, 1) * 255; out[k * 4] = v; out[k * 4 + 1] = v; out[k * 4 + 2] = v; out[k * 4 + 3] = 255; }
    return { W: Wd, H: Hd, d: out };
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
      const s = { tex: GLU.texture(gl, 0, 0, { source: terreBouchon(typeSol), mip: true, repete: false }), aspect: 1.5 };
      C.sols[typeSol] = s;
      const IM = O.images(), src = IM && IM.coupes && IM.coupes[typeSol];
      if (src && O.srcValide(src)) O.chargerImage(src, (img) => { if (!img) return; const t = GLU.texture(gl, 0, 0, { source: img, mip: true }); gl.deleteTexture(s.tex); s.tex = t; s.aspect = img.height / img.width; });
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
      { o: [6, 7, 22, 23], n: 7, t: [8, 22], zone: [0.12, 1.0], ang: 0 }, { o: [8, 17, 18, 12, 20, 13, 14], n: 6, t: [10, 22], zone: [0.1, 0.95], ang: 0 }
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
      if (C.texSdf && C.sdfW === s.W && C.sdfH === s.H) { gl.bindTexture(gl.TEXTURE_2D, C.texSdf); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.W, s.H, gl.RGBA, gl.UNSIGNED_BYTE, s.d); }
      else { if (C.texSdf) gl.deleteTexture(C.texSdf); C.texSdf = GLU.texture(gl, s.W, s.H, { donnees: s.d }); C.sdfW = s.W; C.sdfH = s.H; }
    }
    const z = camC.z * o.dpr * o.rs;
    gl.viewport(vp.x, vp.y, vp.w, vp.h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(vp.x, vp.y, vp.w, vp.h);
    // la terre
    const pr = R.progCoupe, u = pr.u, L = R.lumiere;
    gl.useProgram(pr.p);
    gl.uniform4f(u.uVp, vp.x, vp.y, vp.w, vp.h); gl.uniform3f(u.uCam, camC.x, camC.y, z); gl.uniform2f(u.uNid, nid.largeur, nid.profondeur);
    const sol = C.sols[C.typeSol];
    gl.uniform1f(u.uAspectSol, sol.aspect || 1.5); gl.uniform1f(u.uFondOk, C.fondOk);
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
    for (const d of C.decor) R.poserObjet(lot('kd:coupe'), null, pc, d.objet, d.x, d.y, d.a, d.t, 0, 0.82, 1, 0);
    // couvain sur les planchers
    const pv = R.planche('couvain');
    for (const n of nid.noeuds) {
      if (n.etat < 0.6) continue;
      const fy = FOU.nid.plancher(n);
      if (n.type === 'couvain') {
        const types = [[0, 1, 2, 3], [4, 5, 6, 7, 16, 17], [8, 9, 10, 11, 14, 15]];
        let k = 0;
        for (let q = 0; q < 3; q++) {
          const nb = Math.min(10, Math.round(Math.max(0, n.couvain[q]) * 0.6));
          for (let m = 0; m < nb; m++, k++) {
            const h = O.hash2(n.idx, k, 7), x = n.x + (h - 0.5) * n.rx * 1.5, t = q === 0 ? 3.2 : q === 1 ? 2.6 + O.hash2(k, n.idx, 3) * 1.2 : 3.4;
            const pile = Math.floor(O.hash2(k, n.idx, 9) * 2.2) * t * 0.45;
            R.poserObjet(lot('kc:couvain'), null, pv, types[q][k % types[q].length], x, fy - t * 0.4 - pile, (O.hash2(k, 1, n.idx) - 0.5) * 0.5, t, 0, 0.95, 1, 0);
          }
        }
      } else if (n.type === 'jardin' && n.jardin > 0.02) {
        const pj = R.planche('jardin');
        const nb = Math.min(9, Math.round(n.jardin * 7) + 1);
        for (let m = 0; m < nb; m++) {
          const h = O.hash2(n.idx, m, 5), x = n.x + (h - 0.5) * n.rx * 1.3, t = Math.min(n.rx * 0.6, n.ry * (0.7 + n.jardin * 0.45)) * (0.75 + O.hash2(m, n.idx, 2) * 0.35);
          R.poserObjet(lot('kj:jardin'), null, pj, [12, 13, 14, 15, 16, 12][m % 6], x, fy - t * 0.3, (h - 0.5) * 0.2, t, 0, 1, 1, 0);
        }
      } else if (n.type === 'dechets') {
        const pj = R.planche('jardin');
        R.poserObjet(lot('kj:jardin'), null, pj, 17, n.x, fy - n.ry * 0.35, 0, n.ry * 1.6, 0, 0.9, 1, 0);
      } else if (n.type === 'reserve' && co.reserve > 30) {
        const pg = R.planche('graines'); const nb = Math.min(7, Math.round(co.reserve / 50));
        for (let m = 0; m < nb; m++) R.poserObjet(lot('kj:graines'), null, pg, [3, 4, 0, 2, 6][m % 5], n.x + (O.hash2(m, n.idx, 4) - 0.5) * n.rx, fy - 1.4, O.hash2(n.idx, m, 1) * 6, 2.8, 0, 1, 1, 0);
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
