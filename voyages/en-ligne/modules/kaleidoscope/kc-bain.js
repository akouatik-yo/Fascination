/* La Cathédrale de poche · le bain marbré.
   Une cuve ronde de la taille de la cellule : des gouttes de pigment flottent, une pointe, un peigne ou un tourbillon les
   étirent. Chaque nappe est un CONTOUR (et non des pixels) déformé par les transformations exactes de la marbrure
   (goutte qui repousse les autres en conservant les surfaces, trait à décroissance exponentielle, tourbillon), à la manière
   décrite par Jaffer puis Lu et ses coauteurs : les nervures restent nettes à tout grossissement, après des centaines de
   gestes. Le rendu ajoute le liquide : lente dérive de la surface, ménisques, reflet mouillé, grain de pigment.
   « Lever la feuille » garde une empreinte ; le bain continue. Pose KC.bain. Contrat : CONTRAT.md §8. */
(function () {
  'use strict';
  const KC = window.KC;
  const d = document;
  const TAU = Math.PI * 2;
  const CLE = 'voyages-kaleidoscope-bain';
  const FOND = '#0a1236';
  const PIGMENTS = [
    ['Cobalt', '#1f56d8'], ['Ambre', '#f0a01e'], ['Grenat', '#b3173a'], ['Émeraude', '#0f8a63'],
    ['Or pâle', '#f4d989'], ['Ivoire', '#f2ebdc'], ['Violet', '#6a2aa8'], ['Encre', '#070a1c']
  ];
  const OUTILS = [['goutte', 'Goutte'], ['pointe', 'Pointe'], ['peigne', 'Peigne'], ['tourbillon', 'Tourbillon']];
  const PAS_SEG = 0.012, MAX_POINTS = 90000;

  let nappes = [];          // { c: indice de pigment (ou couleur), p: Float64Array, n }
  let journal = [];         // gestes, pour rouvrir le même bain
  let fondBain = FOND;
  let outil = 'peigne', pigment = 1, miroirs = false, activite = 0, temps = 0, sale = true, total = 0;
  let toile = null, c2 = null, gl = null, prog = null, progPli = null, tex = null, texN = 0, barre = null, feuille = null;
  let empreinte = null;     // toile de la dernière feuille levée
  let texEmp = null, empSale = false;

  /* ---------- gestes exacts ---------- */
  function goutte(x, y, r, c) {
    const r2 = r * r;
    for (const n of nappes) {
      const p = n.p;
      for (let i = 0; i < n.n; i++) {
        const dx = p[2 * i] - x, dy = p[2 * i + 1] - y, q = dx * dx + dy * dy;
        const k = Math.sqrt(1 + r2 / Math.max(q, 1e-9));
        p[2 * i] = x + dx * k; p[2 * i + 1] = y + dy * k;
      }
    }
    const m = Math.max(48, Math.round((TAU * r) / PAS_SEG)), p = new Float64Array(m * 2);
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU; p[2 * i] = x + Math.cos(a) * r; p[2 * i + 1] = y + Math.sin(a) * r; }
    nappes.push({ c, p, n: m });
    affiner();
  }
  /* trait : tout point est entraîné le long de (dx, dy), d'autant plus qu'il est près de la ligne ; dents = peigne */
  function trait(x, y, dx, dy, larg, dents, ecart) {
    const L = Math.hypot(dx, dy);
    if (L < 1e-5) return;
    const ux = dx / L, uy = dy / L, demi = ((dents - 1) * ecart) / 2;
    for (const n of nappes) {
      const p = n.p;
      for (let i = 0; i < n.n; i++) {
        const rx = p[2 * i] - x, ry = p[2 * i + 1] - y;
        const tr = -rx * uy + ry * ux, lg = rx * ux + ry * uy;
        let dist = Math.abs(tr);
        if (dents > 1) {
          let k = Math.round((tr + demi) / ecart); k = k < 0 ? 0 : k > dents - 1 ? dents - 1 : k;
          dist = Math.abs(tr + demi - k * ecart);
        }
        const f = Math.exp(-dist / larg - (lg * lg) / 0.34);
        p[2 * i] += dx * f; p[2 * i + 1] += dy * f;
      }
    }
    affiner();
  }
  function tourbillon(x, y, angle, rayon) {
    const pas = Math.max(1, Math.ceil(Math.abs(angle) / 0.35));
    for (let s = 0; s < pas; s++) {
      for (const n of nappes) {
        const p = n.p;
        for (let i = 0; i < n.n; i++) {
          const rx = p[2 * i] - x, ry = p[2 * i + 1] - y, q = (rx * rx + ry * ry) / (rayon * rayon);
          if (q > 9) continue;
          const a = (angle / pas) * Math.exp(-q), c = Math.cos(a), s2 = Math.sin(a);
          p[2 * i] = x + c * rx - s2 * ry; p[2 * i + 1] = y + s2 * rx + c * ry;
        }
      }
      affiner();
    }
  }
  /* redécoupe les segments étirés (dans la cuve seulement) ; au-delà du budget, la nappe la plus ancienne se dissout */
  function affiner() {
    total = 0;
    for (const n of nappes) {
      const p = n.p, m = n.n;
      let ajout = 0;
      for (let i = 0; i < m; i++) {
        const j = i + 1 === m ? 0 : i + 1, ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * j], by = p[2 * j + 1];
        const l = Math.hypot(bx - ax, by - ay);
        if (l > PAS_SEG && (ax * ax + ay * ay < 1.4 || bx * bx + by * by < 1.4)) ajout += Math.min(30, Math.floor(l / PAS_SEG));
      }
      if (ajout && m + ajout < 24000) {
        const q = new Float64Array((m + ajout) * 2);
        let k = 0;
        for (let i = 0; i < m; i++) {
          const j = i + 1 === m ? 0 : i + 1, ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * j], by = p[2 * j + 1];
          q[k++] = ax; q[k++] = ay;
          const l = Math.hypot(bx - ax, by - ay);
          if (l > PAS_SEG && (ax * ax + ay * ay < 1.4 || bx * bx + by * by < 1.4)) {
            const s = Math.min(30, Math.floor(l / PAS_SEG)) + 1;
            for (let t = 1; t < s; t++) { q[k++] = ax + ((bx - ax) * t) / s; q[k++] = ay + ((by - ay) * t) / s; }
          }
        }
        n.p = q; n.n = k / 2;
      }
      total += n.n;
    }
    while (total > MAX_POINTS && nappes.length > 8) total -= nappes.shift().n;
    sale = true;
  }

  function appliquer(o) {
    if (o[0] === 'd') goutte(o[1], o[2], o[3], o[4]);
    else if (o[0] === 't') trait(o[1], o[2], o[3], o[4], o[5], o[6], o[7]);
    else if (o[0] === 'v') tourbillon(o[1], o[2], o[3], o[4]);
    else if (o[0] === 'f') { nappes = []; fondBain = o[1]; sale = true; }
  }
  const r4 = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
  function geste1(o) {
    o = o.map(r4);
    appliquer(o); journal.push(o);
    if (journal.length > 700) journal.splice(0, 100);
    activite = Math.min(1, activite + (o[0] === 'd' ? 0.35 : 0.09));
  }

  /* la composition d'accueil : des pierres de couleur, deux peignages croisés, deux tourbillons */
  function composer(graine) {
    const al = KC.alea(graine || 7);
    nappes = []; journal = []; fondBain = FOND;
    const ordre = [0, 2, 4, 1, 3, 0, 5, 6, 1, 7, 0, 3, 2, 4, 5, 1, 0, 6, 4, 2, 1, 3, 0, 4];
    ordre.forEach((c, i) => {
      const a = i * 2.399 + al(), q = 0.62 * Math.sqrt((i % 9) / 9) + al() * 0.12;
      geste1(['d', Math.cos(a) * q, Math.sin(a) * q, 0.12 + al() * 0.16 - i * 0.002, c]);
    });
    geste1(['t', -0.9, 0, 0, 0.34, 0.07, 6, 0.36]);
    geste1(['t', 0.0, 0, 0, -0.3, 0.07, 5, 0.36]);
    geste1(['t', 0, 0.1, 0.36, 0.04, 0.09, 3, 0.55]);
    geste1(['v', -0.3, 0.28, 2.6, 0.3]);
    geste1(['v', 0.34, -0.3, -2.9, 0.32]);
    geste1(['d', 0.34, -0.3, 0.07, 4]);
    geste1(['d', -0.3, 0.28, 0.06, 5]);
    activite = 0;
  }

  /* ---------- dessin des nappes ---------- */
  function peindre() {
    const S = toile.width, k = S / 2.1; // la toile couvre [-1.05, 1.05]²
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.fillStyle = fondBain; c2.fillRect(0, 0, S, S);
    c2.setTransform(k, 0, 0, -k, S / 2, S / 2);
    c2.lineJoin = 'round';
    for (const n of nappes) {
      const p = n.p;
      c2.beginPath(); c2.moveTo(p[0], p[1]);
      for (let i = 1; i < n.n; i++) c2.lineTo(p[2 * i], p[2 * i + 1]);
      c2.closePath();
      const col = PIGMENTS[n.c] ? PIGMENTS[n.c][1] : n.c;
      c2.fillStyle = col; c2.fill();
      c2.lineWidth = 1.3 / k; c2.strokeStyle = n.c === 7 ? 'rgba(244,217,137,.75)' : 'rgba(255,240,205,.42)'; c2.stroke();
    }
  }

  const VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1)) - 1.; gl_Position = vec4(p, 0, 1); }`;
  const LIQUIDE = `
uniform sampler2D uT; uniform float uTemps;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
vec2 derive(vec2 p){ float t = uTemps * .045;
  return p + .022 * vec2(br(p * 2.3 + vec2(t, 3.1)) - .5, br(p * 2.3 + vec2(7.7, -t)) - .5) + .007 * vec2(br(p * 7. - t * 2.) - .5, br(p * 7. + 5. + t * 2.) - .5); }
vec3 bain(vec2 c){
  vec2 q = derive(c), uv = q / 2.1 + .5;
  vec3 col = texture(uT, uv, -.4).rgb;
  float e = 1. / 256.;
  float hx = dot(textureLod(uT, uv + vec2(e, 0), 3.).rgb - textureLod(uT, uv - vec2(e, 0), 3.).rgb, vec3(.3, .6, .1));
  float hy = dot(textureLod(uT, uv + vec2(0, e), 3.).rgb - textureLod(uT, uv - vec2(0, e), 3.).rgb, vec3(.3, .6, .1));
  vec3 n = normalize(vec3(-hx * 1.4 - (br(q * 5. + uTemps * .11) - .5) * .3, -hy * 1.4 - (br(q * 5. - uTemps * .09) - .5) * .3, 1.));
  float grain = br(q * 90.) * .55 + br(q * 230.) * .45;
  col *= .9 + .2 * grain;
  col = pow(col, vec3(1.12)) * 1.12;                                  // pigments profonds
  col *= .86 + .28 * clamp(dot(n, normalize(vec3(-.4, .55, .72))), 0., 1.);
  float spec = pow(max(dot(n, normalize(vec3(-.3, .42, .86))), 0.), 70.);
  col += vec3(1., .93, .78) * spec * .42;
  return col * (1.06 - .22 * dot(c, c));                             // lumière par dessous
}`;
  const FS = `#version 300 es
precision highp float;
uniform vec4 uVue; out vec4 o;
${LIQUIDE}
void main(){
  vec2 d = gl_FragCoord.xy - uVue.xy;
  vec2 p = d / uVue.z;
  float r = length(p), px = 1.5 / uVue.z;
  vec3 col = bain(p * min(1., .999 / max(r, 1e-4)));
  col *= 1. - .55 * smoothstep(.9, 1., r);
  // le bord de la cuve de verre : épaisseur, liseré, reflet
  vec3 hors = vec3(.035, .022, .016) * (1. - .3 * r);
  float verre = smoothstep(1. - px, 1. + px, r) * (1. - smoothstep(1.07, 1.07 + px, r));
  float a = atan(p.y, p.x);
  vec3 cv = vec3(.12, .14, .17) + vec3(.9, .8, .6) * (pow(max(cos(a - 2.2), 0.), 8.) * .5 + pow(max(cos(a + .9), 0.), 16.) * .3)
          + vec3(.5, .6, .7) * smoothstep(.012, 0., abs(r - 1.062)) * .6 + vec3(.8, .7, .5) * smoothstep(.008, 0., abs(r - 1.006)) * .7;
  col = mix(col, hors, smoothstep(1. - px, 1. + px, r));
  col = mix(col, cv, verre * .9);
  o = vec4(col + (h(gl_FragCoord.xy) - .5) / 255., 1.);
}`;
  const fsPli = () => `#version 300 es
precision highp float; precision highp int;
uniform vec4 uVue; uniform float uRot, uPerte; out vec4 o;
${KC.miroirs.glsl}
${LIQUIDE.replace('float h(vec2 p)', 'float h(vec2 p)')}
void main(){
  vec2 d = gl_FragCoord.xy - uVue.xy;
  float bord = uVue.w > 0. ? clamp(uVue.w - length(d) + .5, 0., 1.) : 1.;
  if (bord <= 0.) { o = vec4(0, 0, 0, 1); return; }
  float cs = cos(uRot), sn = sin(uRot);
  vec2 p = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / uVue.z;
  vec3 c = kcPlier(p);
  vec3 col = vec3(0);
  if (c.z < 98.5 && dot(c.xy, c.xy) < 1.) col = bain(c.xy) * pow(1. - uPerte, c.z);
  o = vec4(col * bord, 1.);
}`;

  function programme(fs) {
    return KC.vitrail.gl.programme(gl, VS, fs, 'bain');
  }
  function preparer() {
    if (!toile) { toile = d.createElement('canvas'); c2 = toile.getContext('2d'); }
    const S = KC.niveau === 'eco' ? 768 : KC.niveau === 'beau' ? 1536 : 1024;
    if (toile.width !== S) { toile.width = toile.height = S; sale = true; }
    if (!nappes.length && !journal.length) charger();
    if (texN !== S) {
      if (tex) gl.deleteTexture(tex);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      texN = S; sale = true;
    }
    if (sale) {
      sale = false; peindre();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, toile);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }

  /* rend le bain : vue = { cx, cy, R, rot, rd } ; cible facultative { fbo, w, h } (lanterne) ; plie : dans les miroirs */
  function rendre(vue, cible, plie) {
    gl.activeTexture(gl.TEXTURE0);
    preparer();
    let p;
    if (plie) { if (!progPli) progPli = programme(fsPli()); p = progPli; } else { if (!prog) prog = programme(FS); p = prog; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.fbo : null);
    gl.viewport(0, 0, cible ? cible.w : KC.vue.w, cible ? cible.h : KC.vue.h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(p); gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.u('uT'), 0); gl.uniform1f(p.u('uTemps'), temps);
    gl.uniform4f(p.u('uVue'), vue.cx, vue.cy, vue.R, vue.rd || 0);
    if (plie) { KC.miroirs.uniformes(p); gl.uniform1f(p.u('uRot'), vue.rot || 0); gl.uniform1f(p.u('uPerte'), KC.etat.perte); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function vueBain() {
    const v = KC.vueTube(), base = v.rd || KC.rayonLunette() * KC.vue.dpr;
    return miroirs ? { cx: v.cx, cy: v.cy, R: base, rot: KC.etat.angle, rd: KC.etat.plein ? 0 : base } : { cx: v.cx, cy: v.cy, R: base * 0.93, rot: 0, rd: 0 };
  }

  /* ---------- gestes ---------- */
  let dernier = null, vit = 0;
  function versCuve(g) {
    const v = vueBain();
    let x = (g.x - v.cx) / v.R, y = (g.y - v.cy) / v.R;
    if (!miroirs) return { x, y };
    const c = Math.cos(v.rot), s = Math.sin(v.rot), q = KC.miroirs.replier(c * x + s * y, -s * x + c * y);
    return { x: q[0], y: q[1] };
  }
  function geste(g) {
    if (g.type === 'debut') {
      const p = versCuve(g);
      if (p.x * p.x + p.y * p.y > 1.1) { dernier = null; return true; }
      dernier = p; vit = 0;
      if (barre && outil !== 'goutte') barre.classList.add('kc-geste');
      if (outil === 'goutte') { geste1(['d', p.x, p.y, 0.14, pigment]); sonner(p, 1); }
      return true;
    }
    if (g.type === 'bouge' && dernier) {
      const p = versCuve(g), dx = p.x - dernier.x, dy = p.y - dernier.y, l = Math.hypot(dx, dy);
      if (l < 0.012) return true;
      if (l < 0.5) { // un bond = passage d'un miroir : on ne tire pas de trait à travers la cuve
        if (outil === 'pointe') geste1(['t', dernier.x, dernier.y, dx, dy, 0.055, 1, 0]);
        else if (outil === 'peigne') geste1(['t', dernier.x, dernier.y, dx * 0.9, dy * 0.9, 0.035, 7, 0.16]);
        else if (outil === 'tourbillon') {
          // le sens suit la main : la composante tangentielle autour du centre du geste
          const cx = dernier.x - (dy / l) * 0.14, cy = dernier.y + (dx / l) * 0.14;
          geste1(['v', cx, cy, l * 5, 0.2]);
        } else if (l > 0.09) geste1(['d', p.x, p.y, 0.055, pigment]);
        else return true;
        vit = Math.min(1, l * 8);
      }
      dernier = p;
      return true;
    }
    if (g.type === 'fin') { if (barre) barre.classList.remove('kc-geste'); if (dernier && vit > 0.1) sonner(dernier, vit); dernier = null; sauver(); return true; }
    if (g.type === 'tap') {
      const p = versCuve(g);
      if (outil === 'tourbillon' && p.x * p.x + p.y * p.y < 1) { geste1(['v', p.x, p.y, p.x > 0 ? -2.4 : 2.4, 0.3]); sonner(p, 0.8); }
      sauver();
      return true;
    }
    return true; // pincement : avalé
  }
  function sonner(p, f) {
    if (!KC.son || !KC.son.pret) return;
    const notes = [38, 45, 50, 53, 57, 62], m = notes[Math.max(0, Math.min(5, Math.floor((p.x + 1) * 3)))];
    KC.son.accord([m, m + 7], 2.5 + f * 2);
  }

  /* ---------- garder ---------- */
  function sauver() {
    if (/[?&]nue\b/.test(location.search)) return;
    try { localStorage.setItem(CLE, JSON.stringify(journal)); } catch (e) { /* mémoire pleine : le bain reste en séance */ }
  }
  function charger() {
    if (!/[?&]nue\b/.test(location.search)) {
      try {
        const j = JSON.parse(localStorage.getItem(CLE) || 'null');
        if (Array.isArray(j) && j.length && j.every((o) => Array.isArray(o) && typeof o[0] === 'string')) { nappes = []; journal = j; for (const o of j) appliquer(o); return; }
      } catch (e) { /* reprise illisible : composition d'accueil */ }
    }
    composer(7);
  }
  const instantane = () => ({ fondBain, journal: journal.slice(), nappes: nappes.map((n) => ({ c: n.c, p: n.p.slice(0, n.n * 2), n: n.n })) });
  function restaurer(s) { if (!s) return; fondBain = s.fondBain; journal = s.journal.slice(); nappes = s.nappes.map((n) => ({ c: n.c, p: n.p.slice(), n: n.n })); sale = true; }

  /* la feuille : une empreinte du bain à cet instant */
  function lever() {
    if (!gl) return;
    preparer(); peindre();
    empreinte = d.createElement('canvas'); empreinte.width = empreinte.height = 1024;
    const c = empreinte.getContext('2d'), S = toile.width, m = (S * 0.05) / 2.1;
    c.save(); c.beginPath(); c.arc(512, 512, 512, 0, TAU); c.clip();
    c.drawImage(toile, m, m, S - 2 * m, S - 2 * m, 0, 0, 1024, 1024);
    c.restore(); empSale = true;
    sale = true;
    montrerFeuille();
    if (KC.son && KC.son.pret) { KC.son.cristal(0.7, -0.3); KC.son.accord([50, 57, 62, 66], 4); }
  }
  function montrerFeuille() {
    fermerPapier();
    feuille = d.createElement('div'); feuille.className = 'kc-bn-papier';
    const img = d.createElement('img'); img.alt = 'Empreinte du bain'; img.src = empreinte.toDataURL('image/jpeg', 0.92);
    const r = d.createElement('div'); r.className = 'kc-bn-rang';
    r.append(
      btn('Garder l’image', () => { const u = empreinte.toDataURL('image/png'); if (window.SOCLE && SOCLE.exporter) SOCLE.exporter(u, 'feuille-marbree.png'); }),
      btn('En vitrail', () => { fermerPapier(); if (KC.nuit && KC.nuit.vitrailBain) KC.nuit.vitrailBain(); }),
      btn('Fermer', fermerPapier)
    );
    feuille.append(img, r);
    d.getElementById('kc-couche').appendChild(feuille);
    requestAnimationFrame(() => requestAnimationFrame(() => feuille && feuille.classList.add('on')));
  }
  function fermerPapier() { if (feuille) { feuille.remove(); feuille = null; } }
  function texEmpreinte() {
    if (!empreinte) return null;
    if (empSale || !texEmp) { if (texEmp) gl.deleteTexture(texEmp); texEmp = KC.vitrail.gl.texImage(gl, empreinte, {}); empSale = false; }
    return texEmp;
  }

  /* ---------- barre ---------- */
  function btn(nom, faire, classe) {
    const b = d.createElement('button'); b.type = 'button'; b.textContent = nom; if (classe) b.className = classe;
    b.addEventListener('click', faire); return b;
  }
  function construireBarre() {
    const st = d.createElement('style');
    st.textContent = '.kc-bn{position:absolute;left:50%;bottom:calc(8px + var(--kc-bas));transform:translateX(-50%);display:none;flex-direction:column;gap:6px;padding:8px;border-radius:22px;background:var(--kc-voile);border:1px solid #d8ac5c40;width:min(430px,calc(100% - 12px))}' +
      '.kc-bn.on{display:flex}.kc-bn{transition:opacity .5s}.kc-bn.kc-geste{opacity:.12;pointer-events:none}.kc-bn-rang{display:flex;justify-content:center;gap:4px;flex-wrap:wrap}.kc-bn button,.kc-bn-papier button{pointer-events:auto;min-height:40px;padding:0 10px;border-radius:20px}' +
      '.kc-bn button.actif{background:#d8ac5c33;color:#ffe7b3}.kc-bn button.kc-bn-pg{width:34px;height:34px;min-height:34px;padding:0;border-radius:50%;border:2px solid #0008;box-shadow:inset 0 3px 8px #fff5,0 2px 6px #000a}.kc-bn button.kc-bn-pg.actif{outline:2px solid #ffe7b3;outline-offset:1px}' +
      '.kc-bn-papier{position:absolute;left:50%;top:50%;width:min(78vw,56vh);transform:translate(-50%,10%);opacity:0;transition:transform 1.4s cubic-bezier(.2,.7,.2,1),opacity 1s;background:#efe6d2;padding:14px;border-radius:4px;box-shadow:0 30px 60px #000c;color:#2a1a10;pointer-events:auto;text-align:center}' +
      '.kc-bn-papier.on{opacity:1;transform:translate(-50%,-50%)}.kc-bn-papier img{width:100%;display:block;border-radius:50%}.kc-bn-papier button{color:#2a1a10;border:1px solid #8a642866;margin-top:10px}';
    d.head.appendChild(st);
    barre = d.createElement('div'); barre.className = 'kc-bn';
    const r1 = d.createElement('div'); r1.className = 'kc-bn-rang';
    for (const [id, nom] of OUTILS) {
      const b = btn(nom, () => { outil = id; for (const x of r1.children) x.classList.toggle('actif', x === b); }, id === outil ? 'actif' : '');
      r1.appendChild(b);
    }
    const r2 = d.createElement('div'); r2.className = 'kc-bn-rang';
    PIGMENTS.forEach(([nom, col], i) => {
      const b = btn('', () => { pigment = i; outil = 'goutte'; for (const x of r2.children) x.classList.toggle('actif', x === b); for (const x of r1.children) x.classList.toggle('actif', x.textContent === 'Goutte'); }, 'kc-bn-pg' + (i === pigment ? ' actif' : ''));
      b.style.background = col; b.setAttribute('aria-label', nom); b.title = nom; r2.appendChild(b);
    });
    const r3 = d.createElement('div'); r3.className = 'kc-bn-rang';
    const bm = btn('Dans les miroirs', () => { miroirs = !miroirs; bm.classList.toggle('actif', miroirs); });
    r3.append(bm,
      btn('Sur la voûte', () => { if (KC.nuit) KC.nuit.source('bain'); if (KC.interface) KC.interface.aller('lanterne'); }),
      btn('Lever la feuille', lever),
      btn('Vider', () => { geste1(['f', FOND]); sauver(); }));
    barre.append(r1, r2, r3);
    d.getElementById('kc-couche').appendChild(barre);
  }
  function suivre() {
    const on = KC.etat.espace === 'bain' && !(KC.nuit && KC.nuit.actif);
    if (!barre && on) construireBarre();
    if (barre) barre.classList.toggle('on', on);
    if (!on) fermerPapier();
  }

  KC.bain = {
    sources: () => [[VS, FS, 'bain'], [VS, fsPli(), 'bain']],
    init(g) {
      gl = g; prog = progPli = null; tex = null; texN = 0; texEmp = null; sale = true;
      if (!this.branche) { this.branche = true; KC.bus.on('etat', (e) => { if (e.cles.includes('espace')) suivre(); }); }
    },
    dessiner(dt) {
      if (!gl) return;
      temps += dt; activite *= Math.exp(-dt * 0.5);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, KC.vue.w, KC.vue.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      rendre(vueBain(), null, miroirs);
    },
    geste,
    /* pour la lanterne, l'orgue et la nuit */
    rendre,
    avancer(dt) { temps += dt; activite *= Math.exp(-dt * 0.5); },
    activite: () => activite,
    goutte: (x, y, r, c) => geste1(['d', x, y, r, c]),
    trait: (x, y, dx, dy, larg, dents, ecart) => geste1(['t', x, y, dx, dy, larg || 0.05, dents || 1, ecart || 0]),
    tourbillon: (x, y, a, r) => geste1(['v', x, y, a, r || 0.3]),
    fond(couleur) { geste1(['f', couleur]); },
    composer, instantane, restaurer, lever,
    empreinte: texEmpreinte,
    get miroirs() { return miroirs; }, set miroirs(v) { miroirs = !!v; },
    get points() { return total; },
    PIGMENTS
  };
})();
