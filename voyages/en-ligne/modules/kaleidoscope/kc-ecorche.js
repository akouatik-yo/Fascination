/* La Cathédrale de poche · l'écorché (onglet « Écorché » de « Ouvrir ») : l'instrument expliqué comme une gravure.
   Trois médaillons sur l'axe du tube : la chambre (les objets, avec en or la part que les miroirs voient), les miroirs
   (cette part seule, puis ses reflets qui s'ajoutent un à un : le pliage), l'oculaire (l'image entière). Autour, le tube
   gravé au trait, la lampe derrière le verre dépoli, l'œil, et des grains de lumière qui suivent le trajet.
   Mise en page fixe, sans chevauchement d'étiquettes, en portrait comme en paysage.
   Les médaillons sont rendus hors écran (KC.cellule.dessiner, KC.miroirs.dessiner, texture du vitrail), la gravure
   est un canevas 2D refait seulement quand la taille ou le montage changent. Pose KC.ecorche. */
(function () {
  'use strict';
  const KC = window.KC;

  let gl = null, OG = null, prog = null, vao = null;
  let cCel = null, cOcu = null, texGrav = null, cleGrav = '', grav = null;
  let t = 0, pause = false, pliT = 0;

  function disposition() {
    const W = KC.vue.w, H = KC.vue.h, dpr = KC.vue.dpr, pays = W > H;
    let r, P;
    if (pays) { r = Math.min(W * 0.125, H * 0.25); P = [[W * 0.2, H * 0.5], [W * 0.5, H * 0.5], [W * 0.8, H * 0.5]]; }
    else {
      // réserver la hauteur des menus de l'interface (haut et bas), lue dans le DOM
      let haut = 0, bas = 0;
      for (const el of document.querySelectorAll('#kc-couche > *')) {
        const b = el.getBoundingClientRect(); if (!b.height || getComputedStyle(el).display === 'none') continue;
        if (b.top < innerHeight * 0.3 && b.bottom < innerHeight * 0.5) haut = Math.max(haut, b.bottom);
        if (b.bottom > innerHeight * 0.7 && b.top > innerHeight * 0.5) bas = Math.max(bas, innerHeight - b.top);
      }
      const yHaut = H - (haut + 6) * dpr, yBas = (bas + 6) * dpr;
      r = Math.min(W * 0.22, (yHaut - yBas) / 9.6);
      const A1 = yHaut - 2.55 * r, s = 2.45 * r;
      P = [[W * 0.32, A1], [W * 0.32, A1 - s], [W * 0.32, A1 - 2 * s]];
    }
    return { W, H, dpr, pays, r, P };
  }

  /* ───────── gravure (canevas 2D, y vers le bas) ───────── */
  function graver(D) {
    const m = KC.montage();
    const cle = [D.W, D.H, Math.round(D.r), Math.round(D.P[0][1]), m.id, KC.pieces && KC.pieces.liste.length].join('|');
    if (cle === cleGrav && texGrav) return;
    cleGrav = cle;
    if (!grav) grav = document.createElement('canvas');
    grav.width = D.W; grav.height = D.H;
    const g = grav.getContext('2d'), k = D.dpr, Y = (y) => D.H - y;
    g.clearRect(0, 0, D.W, D.H);
    const or = '#d8ac5c', orPale = 'rgba(216,172,92,0.45)';
    g.strokeStyle = or; g.fillStyle = or; g.lineCap = 'round';
    const serif = "'Voyages Serif', Georgia, serif", sans = "'Voyages Sans', system-ui, sans-serif";
    const [A, B, C] = D.P, r = D.r;
    // le tube : deux parois et des cerclages, derrière les médaillons
    const ax = D.pays ? [1, 0] : [0, 1], no = [-ax[1], ax[0]];   // axe du trajet, en coordonnées du canevas (y vers le bas)
    const debut = [A[0] - ax[0] * r * 1.75, Y(A[1]) - ax[1] * r * 1.75], fin = [C[0] + ax[0] * r * 1.45, Y(C[1]) + ax[1] * r * 1.45];
    const e = r * 1.18;
    g.lineWidth = 1.3 * k;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(debut[0] + no[0] * e * s, debut[1] - no[1] * e * s); g.lineTo(fin[0] + no[0] * e * s, fin[1] - no[1] * e * s); g.stroke(); }
    // hachures de gravure sur les parois
    g.lineWidth = 0.6 * k; g.strokeStyle = orPale;
    const L = Math.hypot(fin[0] - debut[0], fin[1] - debut[1]);
    for (let d = 0; d < L; d += 7 * k) for (const s of [-1, 1]) {
      const x = debut[0] + (fin[0] - debut[0]) * d / L, y = debut[1] + (fin[1] - debut[1]) * d / L;
      g.beginPath(); g.moveTo(x + no[0] * e * s, y - no[1] * e * s); g.lineTo(x + no[0] * (e + 6 * k) * s - ax[0] * 3 * k, y - no[1] * (e + 6 * k) * s + ax[1] * 3 * k); g.stroke();
    }
    g.strokeStyle = or; g.lineWidth = 1.1 * k;
    if (D.pays) for (const P of [A, B, C]) {
      // cerclage en ellipse (vu de biais)
      g.beginPath();
      if (D.pays) g.ellipse(P[0] - r * 1.02, Y(P[1]), r * 0.18, e, 0, 0, 2 * Math.PI); else g.ellipse(P[0], Y(P[1]) - r * 1.02, e, r * 0.18, 0, 0, 2 * Math.PI);
      g.stroke();
    }
    // la lampe et le verre dépoli, l'œil
    const lampe = [debut[0] - ax[0] * r * 0.45, debut[1] - ax[1] * r * 0.45];
    g.beginPath(); g.arc(lampe[0], lampe[1], r * 0.16, 0, 2 * Math.PI); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; g.beginPath(); g.moveTo(lampe[0] + Math.cos(a) * r * 0.22, lampe[1] + Math.sin(a) * r * 0.22); g.lineTo(lampe[0] + Math.cos(a) * r * 0.32, lampe[1] + Math.sin(a) * r * 0.32); g.stroke(); }
    const oeil = [fin[0] + ax[0] * r * 0.4, fin[1] + ax[1] * r * 0.4];
    g.save(); g.translate(oeil[0], oeil[1]); if (!D.pays) g.rotate(Math.PI / 2);
    g.beginPath(); g.moveTo(-r * 0.3, 0); g.quadraticCurveTo(0, -r * 0.22, r * 0.3, 0); g.quadraticCurveTo(0, r * 0.22, -r * 0.3, 0); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.09, 0, 2 * Math.PI); g.fill(); g.restore();
    // flèches entre médaillons
    const fleche = (P, Q) => {
      const a = [P[0], Y(P[1])], b = [Q[0], Y(Q[1])], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
      const s = [a[0] + ux * r * 1.12, a[1] + uy * r * 1.12], f = [b[0] - ux * r * 1.12, b[1] - uy * r * 1.12];
      g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(f[0], f[1]); g.stroke();
      g.beginPath(); g.moveTo(f[0], f[1]); g.lineTo(f[0] - ux * 7 * k - uy * 4 * k, f[1] - uy * 7 * k + ux * 4 * k); g.lineTo(f[0] - ux * 7 * k + uy * 4 * k, f[1] - uy * 7 * k - ux * 4 * k); g.closePath(); g.fill();
    };
    fleche(A, B); fleche(B, C);
    // la part vue par les miroirs, en or sur la chambre (repère cellule → médaillon, image tournée du tube)
    if (KC.miroirs && KC.miroirs.domaine) {
      const dom = KC.miroirs.domaine(), rot = KC.etat.angle, c = Math.cos(rot), s = Math.sin(rot);
      g.lineWidth = 1.6 * k; g.setLineDash([5 * k, 3 * k]);
      g.beginPath();
      dom.forEach((q, i) => { const x = A[0] + (c * q[0] - s * q[1]) * r, y = Y(A[1] + (s * q[0] + c * q[1]) * r); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath(); g.stroke(); g.setLineDash([]);
    }
    // étiquettes : titre en capitales espacées, une ligne d'explication, sous chaque médaillon
    const n = KC.pieces ? KC.pieces.liste.length : 0;
    const reflets = m.type === 'rosace' ? (m.secteurs || 2 * m.n) + ' images, en rosace' : m.type === 'cone' ? 'une boule à facettes' : m.type === 'carre' ? 'une tapisserie sans bord' : 'des reflets sans fin';
    const textes = [['LA CHAMBRE', n + ' objets entre deux verres', 'en or : ce que voient les miroirs'], ['LES MIROIRS', m.nom, 'cette part, puis ses reflets'], ["L'OCULAIRE", 'ce que voit ton œil', reflets]];
    [A, B, C].forEach((P, i) => {
      const x = D.pays ? P[0] : P[0] + r * 1.32 + 6 * k, y = D.pays ? Y(P[1]) + r * 1.3 + 14 * k : Y(P[1]) - 12 * k;
      const mw = D.pays ? r * 2.7 : D.W - x - 8 * k;
      g.textAlign = D.pays ? 'center' : 'left'; g.fillStyle = or;
      g.font = `600 ${12 * k}px ${serif}`; g.fillText(textes[i][0].split('').join('\u2009'), x, y, mw);
      g.fillStyle = '#f3e9d4'; g.font = `${11.5 * k}px ${sans}`; g.fillText(textes[i][1], x, y + 15 * k, mw);
      g.fillStyle = 'rgba(243,233,212,0.7)'; g.font = `italic ${11 * k}px ${serif}`; g.fillText(textes[i][2], x, y + 29 * k, mw);
    });
    if (!texGrav) texGrav = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texGrav);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, grav);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    grav.trajet = [lampe, [A[0], Y(A[1])], [B[0], Y(B[1])], [C[0], Y(C[1])], oeil].map((p) => [p[0], D.H - p[1]]);
  }

  function fs() {
    return `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uCel, uOcu, uVit, uGrav;
uniform vec3 uA, uB, uC;          // centres (px) et rayon commun en z
uniform float uPli, uN, uPhi, uT;
uniform vec2 uTaille;
uniform vec2 uGrains[20]; uniform float uGrainsA[20];
${KC.vitrail.gl.GLSL_COULEUR}
vec4 medaillon(sampler2D s, vec2 p, vec3 c){
  vec2 q = (p - c.xy) / c.z; float d = length(q);
  float m = clamp((1.0 - d) * c.z + 0.5, 0.0, 1.0);
  return vec4(texture(s, q * 0.5 + 0.5).rgb, m);
}
void main(){
  vec2 p = gl_FragCoord.xy;
  // fond : cuir sombre, grain léger
  vec3 col = vec3(0.075, 0.045, 0.03) * (0.85 + 0.3 * kcBruit(p * 0.06)) * (1.0 - 0.35 * length(p / uTaille - 0.5));
  vec4 a = medaillon(uCel, p, uA);
  col = mix(col, a.rgb, a.a);
  // les miroirs : la part vue (un secteur), puis ses reflets un à un
  vec2 q = (p - uB.xy) / uB.z; float d = length(q);
  vec3 v = texture(uVit, q * 0.5 + 0.5).rgb;
  float montre;
  if (uN > 1.5) {
    float w = 6.2831853 / uN, ang = mod(atan(q.y, q.x) - uPhi, 6.2831853);
    float k = floor(ang / w);
    // ordre de dépliage : 0, puis ±1, ±2… autour du premier secteur
    float rang = min(k, uN - k) * 2.0 - (k > uN * 0.5 ? 1.0 : 0.0);
    montre = smoothstep(rang, rang + 0.6, uPli * uN);
  } else montre = smoothstep(d * 1.2 - 0.15, d * 1.2, uPli);
  float mb = clamp((1.0 - d) * uB.z + 0.5, 0.0, 1.0);
  col = mix(col, mix(vec3(0.02), v, montre) , mb);
  vec4 c = medaillon(uOcu, p, uC);
  col = mix(col, c.rgb, c.a);
  // cercles de laiton autour des médaillons
  for (int i = 0; i < 3; i++) {
    vec3 m = i == 0 ? uA : (i == 1 ? uB : uC);
    float e = abs(length(p - m.xy) - m.z * 1.02);
    col = mix(col, vec3(0.85, 0.64, 0.3), clamp(2.2 - e, 0.0, 1.0) * 0.9);
  }
  vec4 g = texture(uGrav, gl_FragCoord.xy / uTaille);
  col = mix(col, g.rgb, g.a);
  // grains de lumière sur le trajet
  vec3 lum = vec3(0.0);
  for (int i = 0; i < 20; i++) { float e = length(p - uGrains[i]); lum += vec3(1.0, 0.8, 0.45) * uGrainsA[i] * exp(-e * e / (uB.z * uB.z * 0.0012)); }
  col += lum;
  o = vec4(col, 1.0);
}`;
  }

  function init(g) { gl = g; OG = KC.vitrail.gl; prog = null; cCel = cOcu = null; texGrav = null; cleGrav = ''; vao = gl.createVertexArray(); }

  function cible(c, N) { if (c && c.w === N) return c; OG.liberer(gl, c); return OG.cible(gl, N, N, { format: 'rgba8' }); }

  function dessiner(dt) {
    t += dt; if (!pause) pliT += dt;
    const D = disposition(), r = D.r;
    const N = Math.min(2048, Math.max(64, Math.ceil(2 * r)));
    cCel = cible(cCel, N); cOcu = cible(cOcu, N);
    if (KC.cellule && KC.cellule.dessiner) KC.cellule.dessiner({ fbo: cCel.fbo, w: N, h: N }, { cx: N / 2, cy: N / 2, R: N / 2, rot: KC.etat.angle, rd: N / 2 });
    KC.miroirs.dessiner({ fbo: cOcu.fbo, w: N, h: N }, { cx: N / 2, cy: N / 2, R: N / 2, rot: KC.etat.angle, rd: N / 2 });
    KC.vitrail.anim.plombs = 1; KC.vitrail.anim.rose = 1;
    KC.vitrail.figer(false);
    graver(D);
    OG.rendre(gl);
    if (!prog) prog = OG.programme(gl, OG.VS_PLEIN, fs(), 'ecorche');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, D.W, D.H);
    gl.useProgram(prog); gl.bindVertexArray(vao);
    const tx = KC.vitrail.textures(), f = KC.vitrail.fige || {};
    [[cCel.tex, 'uCel'], [cOcu.tex, 'uOcu'], [tx.couleur, 'uVit'], [texGrav, 'uGrav']].forEach(([tt, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tt); gl.uniform1i(prog.u(n), i); });
    gl.uniform3f(prog.u('uA'), D.P[0][0], D.P[0][1], r); gl.uniform3f(prog.u('uB'), D.P[1][0], D.P[1][1], r); gl.uniform3f(prog.u('uC'), D.P[2][0], D.P[2][1], r);
    // le pliage : 8 s pour tout déplier, 3 s entier, puis on recommence
    const cyc = pliT % 11, pli = Math.min(1, Math.max(0, (cyc - 0.6) / 7));
    gl.uniform1f(prog.u('uPli'), pli); gl.uniform1f(prog.u('uN'), f.n || 0); gl.uniform1f(prog.u('uPhi'), f.phi || 0); gl.uniform1f(prog.u('uT'), t);
    gl.uniform2f(prog.u('uTaille'), D.W, D.H);
    // grains de lumière le long du trajet lampe → chambre → miroirs → oculaire → œil
    const tr = grav.trajet, seg = [], gr = new Float32Array(40), ga = new Float32Array(20);
    let tot = 0; for (let i = 0; i + 1 < tr.length; i++) { const l = Math.hypot(tr[i + 1][0] - tr[i][0], tr[i + 1][1] - tr[i][1]); seg.push(l); tot += l; }
    for (let j = 0; j < 20; j++) {
      let s = ((t * 0.11 + j / 20) % 1) * tot, i = 0;
      while (i < seg.length - 1 && s > seg[i]) { s -= seg[i]; i++; }
      const u = Math.min(1, s / seg[i]);
      gr[2 * j] = tr[i][0] + (tr[i + 1][0] - tr[i][0]) * u; gr[2 * j + 1] = tr[i][1] + (tr[i + 1][1] - tr[i][1]) * u;
      ga[j] = 0.5 + 0.5 * Math.sin(j * 1.7 + t);
    }
    gl.uniform2fv(prog.u('uGrains[0]'), gr); gl.uniform1fv(prog.u('uGrainsA[0]'), ga);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    OG.rendre(gl);
  }

  function geste(g) {
    if (g.type === 'tap') { pause = !pause; return true; }
    return false;
  }

  KC.ecorche = { sources: () => [[KC.vitrail.gl.VS_PLEIN, fs(), 'ecorche']], init, dessiner, geste, redim() { cleGrav = ''; } };
})();
