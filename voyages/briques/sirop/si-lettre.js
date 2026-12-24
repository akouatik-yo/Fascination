/* La Lettre dans le sirop · l'expérience des deux cylindres (voir CONTRAT.md). Banc « lettre », et la mécanique commune avec « deux-lettres ».
   Ouverture : la calligraphie est là, la manivelle tourne seule, quatre tours ; le dessin se défait. Elle revient ; le dessin aussi.
   Au premier toucher, la manivelle est à la personne. Rien n'est rejoué : tourner à l'envers agit sur la matière présente.
   La matière et son journal : si-cuve.js. Le décor : si-verre.js. Les bulles et les reflets : si-verre-sirop.js. */
(function (SI) {
  'use strict';
  const N = SI.noyau, TAU = Math.PI * 2, borne = (x, a, b) => Math.min(b, Math.max(a, x)), fr = (x, n) => x.toFixed(n).replace('.', ',');
  const doux = (t) => { t = borne(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
  const DEP = 0.62;      // la poignée part en haut à droite

  const FS_LENTILLE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform float uNuit;
vec3 l(vec2 q){ return textureLod(uT, q * .5 + .5, 0.).rgb; }
void main(){
  vec2 p = (vUv * 2. - 1.) * 1.02; float r = length(p); if (r > 1.01) discard;
  float b = r * r; vec2 q = p * (.86 + .13 * b * b); vec3 c = vec3(l(q * (1. + .012 * b)).r, l(q).g, l(q * (1. - .012 * b)).b);      // courbure et léger irisé du bord
  c *= 1. - .34 * smoothstep(.80, 1., r) - .25 * smoothstep(.94, 1., r);
  float h = smoothstep(.30, .0, abs(length(p - vec2(.22, -.30)) - 1.05)) * smoothstep(.55, 1., dot(normalize(p + 1e-4), normalize(vec2(-.6, .8)))) * smoothstep(1., .72, r);
  c += h * mix(vec3(.20), vec3(.05, .035, .12), uNuit); o = vec4(c, 1. - smoothstep(.985, 1.005, r));
}`;

  /* nacre : dans un cisaillement les paillettes se couchent le long du courant ; un peu de désordre, porté par la matière */
  const FS_COUCHE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform mat3 uLab; uniform float uPhi, uK;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec3 h = uLab * vec3(vUv * 2. - 1., 1.); vec2 p = h.xy / h.z; float r = clamp(length(p), .4, 1.), t = atan(p.y, p.x) - uPhi * uK * (1. / (r * r) - 1.);
  vec2 q = r * vec2(cos(t), sin(t)); float a = atan(p.y, p.x) + 1.5708 + 1.5 * (br(q * 5.) - .5) + .8 * (br(q * 13.) - .5); o = vec4(cos(a), sin(a), 0., 1.); }`;
  /* carte d'écart : ce que la deuxième cuve a de trop devient de l'encre orange, ce qui lui manque de l'encre bleue ; ce qui est pareil reste en grisaille */
  const FS_ECART = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D uA0, uA1, uB0, uB1; uniform float uPlan, uDeux, uNuit;
void main(){
  vec4 a = texture(uA0, vUv), b = texture(uB0, vUv); float ka = uDeux > .5 ? texture(uA1, vUv).r : 0., kb = uDeux > .5 ? texture(uB1, vUv).r : 0.;
  vec4 d = b - a, m = min(a, b); float k = kb - ka; const vec4 u = vec4(1.);
  float plus = dot(max(d, 0.), u) + max(k, 0.), moins = dot(max(-d, 0.), u) + max(-k, 0.), pareil = dot(m, u) + min(ka, kb);
  plus = max(0., plus - .03) * 1.15; moins = max(0., moins - .03) * 1.15;
  o = uPlan < .5 ? vec4(plus * mix(.95, .16, uNuit), plus * mix(.62, 1.1, uNuit), pareil * mix(.085, .16, uNuit), moins * 1.05) : vec4(0.);
}`;
  const FS_VOLET = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D uA, uB; uniform float uX;
void main(){ o = vUv.x < uX ? texture(uA, vUv) : texture(uB, vUv); }`;

  const DEPARTS = [
    { id: 'souviens', nom: 'Souviens-toi', phrase: 'Un mot et son paraphe. Quatre tours, et il n’en reste qu’un voile.' },
    { id: 'rosace', nom: 'Rosace d’une seule encre', phrase: 'Du bleu, rien que du bleu, plus ou moins épais. Elle remplit toute la couronne.' },
    { id: 'etoile', nom: 'Étoile tissée', phrase: 'Quarante-huit cordes d’encre. Un quart de tour suffit à la faire danser.' },
    { id: 'paon', nom: 'La roue du paon', phrase: 'Du jaune sur du bleu : le vert vient tout seul.' },
    { id: 'virgules', nom: 'La ronde des virgules', phrase: 'Les cinq encres, deux fois chacune.' },
    { id: 'reviens', nom: 'Reviens', phrase: 'Le mot des cuves jumelles.' },
    { id: 'gouttes', nom: 'Trois gouttes', phrase: 'Le départ le plus simple : trois billes d’encre, comme dans le film de G. I. Taylor.' },
    { id: 'vide', nom: 'Sirop clair', phrase: 'Une cuve sans encre : à toi de dessiner.' },
    { id: 'mot', nom: 'Ton mot', phrase: 'Écris-le au clavier, il est versé à la plume.' },
  ];
  const IC = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';

  const FS_REPRISE = '#version 300 es\nprecision mediump float; uniform sampler2D uT; out vec4 o; void main(){ o = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }';
  const FS_MASQUE = '#version 300 es\nprecision highp float; in vec2 vUv; out vec4 o; uniform mat3 uLab; void main(){ vec3 h = uLab * vec3(vUv * 2. - 1., 1.); float r = length(h.xy / h.z); o = vec4(r < .402 || r > .998 ? 1. : 0.); }';
  function creer(hote, ctx, duo) {
    const T = N.toile(hote, { budget: 2.4e6 }), cv = T.canvas; cv.style.touchAction = 'none';
    const gl = cv.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' });
    if (!gl) { hote.textContent = 'Cette cuve a besoin de WebGL 2.'; return null; }
    const C = N.vgl(gl), eco = ctx.qualite.niveau === 'eco', nb = duo ? 2 : 1, grain = eco ? { W: 2048, H: 448, eco } : duo ? { W: 3072, H: 512 } : { W: 4096, H: 640 };
    const cuves = []; for (let i = 0; i < nb; i++) { const K = SI.cuve.creer(C, grain); cuves.push({ K, m: K.m, cible: 0, elan: 0, vPhi: 0 }); }
    const v = SI.verre.creer(C, { duo: duo ? ['témoin', 'dérangée'] : null }), sirop = SI.sirop.creer(C, v);
    let encres, encresL, P; const programmes = () => { encres = SI.encres.rendu(gl); encresL = SI.encres.rendu(gl); P = { lentille: C.programme(null, FS_LENTILLE, 'lentille'), copie: C.programme(null, FS_REPRISE, 'copie'), couche: C.programme(null, FS_COUCHE, 'nacre'), ecart: duo && C.programme(null, FS_ECART, 'écart'), volet: duo && C.programme(null, FS_VOLET, 'volet') }; }; programmes();
    let garde = null, gardeOk = false, gardeCle = '', E = [], couche = null, L = null, taille = { w: 0, h: 0, k: 1 };

    const S = { lumiere: 'blanc', regard: 'encre', outil: 'main', encre: 3, goutte: 0.035, diffusion: 0, grossissement: 5, droite: false, zoom: 1, cx: 0, cy: 0, couple: true, comparer: 'deux', volet: 0 };
    let pilote = null, pause = false, sale = true, vif = true, signature = '', auto = { t: 0, phase: 'attente' }, touche = false, tp = 0, dernier = -1, actif = 0, reperes = [], ecart = null, tEcart = 0, cale = null;
    const loupe = { active: false, x: 0.02, y: 0.70, r: 0.34, z: 0.55 };
    const seule = () => duo && S.comparer !== 'deux';      // une seule cuve à l'écran : volet ou carte
    const centre = (i) => (seule() || !duo ? [0, 0] : v.centres[i]);
    const tours = (i) => -cuves[i].m.phi / TAU;

    /* ── taille, caméra ── */
    function cadrer() {
      if (!taille.w) return; const g = ctx.marges ? ctx.marges() : { haut: 0, bas: 0 };
      v.cadrer({ l: taille.w, h: taille.h, haut: g.haut * taille.k, bas: (g.bas + (duo && !seule() && taille.hh > taille.l * 1.12 && g.bas > 100 ? 38 : 0)) * taille.k, zoom: S.zoom, cx: S.cx, cy: S.cy, droite: S.droite, duo: duo && !seule() }); sale = true; vif = true;
    }
    function cibles() { C.liberer(garde); garde = null; gardeOk = false; E.forEach((x) => C.liberer(x)); E = [C.cible(taille.w, taille.h, {}), null, null, null, null, null]; C.liberer(couche); couche = null; }
    const E_ = (i) => E[i] || (E[i] = C.cible(taille.w, taille.h, {}));
    function dimension(l, h, dpr) { const t = T.tailler(l, h, dpr, ctx.qualite.echelle); taille = { w: t.w, h: t.h, k: t.k, l, hh: h, dpr }; cibles(); cadrer(); }

    /* ── une image ── */
    const perm = () => cuves.some((c) => c.m.aPermanganate());
    function matiere() {
      const s = cuves.map((c) => c.m.version + ':' + c.m.phi).join('|') + S.comparer + S.volet; if (!sale && s === signature) return false; signature = s; sale = false;
      const p = perm(), fin = S.zoom > 1.4;
      if (!seule()) cuves.forEach((c, i) => c.m.voir([E[0], p ? E_(1) : null], v.lab(null, centre(i)), fin, i > 0));
      else {
        cuves.forEach((c, i) => c.m.voir([E_(2 + 2 * i), p ? E_(3 + 2 * i) : null], v.lab(), fin));
        for (let k = 0; k < (p ? 2 : 1); k++) {
          if (S.comparer === 'volet') C.passe(P.volet, E_(k), { uA: E[2 + k], uB: E[4 + k], uX: voletX() / taille.w });
          else C.passe(P.ecart, E_(k), { uA0: E[2], uA1: p ? E[3] : E[2], uB0: E[4], uB1: p ? E[5] : E[4], uPlan: k, uDeux: p ? 1 : 0, uNuit: S.lumiere === 'noir' ? 1 : 0 });
        }
      }
      return true;
    }
    const voletX = () => v.versEcran(S.volet, 0, SI.verre.ZA)[0];
    const phis = () => (seule() ? [cuves[1].m.phi] : cuves.map((c) => c.m.phi));
    function lentille() {
      const z = loupe.z + 0.02, c = v.versEcran(loupe.x, loupe.y, z), b = v.versEcran(loupe.x + loupe.r, loupe.y, z), h = v.versEcran(loupe.x, loupe.y + loupe.r, z);
      const rx = Math.abs(b[0] - c[0]), ry = Math.abs(h[1] - c[1]), n = Math.min(1024, Math.ceil(rx * 2)), q = v.versPlan(c[0], c[1]), s = loupe.r / S.grossissement;
      let i = 0; if (duo && !seule()) i = proche(q); else if (duo) i = S.comparer === 'volet' && q[0] < S.volet ? 0 : 1;
      if (!L || L.n !== n) { if (L) [L.c0, L.c1, L.im].forEach((x) => C.liberer(x)); L = { n, c0: C.cible(n, n, {}), c1: C.cible(n, n, {}), im: C.cible(n, n, { format: 'rgba8' }) }; }
      const p = perm(), ce = centre(i), lx = q[0] - ce[0], ly = q[1] - ce[1];
      cuves[i].m.voir([L.c0, p ? L.c1 : null], new Float32Array([s, 0, 0, 0, s, 0, lx, ly, 1]), true);
      encresL.dessiner({ c0: L.c0, c1: p ? L.c1 : null, cible: L.im, vue: [0, 0, n, n], lumiere: S.lumiere, bord: 0.35, relief: 0.7, volume: 1.15, ombre: 1.35, decal: S.lumiere === 'atelier' ? [-0.055, 0.070] : [-0.030, 0.046], pas: Math.max(1, n / 260) });
      sirop.bulles({ lumiere: S.lumiere, phis: phis(), loupe: [lx, ly, s, n / 2], cible: L.im, i: seule() ? 0 : i });
      C.passe(P.lentille, null, { uT: L.im, uNuit: S.lumiere === 'noir' ? 1 : 0 }, { melange: 'alpha', vue: [c[0] - rx, taille.h - c[1] - ry, 2 * rx, 2 * ry] });
      v.monture(Object.assign({ lumiere: S.lumiere }, loupe));
    }
    const alignees = () => { if (!duo) return false; const d = (cuves[1].m.phi - cuves[0].m.phi) / TAU; return Math.abs(d - Math.round(d)) < 0.004; };
    function dessiner(tout) {
      const fond = v.fixe(S.lumiere, tout), neuf = matiere(), ph = phis(), nacre = S.regard === 'nacre' && !(seule() && S.comparer === 'ecart');
      if (nacre) { if (!couche) couche = C.cible(taille.w, taille.h, { format: 'rg16f' }); const R = SI.taylor.R1 ** 2; gl.enable(gl.SCISSOR_TEST); v.centres.forEach((c, i) => { if (v.centres.length > 1) { const l = v.paysage; gl.scissor(l && i ? taille.w >> 1 : 0, !l && !i ? taille.h >> 1 : 0, l ? (taille.w >> 1) + 1 : taille.w, l ? taille.h : (taille.h >> 1) + 1); } else gl.scissor(0, 0, taille.w, taille.h); C.passe(P.couche, couche, { uLab: v.lab(null, c), uPhi: ph[i], uK: R / (1 - R) }); }); gl.disable(gl.SCISSOR_TEST); }
      /* rien n'a bougé que les bulles et les reflets : l'image de l'encre est gardée, on ne recalcule pas des millions de pixels pour elle */
      const o = { c0: E[0], c1: E[1] && perm() ? E[1] : null, fond, reflets: true, lumiere: S.lumiere, regard: nacre ? 'nacre' : 'encre', vit: nacre ? couche : null, masque: nacre ? masqueNacre() : null, neuf, relief: 0.8, bord: 0.6, volume: 0.6 }, cle = S.lumiere + S.regard, fixe = !neuf && !v.change && !tout && cle === gardeCle; gardeCle = cle;
      if (!fixe) { encres.dessiner(o); gardeOk = false; }
      else { if (!garde) { garde = C.cible(taille.w, taille.h, { format: 'rgba8', filtre: 'proche' }); gardeOk = false; } if (!gardeOk) { encres.dessiner(Object.assign(o, { cible: garde })); gardeOk = true; } C.passe(P.copie, null, { uT: garde }); }
      sirop.bulles({ lumiere: S.lumiere, phis: ph }); sirop.nappe({ lumiere: S.lumiere, phis: ph, t: tp });
      for (const r of reperes) sirop.repere({ x: r.x, y: r.y, r: r.r, force: r.force == null ? 1 : r.force, centre: centre(r.i || 0), lumiere: S.lumiere });
      if (seule() && S.comparer === 'volet') { const h = v.versEcran(0, 1.09, 0.3), b = v.versEcran(0, -1.09, 0.3); sirop.filet(voletX(), h[1], b[1], S.lumiere); }
      v.ombre({ lumiere: S.lumiere, phis: ph.map((x) => x + DEP) });
      v.objets({ lumiere: S.lumiere, phis: ph.map((x) => x + DEP), plaques: seule() && S.comparer === 'ecart' ? [{ v: ecart == null ? 0 : ecart * 100, unite: '%' }] : seule() ? [{ v: tours(1), unite: '' }] : cuves.map((c, i) => ({ v: tours(i), unite: '' })), bielle: duo && S.couple && alignees() && !seule() });
      if (loupe.active) lentille();
    }
    /* hors de la couronne, la nacre laisse voir le décor */
    let masqueTx = null, cleMasque = '';
    function masqueNacre() {
      const c = [taille.w, taille.h, S.zoom, S.cx, S.cy, S.droite, seule()].join(); if (masqueTx && c === cleMasque) return masqueTx; cleMasque = c; if (!P.masque) P.masque = C.programme(null, FS_MASQUE, 'masque');
      C.liberer(masqueTx); masqueTx = C.cible(taille.w, taille.h, { format: 'rgba8' }); C.versCible(masqueTx); gl.enable(gl.BLEND); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendEquation(gl.MIN); gl.disable(gl.DEPTH_TEST);
      v.centres.forEach((x) => { C.utiliser(P.masque, { uLab: v.lab(null, x) }); C.plein(); }); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); return masqueTx;
    }

    /* ── gestes sur la matière : un dessin va dans toutes les cuves, un dérangement dans une seule ── */
    const poserTous = (o, debut) => { cuves.forEach((c) => { const p = o.slice(); p[1] = c.m.phi; c.K.agir(p, debut); }); };
    const deranger = (i, x, y, dx, dy, R, debut) => { cuves[i].K.agir(['d', cuves[i].m.phi, x, y, dx, dy, R], debut); if (debut) cuves[i].moment = { phi: cuves[i].m.phi, x, y }; };
    const noter = () => cuves.forEach((c) => c.K.repere());
    function partir(quoi) { cuves.forEach((c) => { c.K.partir(quoi); c.cible = c.elan = c.vPhi = 0; c.moment = null; }); reperes = []; cale = null; tEcart = 0; sale = true; }

    /* ── la promenade : l'ouverture, puis une invitation discrète ; elle recommence tant que personne ne touche ── */
    const SUITE = duo
      ? { attente: [2.6, 'aller'], aller: [9, 'geste'], geste: [2.6, 'retour'], retour: [9.5, 'offre'], offre: [30, 'attente'] }
      : { attente: [2.8, 'aller'], aller: [16, 'voile'], voile: [1.8, 'retour'], retour: [14, 'offre'], offre: [26, 'attente'] }, TOURS = duo ? 2 : 4;
    const DEFAIT = [0.08, 0.66];
    function promener(dt) {
      const A = auto, lent = ctx.reduit && (A.phase === 'aller' || A.phase === 'retour') ? 2 : 1; A.t += dt; let c = cuves[0].cible;
      if (A.phase === 'tourner') { const x = borne(A.t / A.duree, 0, 1); cuves.forEach((q, i) => { if (A.i == null || A.i === i) q.cible = q.m.phi = A.de[i] + A.d[i] * doux(x); }); if (x >= 1) { auto = null; if (A.fin) A.fin(); } return; }
      const D = SUITE[A.phase][0] * lent, x = A.t / D;
      if (A.phase === 'attente' || A.phase === 'voile') c = A.phase === 'voile' ? -TAU * TOURS : 0;
      else if (A.phase === 'aller') c = -TAU * TOURS * doux(x);
      else if (A.phase === 'retour') c = -TAU * TOURS * (1 - doux(x));
      else if (A.phase === 'geste') {      // un doigt invisible dérange la deuxième cuve, une fois ; un repère montre où
        c = -TAU * TOURS; const n = 12, k = Math.floor(borne((x - 0.18) / 0.55, 0, 1) * n); reperes = [{ i: 1, x: DEFAIT[0], y: DEFAIT[1], r: 0.32, force: Math.sin(Math.PI * borne(x, 0, 1)) }];
        while ((A.k || 0) < k) { const j = A.k || 0; const b = j * 0.9; deranger(1, DEFAIT[0] + 0.09 * Math.cos(b), DEFAIT[1] + 0.06 * Math.sin(b), 0.10 * Math.cos(b + 2.2), 0.095 * Math.sin(b + 2.2), 0.31, j === 0); A.k = j + 1; }
      } else if (A.phase === 'offre') { const f = (d) => { const y = (A.t - d) / 1.5; return y > 0 && y < 1 ? Math.sin(Math.PI * y) ** 2 : 0; }; c = ctx.reduit ? 0 : -0.13 * (f(3) + f(10)); }
      cuves.forEach((q) => { q.cible = q.m.phi = c; });
      if (x >= 1) {
        const suite = SUITE[A.phase][1]; if (A.phase === 'geste') reperes = [];
        if (A.phase === 'offre') { if (ctx.reduit) { auto = null; return; } if (duo) { cuves[1].K.annuler(); } }
        auto = { t: 0, phase: suite }; if (A.phase === 'retour') cuves.forEach((q) => { q.cible = q.m.phi = 0; });
      }
    }
    function avancer(dt) {
      const av = cuves.map((c) => c.m.phi);
      if (pilote != null) { auto = null; cuves.forEach((c) => { c.cible = c.m.phi = pilote; c.elan = 0; }); }
      else if (auto) promener(dt);
      else {
        if (cale) { cale.t += dt; const x = doux(cale.t / cale.duree), c = cuves[1]; c.cible = c.m.phi = cale.de + (cuves[0].m.phi + cale.n * TAU - cale.de) * x; if (cale.t >= cale.duree) cale = null; }
        cuves.forEach((c, i) => {
          if (cale && i === 1) return; const tenu = prise && !prise.loupe && !prise.volet && (S.couple || prise.i === i || seule());
          if (!tenu) { c.cible += c.elan * dt; c.elan *= Math.exp(-dt / 0.32); if (Math.abs(c.elan) < 0.004) c.elan = 0;
            if (!c.elan && Math.abs(c.cible) < 0.10 && c.cible !== 0) { c.cible *= Math.exp(-dt * 5); if (Math.abs(c.cible) < 2e-4) c.cible = 0; } }      // un cran très doux au départ du dessin
          c.m.phi += (c.cible - c.m.phi) * (1 - Math.exp(-dt / 0.075)); if (Math.abs(c.cible - c.m.phi) < 1e-5) c.m.phi = c.cible;      // la main entraîne, le sirop retient
        });
      }
      let vmax = 0; cuves.forEach((c, i) => { c.vPhi = dt > 0 ? (c.m.phi - av[i]) / dt : 0; vmax = Math.max(vmax, Math.abs(c.vPhi)); });
      const cr = (x) => Math.floor(x / (TAU / 24)), k = cuves.findIndex((c, i) => cr(c.m.phi) !== cr(av[i])); if (k >= 0) ctx.son.jouer('cran', { force: borne(vmax / 5, 0.1, 1), pan: duo && !seule() && v.paysage ? k - 0.5 : 0 });
      if (ctx.son.continu) ctx.son.continu('manivelle', { force: borne(vmax / 5, 0, 1), hauteur: 0.4 });
      let q = null; cuves.forEach((c) => { const x = c.K.revenu(); if (x != null) q = q == null ? x : Math.min(q, x); }); if (q != null && q > 0.35) ctx.emettre('retour', { qualite: borne((q - 0.35) / 0.63, 0, 1) });
      cuves.forEach((c, i) => { c.m.D = (duo && i === 0 ? 0 : S.diffusion) * 1e-6; c.K.avancer(dt, av[i]); });
      if (seule() && S.comparer === 'ecart') { tEcart -= dt; const s = cuves.map((c) => c.m.version + ':' + c.m.phi).join(); if (tEcart <= 0 && s !== ecart0) { ecart0 = s; tEcart = 0.18; const F = 128, lu = cuves.map((c) => { const [a, b] = c.K.grille(F), t = new Float32Array(F * F * 5); for (let i = 0; i < F * F; i++) { t.set(a.subarray(i * 4, i * 4 + 4), i * 5); if (b) t[i * 5 + 4] = b[i * 4]; } return t; }); ecart = 1 - cuves[0].K.ressemblance(lu[0], lu[1]); vif = true; } }
    }
    let ecart0 = '';

    /* ── gestes ── */
    const doigts = new Map(); let pince = null, trait = null, prise = null, attente = null;
    const local = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * taille.w / b.width, (e.clientY - b.top) * taille.h / b.height]; };
    const proche = (q) => { if (!duo || seule()) return seule() ? 1 : 0; const d = v.centres.map((c) => Math.hypot(q[0] - c[0], q[1] - c[1])); return d[0] < d[1] ? 0 : 1; };
    const angle = (p, i) => { const q = v.versPlan(p[0], p[1], SI.verre.Z.centre + 0.1), c = centre(i); return [Math.atan2(q[1] - c[1], q[0] - c[0]), Math.hypot(q[0] - c[0], q[1] - c[1])]; };
    function reprendre() { touche = true; if (auto) { const f = auto.fin; auto = null; if (f) f(); reperes = []; } cuves.forEach((c) => { c.cible = c.m.phi; c.elan = 0; }); }
    const suivi = (i) => (duo && !S.couple ? [cuves[i]] : cuves);
    function bas(e) {
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà parti */ }
      const p = local(e); doigts.set(e.pointerId, p); if (e.cancelable) e.preventDefault(); clearTimeout(attente);
      if (doigts.size === 2) { finTrait(true); prise = null; const [a, b] = [...doigts.values()]; pince = { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], zoom: S.zoom, cx: S.cx, cy: S.cy }; return; }
      if (doigts.size > 2) return;
      reprendre();
      if (loupe.active) { const c = v.versEcran(loupe.x, loupe.y, loupe.z), r = v.versEcran(loupe.x + loupe.r, loupe.y, loupe.z)[0] - c[0]; if (Math.hypot(p[0] - c[0], p[1] - c[1]) < r * 1.15) { const q = v.versPlan(p[0], p[1], loupe.z); prise = { id: e.pointerId, loupe: true, dx: loupe.x - q[0], dy: loupe.y - q[1] }; return; } }
      const q = v.versPlan(p[0], p[1]), i = proche(q), c = centre(i), [a, r] = angle(p, i), x = q[0] - c[0], y = q[1] - c[1], rq = Math.hypot(x, y); actif = i;
      if (seule() && S.comparer === 'volet' && r > 0.415 && (S.outil === 'main' || Math.abs(p[0] - voletX()) < 16 * taille.k)) { prise = { id: e.pointerId, volet: true, dx: S.volet - q[0] }; return; }
      if (r < 0.415 || S.outil === 'main') prise = { id: e.pointerId, i, a, t: e.timeStamp };
      else if (rq < 1.02) { ctx.emettre('geste'); trait = { id: e.pointerId, i, outil: S.outil, p: [x, y], l: [x, y], r: S.goutte * 0.35, premier: true }; }
      if (rq > 0.41 && rq < 1) { const p0 = p, id = e.pointerId; attente = setTimeout(() => requestAnimationFrame(() => setTimeout(() => { const d = doigts.get(id); if (d && doigts.size === 1 && Math.hypot(d[0] - p0[0], d[1] - p0[1]) < 7 * taille.k && !(trait && !trait.premier)) { trait = null; raconter(i, x, y, e); } }, 0)), 560); }
    }
    /* appui long : ce que le sirop a fait ici, et d'où vient cette goutte de liquide */
    function raconter(i, x, y, e) {
      const m = cuves[i].m, r = Math.hypot(x, y), g = m.phi * SI.taylor.w(r), et = Math.abs(m.phi * SI.taylor.dw(r) * r), a = Math.atan2(y, x) - g, t = Math.abs(g) / TAU; reperes = [{ i, x, y, r: 0.026, vie: 6 }];
      if (t > 0.01) reperes.push({ i, x: r * Math.cos(a), y: r * Math.sin(a), r: 0.050, vie: 6 });
      ctx.expliquer(t < 0.01 ? 'Le sirop est à sa place de départ. Tourne la manivelle : près du centre il suivra, au bord il ne bougera presque pas.' : 'Ce point du sirop a fait ' + fr(t, 2) + (t >= 2 ? ' tours' : ' tour') + '. Le grand cercle montre d’où il vient. Ici, une tache a été étirée ' + (et < 2 ? 'un peu' : 'environ ' + Math.round(Math.sqrt(1 + et * et)) + ' fois') + ' : elle n’a pas disparu, elle est devenue trop fine.', e.clientX, e.clientY); vif = true;
    }
    function molette(e) { // souris : le point du sirop sous le pointeur y reste, comme entre deux doigts
      e.preventDefault(); const p = local(e), z = borne(S.zoom * Math.exp(-e.deltaY * 0.0012), 1, 8), f = v.cam.f / S.zoom, o = v.milieu, bx = duo && v.paysage ? 2.4 : 1.1, by = duo && !v.paysage ? 2.4 : 1.1;
      const X = S.cx + (p[0] - o[0]) / (f * S.zoom), Y = S.cy - (p[1] - o[1]) / (f * S.zoom);
      S.cx = borne(X - (p[0] - o[0]) / (f * z), -bx, bx); S.cy = borne(Y + (p[1] - o[1]) / (f * z), -by, by); S.zoom = z; if (z < 1.02) { S.cx *= 0.5; S.cy *= 0.5; } cadrer();
    }
    function bouge(e) {
      if (!doigts.has(e.pointerId)) return; const p = local(e); doigts.set(e.pointerId, p);
      if (pince && doigts.size >= 2) {
        const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mm = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = borne(pince.zoom * d / pince.d, 1, 8), f = v.cam.f / S.zoom, o = v.milieu;
        /* le point du sirop qui était entre les deux doigts y reste */
        const X = pince.cx + (pince.m[0] - o[0]) / (f * pince.zoom), Y = pince.cy - (pince.m[1] - o[1]) / (f * pince.zoom), bx = duo && v.paysage ? 2.4 : 1.1, by = duo && !v.paysage ? 2.4 : 1.1;
        S.cx = borne(X - (mm[0] - o[0]) / (f * z), -bx, bx); S.cy = borne(Y + (mm[1] - o[1]) / (f * z), -by, by); S.zoom = z; if (z < 1.02) { S.cx *= 0.5; S.cy *= 0.5; } cadrer(); return;
      }
      if (prise && prise.id === e.pointerId) {
        if (prise.loupe) { const q = v.versPlan(p[0], p[1], loupe.z), bx = duo && v.paysage ? 2.6 : 1.2, by = duo && !v.paysage ? 2.6 : 1.3; loupe.x = borne(q[0] + prise.dx, -bx, bx); loupe.y = borne(q[1] + prise.dy, -by, by); vif = true; return; }
        if (prise.volet) { S.volet = borne(v.versPlan(p[0], p[1])[0] + prise.dx, -1.05, 1.05); vif = true; return; }
        const [a, r] = angle(p, prise.i); let d = a - prise.a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; prise.a = a; if (r < 0.05) return;
        d = borne(d, -0.9, 0.9); const t = e.timeStamp, dt = Math.max(4, t - prise.t) / 1000; prise.t = t; prise.somme = (prise.somme || 0) + Math.abs(d); if (prise.somme > 0.06) { clearTimeout(attente); }
        suivi(prise.i).forEach((c) => { c.cible += d; c.elan += (borne(d / dt, -14, 14) - c.elan) * 0.35; }); return;
      }
      if (trait && trait.id === e.pointerId) { const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], c = centre(trait.i); for (const x of ev.length ? ev : [e]) { const u = local(x), q = v.versPlan(u[0], u[1]); tracer([q[0] - c[0], q[1] - c[1]]); } }
    }
    function tracer(q) {
      const t = trait; t.l = [t.l[0] + (q[0] - t.l[0]) * 0.55, t.l[1] + (q[1] - t.l[1]) * 0.55]; const d = Math.hypot(t.l[0] - t.p[0], t.l[1] - t.p[1]);
      if (t.outil === 'deranger') { if (d > 0.006) { deranger(t.i, t.p[0], t.p[1], t.l[0] - t.p[0], t.l[1] - t.p[1], Math.max(0.05, S.goutte * 2.2), t.premier); t.premier = false; t.p = t.l; } return; }
      if (d < Math.max(0.004, t.r * 0.25)) return;
      /* plume large tenue à 40° : pleins et déliés selon la direction ; elle maigrit et pâlit quand la main va vite, elle se vide en chemin */
      t.long = (t.long || 0) + d; const bec = Math.abs(Math.sin(Math.atan2(t.l[1] - t.p[1], t.l[0] - t.p[0]) - 0.7)), r = S.goutte * (0.34 + 0.82 * bec) * borne(1.1 - 3.5 * d, 0.7, 1.1), rn = t.r + (r - t.r) * borne(d / S.goutte * 0.6, 0.12, 0.6);
      const q1 = 1.45 * (0.72 + 0.50 * Math.exp(-t.long / 0.9)) * borne(1.15 - 3 * d, 0.75, 1.15) * (1 + 0.5 * Math.exp(-t.long / 0.02));
      poserTous(['s', 0, t.p[0], t.p[1], t.l[0], t.l[1], t.r, rn, S.encre, q1], t.premier); t.premier = false; t.p = t.l; t.r = rn;
    }
    function finTrait(annule) {
      if (!trait) return; const t = trait; trait = null;
      if (!annule && t.premier && t.outil === 'encre') { poserTous(['g', 0, t.p[0], t.p[1], S.goutte * 1.6, S.encre, 1.6], true); ctx.son.jouer('goutte', { force: 0.6, pan: t.p[0], hauteur: 0.5 }); t.premier = false; }
      if (!t.premier) { noter(); ctx.emettre('action'); }
    }
    function haut(e) {
      const annule = e.type === 'pointercancel'; doigts.delete(e.pointerId); clearTimeout(attente);
      if (pince) { if (doigts.size < 2) { pince = null; prise = null; if (S.zoom < 1.04) { S.zoom = 1; S.cx = S.cy = 0; cadrer(); } } return; }
      if (prise && prise.id === e.pointerId) { if (!prise.loupe && !prise.volet && (annule || e.timeStamp - prise.t > 90)) cuves.forEach((c) => { c.elan = 0; }); prise = null; }
      if (trait && trait.id === e.pointerId) finTrait(annule);
    }
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', haut); cv.addEventListener('pointercancel', haut); cv.addEventListener('wheel', molette, { passive: false });

    function coupler(oui) {
      S.couple = !!oui; if (oui && duo) { const d = (cuves[1].m.phi - cuves[0].m.phi) / TAU, n = Math.round(d), e = Math.abs(d - n); if (e > 0.004) cale = { t: 0, duree: 0.5 + e * 3, de: cuves[1].m.phi, n }; else cuves[1].m.phi = cuves[1].cible = cuves[0].m.phi + n * TAU; cuves.forEach((c) => { c.elan = 0; }); }
      vif = true;
    }
    function ecrireMot() {
      const b = N.el('div', 'si-mot', '<p>Écris un mot. Il sera versé dans une cuve claire, à la plume.</p><input type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Ton mot" placeholder="Ton mot" style="width:100%;box-sizing:border-box;font:400 22px var(--v-serif,serif);padding:12px 14px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit"><div class="si-choix" style="margin:14px 0"></div><button type="button" class="si-puce">Verser</button>');
      const champ = b.querySelector('input'), ch = b.querySelector('.si-choix'); champ.value = typeof cuves[0].K.depart === 'object' ? cuves[0].K.depart.mot : '';
      N.ENCRES.forEach((e, i) => { const x = N.el('button', 'si-puce', N.esc(e.nom), { type: 'button', 'aria-pressed': String(i === S.encre) }); x.onclick = () => { S.encre = i; [...ch.children].forEach((y, j) => y.setAttribute('aria-pressed', String(j === i))); }; ch.appendChild(x); });
      const verser = () => { const t = champ.value.trim(); if (!t) return; ctx.fermerFeuille(); reprendre(); partir({ mot: t, encre: S.encre }); ctx.son.jouer('goutte', { force: 0.7, pan: 0, hauteur: 0.4 }); ctx.emettre('neuf'); };
      b.querySelector(':scope > button').onclick = verser; champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') verser(); }); ctx.feuille('Ton mot', b); setTimeout(() => champ.focus(), 60);
    }
    /* revoir le moment où on a dérangé : les manivelles y retournent, un repère entoure l'endroit */
    function revoir() {
      const c = cuves[1] && cuves[1].moment; if (!c) { ctx.toast('Dérange d’abord l’encre de l’une des cuves.'); return; }
      reprendre(); S.couple = true; const de = cuves.map((x) => x.m.phi), d = cuves.map((x) => c.phi - x.m.phi); auto = { phase: 'tourner', t: 0, de, d, duree: 1 + Math.abs(d[1]) / 3.5 }; auto.fin = () => { reperes = [0, 1].map((i) => ({ i, x: c.x, y: c.y, r: 0.13, vie: 5 })); };
    }

    let gardien = null; if (window.SOCLE && SOCLE.gardeGL) gardien = SOCLE.gardeGL(cv, { perdu() {}, restaure() { E = []; garde = null; couche = L = masqueTx = null; programmes(); v.restaurerContexte(); sirop.restaurerContexte(); cuves.forEach((c) => c.K.restaurerContexte()); if (taille.w) { cibles(); cadrer(); } } });

    const id = duo ? 'deux-lettres' : 'lettre';
    const I = {
      moteur: cuves[0].m, verre: v, cuves,
      taille: dimension,
      image(t, dt) {
        if (C.perdu || !taille.w) return; dt = Math.min(dt, 0.5);      // la manivelle suit l'horloge, même si l'écran traîne
        if (!pause || prise) avancer(dt);
        if (!pause && !ctx.reduit) tp += dt;
        if (reperes.length && !auto) { reperes = reperes.filter((r) => (r.vie -= dt) > 0); reperes.forEach((r) => { r.force = Math.min(1, r.vie); }); vif = true; }
        const s = cuves.map((c) => c.m.version + ':' + c.m.phi).join('|') + S.comparer + S.volet, bougeSirop = !eco && tp - dernier > 0.045;      // au repos, le sirop vit à une vingtaine d'images par seconde
        if (sale || vif || s !== signature || !v.pret() || bougeSirop) { dernier = tp; vif = false; dessiner(false); if (v.neuf) { v.neuf = false; vif = true; } }
      },
      pause(oui) { pause = !!oui; if (pause) cuves.forEach((c) => { c.elan = 0; }); }, enPause: () => pause,
      /* le spectacle tient la manivelle (angle en radians, negatif : sens de l'aller) ; null la rend */
      piloter(phi, zoom) {
        pilote = phi == null ? null : phi; if (pilote != null) { touche = true; pause = false; }
        if (zoom != null && Math.abs(zoom - S.zoom) > 0.002) { S.zoom = zoom; cadrer(); }      // la caméra du spectacle s'approche
      },
      regler(cle, x) {
        if (cle === 'lumiere' && !['blanc', 'noir', 'atelier'].includes(x)) return; if (cle === 'revoir') { if (x) revoir(); return; } if (!(cle in S)) return;
        if (cle === 'couple') { reprendre(); coupler(x); } else S[cle] = x; vif = true; if (cle === 'lumiere' && seule()) sale = true;
        if (cle === 'droite') cadrer(); if (cle === 'comparer') { S.zoom = 1; S.cx = S.cy = 0; ecart0 = ''; tEcart = 0; reperes = []; cadrer(); if (x === 'ecart') ctx.toast(S.lumiere === 'noir' ? 'Rouge : en trop dans la deuxième cuve. Bleu : ce qui lui manque.' : 'Orange : en trop dans la deuxième cuve. Bleu : ce qui lui manque. Gris : pareil.'); }
      },
      reglages: () => [
        { cle: 'regard', nom: 'Regard', type: 'choix', valeur: S.regard, options: [{ id: 'encre', nom: 'Encres' }, { id: 'nacre', nom: 'Paillettes nacrées' }], groupe: 'matiere' },
        duo && { cle: 'comparer', nom: 'Comparer', type: 'choix', valeur: S.comparer, options: [{ id: 'deux', nom: 'Les deux cuves' }, { id: 'volet', nom: 'Volet' }, { id: 'ecart', nom: 'Carte d’écart' }], groupe: 'matiere' },
        duo && { cle: 'couple', nom: 'Manivelles couplées', type: 'bascule', valeur: S.couple, groupe: 'loi' },
        { cle: 'encre', nom: 'Encre', type: 'choix', valeur: S.encre, options: N.ENCRES.map((e, i) => ({ id: i, nom: e.nom })), groupe: 'outil' },
        { cle: 'goutte', nom: 'Largeur de la plume', type: 'curseur', min: 0.012, max: 0.09, pas: 0.002, valeur: S.goutte, groupe: 'outil' },
        { cle: 'grossissement', nom: 'Grossissement de la loupe', type: 'curseur', min: 2, max: 12, pas: 0.5, valeur: S.grossissement, unite: '×', groupe: 'outil' },
        { cle: 'diffusion', nom: duo ? 'Diffusion dans la deuxième cuve' : 'Diffusion de l’encre', type: 'curseur', min: 0, max: 20, pas: 0.1, valeur: S.diffusion, groupe: 'loi' },
        duo && { cle: 'revoir', nom: 'Revoir le moment où j’ai dérangé', type: 'bascule', valeur: false, groupe: 'matiere' },
        { cle: 'droite', nom: 'Vue droite, sans perspective', type: 'bascule', valeur: S.droite, groupe: 'avance' },
      ].filter(Boolean),
      prereglages: () => DEPARTS.map((d) => { const o = Object.assign({}, d); if (d.id !== 'vide' && d.id !== 'mot') Object.defineProperty(o, 'vignette', { enumerable: true, get: () => SI.plume.vignette(d.id, 96) }); return o; }),
      appliquer(x) { if (x === 'mot') { ecrireMot(); return; } if (DEPARTS.some((d) => d.id === x)) { reprendre(); partir(x); ctx.emettre('neuf'); } },
      outils: () => [
        { id: 'main', nom: 'Tourner', icone: IC('<circle cx="12" cy="12" r="8"/><path d="M12 12h6"/><circle cx="18.500" cy="12" r="2.200" fill="currentColor"/>'), actif: S.outil === 'main' },
        { id: 'encre', nom: 'Encre', icone: IC('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>'), actif: S.outil === 'encre' },
        { id: 'deranger', nom: 'Déranger', icone: IC('<path d="M3 9c4-4 6 4 10 0s5-2 8 0M3 16c4-4 6 4 10 0s5-2 8 0"/>'), actif: S.outil === 'deranger' },
        !duo && { id: 'loupe', nom: 'Loupe', icone: IC('<circle cx="10" cy="10" r="6.500"/><path d="M15 15l6 6"/>'), actif: loupe.active },
        duo && { id: 'comparer', nom: S.comparer === 'deux' ? 'Comparer' : S.comparer === 'volet' ? 'Volet' : 'Écart', icone: IC('<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'), actif: S.comparer !== 'deux' },
        false && { id: 'coupler', nom: S.couple ? 'Couplées' : 'Libres', icone: IC('<circle cx="5" cy="12" r="3"/><circle cx="19" cy="12" r="3"/>' + (S.couple ? '<path d="M8 12h8"/>' : '<path d="M8 12h2M14 12h2"/>')), actif: S.couple },
        !duo && { id: 'mot', nom: 'Ton mot', icone: IC('<path d="M4 20c6-1 12-7 15-15-8 2-13 8-13 13"/><path d="M4 20l5-5"/>'), actif: false },
      ].filter(Boolean),
      outil(x) {
        if (x === 'loupe') { loupe.active = !loupe.active; if (loupe.active && duo && !seule()) { loupe.x = v.centres[1][0] + 0.1; loupe.y = v.centres[1][1] + 0.62; } else if (loupe.active && (Math.abs(loupe.x) > 1.1 || Math.abs(loupe.y) > 1.1)) { loupe.x = 0.02; loupe.y = 0.7; } }
        else if (x === 'comparer') I.regler('comparer', { deux: 'volet', volet: 'ecart', ecart: 'deux' }[S.comparer]);
        else if (x === 'coupler') I.regler('couple', !S.couple); else if (x === 'revoir') revoir(); else if (x === 'mot') ecrireMot(); else if (['main', 'encre', 'deranger'].includes(x)) S.outil = x;
        vif = true; ctx.emettre('reglages');
      },
      annuler() {      // le dernier geste : dans les deux cuves si c'est de l'encre, dans une seule si c'est un dérangement
        const der = cuves.map((c) => { for (let i = c.K.journal.length - 1; i >= 0; i--) if (c.K.journal[i].debut) return c.K.journal[i]; return null; });
        if (!der.some(Boolean)) return false; let r = false;
        if (duo && (der[0] && der[0][0] === 'd' || der[1] && der[1][0] === 'd')) { const i = der[1] && der[1][0] === 'd' ? 1 : 0; r = cuves[i].K.annuler(); } else cuves.forEach((c) => { r = c.K.annuler() || r; });
        sale = true; return r;
      },
      remettre() { reprendre(); partir(cuves[0].K.depart); },
      etat: () => ({ v: 1, banc: id, cuves: cuves.map((c) => Object.assign(c.K.etat(), { moment: c.moment || null })), S: Object.assign({}, S), loupe: Object.assign({}, loupe) }),
      restaurer(e) {
        if (!e) return; auto = null; touche = true; reperes = []; cale = null; Object.assign(S, e.S || {}); Object.assign(loupe, e.loupe || {});
        const L2 = e.cuves || (e.journal ? [e] : null); if (L2) cuves.forEach((c, i) => { const x = L2[Math.min(i, L2.length - 1)]; c.K.restaurer(x); c.cible = c.m.phi; c.elan = 0; c.moment = x.moment || null; }); ecart0 = ''; cadrer();
      },
      champ: (o) => cuves[duo ? actif : 0].K.champ(o && o.largeur, cuves[duo ? actif : 0].vPhi, tp),
      champDiffere: (o) => cuves[duo ? actif : 0].K.champDiffere(o && o.largeur, cuves[duo ? actif : 0].vPhi, tp),
      jouer(a) {
        touche = true; const p = () => { const X = a.x * 2 - 1, Y = 1 - a.y * 2, r = Math.hypot(X, Y) || 1, q = borne(r, 0.45, 0.95) / r; return [X * q, Y * q]; };
        if (a.type === 'tourner') { auto = { phase: 'tourner', t: 0, de: cuves.map((c) => c.m.phi), d: cuves.map(() => -a.tours * TAU), duree: a.duree || 8 }; }
        else if (a.type === 'goutte') { const q = p(); poserTous(['g', 0, q[0], q[1], 0.03 + 0.10 * (a.taille == null ? 0.5 : a.taille), a.encre || 0, 1.6], true); noter(); }
        else if (a.type === 'perturber' || a.type === 'remuer') { const q = p(); deranger(nb - 1, q[0], q[1], (a.dx || 0.03) * 2, -(a.dy || 0) * 2, 0.12, true); }
        else if (a.type === 'mot') partir({ mot: a.texte, encre: a.encre == null ? 3 : a.encre });
      },
      titre: () => { const d = cuves[0].K.depart, t = Math.abs(tours(duo ? actif : 0)); return (typeof d === 'object' ? '« ' + d.mot + ' »' : (DEPARTS.find((x) => x.id === d) || DEPARTS[0]).nom) + (duo ? (actif ? ', cuve dérangée' : ', cuve témoin') : '') + (t < 0.02 ? ', au départ' : ', après ' + fr(t, 2) + (t >= 2 ? ' tours' : ' tour')); },
      actif(oui) { if (oui) { vif = true; ecart0 = ''; } else { prise = trait = pince = null; doigts.clear(); clearTimeout(attente); cuves.forEach((c) => { c.elan = 0; }); } },
      async photo(largeur) {
        const w0 = taille, k = Math.min(largeur / taille.w, 4096 / Math.max(taille.w, taille.h)), w = Math.round(taille.w * k), h = Math.round(taille.h * k); cv.width = w; cv.height = h; taille = Object.assign({}, taille, { w, h, k: taille.k * k });
        cibles(); cadrer(); dessiner(true); const s = document.createElement('canvas'); s.width = w; s.height = h; s.getContext('2d').drawImage(cv, 0, 0);
        dimension(w0.l, w0.hh, w0.dpr); dessiner(false); return s;
      },
      detruire() { clearTimeout(attente); cuves.forEach((c) => c.K.detruire()); v.detruire(); sirop.detruire(); encres.detruire(); encresL.detruire(); cv.remove(); if (gardien) gardien.detruire(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
      essai: { temps(s) { for (let i = 0; i < s * 20; i++) avancer(0.05); vif = true; }, aller(ph, i) { auto = null; reperes = []; cuves.forEach((c, k) => { if (i == null || i === k) { c.m.phi = c.cible = ph; c.elan = 0; } }); sale = true; }, loupe, S, cadrer, finir() { dessiner(true); }, get auto() { return auto; }, get ecart() { return ecart; } },
    };
    partir(duo ? 'reviens' : 'souviens');
    return I;
  }

  /* tout ce que la couronne compile (mêmes textes), pour le préparer sans attendre */
  const programmes = (duo) => [...SI.taylor.programmes(), ...SI.verre.programmes(), ...SI.sirop.programmes(), ...SI.encres.programmes(),
    [null, FS_LENTILLE, 'lentille'], [null, FS_REPRISE, 'copie'], [null, FS_COUCHE, 'nacre'], [null, FS_MASQUE, 'masque'], ...(duo ? [[null, FS_ECART, 'écart'], [null, FS_VOLET, 'volet']] : [])];
  SI.couronne = { programmes, creer, DEPARTS };
  SI.bancs.lettre = { programmes: () => programmes(false), toile: { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' }, id: 'lettre', nom: 'La lettre dans le sirop', phrase: 'Un dessin d’encre entre deux cylindres : tourne, il se défait ; reviens, il renaît.', creer: (hote, ctx) => creer(hote, ctx, false) };
})(window.SI);
