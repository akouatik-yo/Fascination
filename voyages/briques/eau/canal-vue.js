/*
 * L'Eau — le bassin vu de profil (agent D). Global `CANAL_VUE`. Script classique, Canvas 2D, aucune dépendance.
 *
 * Un long canal de laboratoire derrière une vitre : documentaire d'abord (belle eau, lumière dans l'eau, béton de la coupe,
 * règle graduée), les instruments en couches par-dessus (canal-instruments.js). Le canal fait 100 m : la vue suit l'onde,
 * une mini-carte montre tout le canal et l'enveloppe des vagues.
 *
 *   const V = CANAL_VUE.creer(canvas, { fond: FOND (ny = 1), niveau: 0, decor?: Image });
 *   V.dessiner(champs, t, dt, fenetre?)   // à chaque image ; champs : { nx, dx, b, h, ecume?, deferle?, u? } (Float32/64Array, bassin 1D) ;
 *                                  fenetre : H.etatFenetre() (particules d'A, CONTRAT § 2 ter) — ou champs.fenetre
 *   Rendu de l'eau : WebGL 2 par la brique `gl` quand elle est chargée (agent B, voir FS_EAU), sinon la peinture 2D ci-dessous.
 *   V.regler({ suivi: true|false, fenetre: 18 (m), centre: x, exag: 'auto'|1..4, res: 0.5 (0,35 à 1 : définition de l'eau) })
 *   V.repere                      // { x2px, z2px, px2x, px2z, x0, x1, z0, z1, sx, sz, rect } : pour les couches
 *   V.couches.push(fn(ctx, V.repere, champs, t))   // couche d'instruments, dessinée après la vitre
 *   V.surToucher(fn(x, z, evt))   // toucher dans l'eau (pose d'une sonde)   V.surCarte(fn(x))
 *   V.redimensionner()  V.detruire()
 *
 * La physique n'est pas ici : la vue lit la surface (b + h) du noyau. Le rendu de l'eau est celui d'un coup d'œil de côté :
 * lumière du soleil qui descend (Beer-Lambert : le rouge disparaît d'abord), rais qui suivent les lentilles de la surface
 * (focalisation ∝ 1 − h·∂²η/∂x²), caustiques sur le fond vu en plongée légère, écume et bulles là où le noyau dit « déferle ».
 * Honnêteté : l'échelle verticale est amplifiée au besoin (affichée en bas à gauche, « hauteurs ×N »).
 */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  // bruit de valeur déterministe (pas d'aléa visible d'une image à l'autre)
  function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function bruit(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(i, j), hash(i + 1, j), sx), lerp(hash(i, j + 1), hash(i + 1, j + 1), sx), sy); }

  // Absorption de l'eau pure (m⁻¹) pour R, V, B : ordre de grandeur d'après Pope et Fry (1997) à 620, 550, 450 nm.
  const KD = [0.28, 0.064, 0.011];
  const SOLEIL_PENTE = 0.35;                       // tan de l'angle du faisceau réfracté avec la verticale

  /* ─── Rendu de l'eau en WebGL (agent B) : l'eau vue de côté à travers la vitre ───
     Par pixel : la surface du canal 1D (ou, dans la fenêtre de particules d'A, la surface lisse reconstruite depuis la
     densité : isoligne ≈ 2 particules par case, lèvre qui surplombe et poche d'air comprises) ; l'eau traversée sur la
     largeur du canal (1 m) assombrit et teinte le hall vu derrière ; la lumière des plafonniers descend en s'éteignant
     (rouge d'abord, Pope et Fry) et se concentre en rais sous les creux de la surface ; caustiques sur le béton ; ménisque
     brillant et réflexion totale sous la surface ; écume et eau aérée là où le noyau dit « déferle » et là où la densité
     des particules baisse (bulles) ; embruns et bulles de la fenêtre dessinés en 2D par-dessus.
     Repli : la peinture 2D d'origine (D) si WebGL 2 manque. */
  const FS_EAU = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uCol, uCol2, uDens, uAir, uDecor;
uniform vec4 uVue;      // x0, x1, z0, z1 (m)
uniform vec4 uFen;      // x0, z0, cellule, active
uniform vec2 uFenN, uPx; // cases de la fenêtre ; taille d'un pixel (m) en x et z
uniform float uT, uDecorOK, uExag, uFinX;   // uFinX : abscisse du mur du bout du canal (m)
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vb(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
const vec3 KD = vec3(.30, .066, .022);   // m⁻¹ : absorption (Pope et Fry) avec un peu de diffusion d'eau de bassin
// la cavité d'air vue à travers la vitre : la voûte mince laisse descendre une lumière d'aigue-marine, le ventre renvoie un croissant clair,
// le mur d'eau du fond luit ; jamais un trou noir (l'air y est éclairé de partout par l'eau qui l'entoure)
vec3 cavite(float pc, vec2 gp, vec3 Ez){
  vec2 n = gp / (length(gp) + 1e-4);
  float ourlet = 1. - smoothstep(.55, 1., pc), bas = ourlet * max(0., n.y), haut = ourlet * max(0., -n.y);
  vec3 c = mix(vec3(.30, .62, .64), vec3(.42, .74, .74), pc) * (Ez * .55 + .3);
  return c * (1. - .35 * haut) + vec3(.75, .9, .9) * bas * .55;
}
void main(){
  float x = mix(uVue.x, uVue.y, vUv.x), z = mix(uVue.z, uVue.w, vUv.y);
  vec4 cl = texture(uCol, vec2(vUv.x, .5)), c2 = texture(uCol2, vec2(vUv.x, .5));
  float eta = cl.r, bed = cl.g;
  // part d'eau du pixel (bord adouci d'un pixel)
  float w = clamp((eta - z) / uPx.y + .5, 0., 1.);
  float aere = 0., poche = 0., nuage = 0.; vec2 gp = vec2(0.);
  if (uFen.w > .003){
    vec2 q = (vec2(x, z) - uFen.xy) / (uFen.z * uFenN);
    if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && z > bed){
      float d = texture(uDens, q).r;
      // au bout du canal, la nappe qui frappe le mur ne monte pas en jet ; près des bords de la fenêtre (les particules s'y
      // entassent contre la paroi) : on revient en douceur à la surface du canal 1D ; uFen.w < 1 : la fenêtre se referme, fondu
      float bordX = smoothstep(0., .04, q.x) * smoothstep(.985, .93, q.x) * (1. - smoothstep(uFinX - 1.2, uFinX - .3, x)) * uFen.w;
      // l'isoligne ~2 particules par case (densité rapportée à la part de case au-dessus du fond), adoucie sur un pixel
      float fw = max(fwidth(d), .05);
      float wf = smoothstep(2. - fw, 2. + fw, d);
      vec3 ab = texture(uAir, q).rgb;
      nuage = ab.g; gp = vec2(dFdx(ab.r), dFdy(ab.r));
      // la cavité : l'air enfermé sous la surface (tout ce que l'air libre n'atteint pas), ronde et adoucie
      poche = ab.r * (1. - smoothstep(1.4, 2.4, d)) * bordX;
      // la nappe plus mince qu'une case : son épaisseur vraie, colonne par colonne (sinon l'isoligne la perd)
      float mince = clamp((bed + c2.b - z) / uPx.y + .5, 0., 1.) * c2.a;
      w = mix(w, max(wf, mince), bordX);
      aere = smoothstep(2.6, 1.6, d) * smoothstep(.7, 1.3, d) * bordX * (1. - c2.a * step(z, bed + c2.b)) * (1. - smoothstep(.02, .2, ab.r));   // eau mêlée d'air (densité nettement basse, pas le bruit des particules)
      nuage *= bordX;
    }
  }
  vec3 fond = uDecorOK > .5 ? textureLod(uDecor, vec2(vUv.x, 1. - vUv.y), 3.).rgb : vec3(.06, .09, .12);
  fond = fond * fond * .55;   // le hall sombre, en lumière linéaire
  vec3 col; float a = 0.;
  if (z < bed - .01){
    // coupe de béton : gris chaud, grain, joints tous les 5 m, assombri vers le bas
    float n1 = vb(vec2(x, z) * 9.) * .6 + vb(vec2(x, z) * 31.) * .4;
    float joint = abs(mod(x + 2.5, 5.) - 2.5) < .02 ? .55 : 1.;
    float v = (.30 + .14 * n1) * joint * (1. - clamp((bed - z) * .05, 0., .45));
    col = vec3(v * .98, v * .96, v * .93); col *= col; a = 1.;
    if (z > bed - .06) col *= .5;
  } else if (w > .002){
    float dd = max(0., eta - z);
    // la lumière d'en haut, qui s'éteint avec la profondeur ; rais inclinés lus dans la lentille de la surface, plus haut dans le faisceau
    float lens = texture(uCol2, vec2(vUv.x - .35 * dd / (uVue.y - uVue.x), .5)).r;
    vec3 Ez = vec3(1.05, 1.0, .95) * exp(-KD * dd * 1.4);
    float rais = (lens - 1.) * exp(-.18 * dd) * .6 * (1. - aere) * (1. - smoothstep(.1, .5, cl.b + cl.a)) * (1. - step(.003, uFen.w) * .85);
    // l'eau traversée sur 1 m de largeur : le hall derrière, teinté ; la lumière diffusée vers l'œil, turquoise puis bleue
    vec2 dec = vec2(c2.g * .02 * exp(-dd * 2.), 0.);
    vec3 bg = uDecorOK > .5 ? textureLod(uDecor, vec2(vUv.x, 1. - vUv.y) + dec, 5.5).rgb : vec3(.06, .09, .12);
    bg = bg * bg * .55;
    vec3 Tw = exp(-KD * 3. - .45);   // 1,5 m d'eau de bassin entre la vitre et le mur du fond : le hall s'y devine à peine
    vec3 diff = vec3(.05, .46, .56) * .55;
    col = bg * Tw + diff * Ez * (.8 + .25 * lens + rais) * (1. - Tw) * 1.6 * mix(1., .55, smoothstep(0., 3., dd)) + vec3(.004, .02, .035);
    // le fond vu en plongée légère : bande de béton clair éclairée par les caustiques
    float dBed = z - bed, dprof = max(.05, eta - bed), bande = min(.28, .4 * dprof);   // sur une nappe mince, la bande claire du fond ne prend pas toute l'eau
    if (dBed < bande){
      float ca = pow(clamp(texture(uCol2, vec2(vUv.x - .35 * dprof / (uVue.y - uVue.x), .5)).r, .2, 1.6), 2.) * smoothstep(.02, .15, dprof);
      vec3 sol = vec3(.30, .30, .29) * exp(-KD * dprof * 1.6) * ca * (.9 + .2 * vb(vec2(x * 14., 3.)));
      col = mix(col, sol + col * .2, (1. - dBed / bande) * .9);
    }
    // réflexion totale sous la surface : un liseré clair (dans le canal 1D ; dans la fenêtre, le bord de la masse)
    float bord = uFen.w > .003 ? (1. - abs(w - .5) * 2.) * smoothstep(.04, .15, eta - bed) : 0.;   // pas de liseré sur la nappe mince (il en faisait un pavé blanc)
    col += vec3(.16, .24, .28) * exp(-dd / .04) * step(dd, .3) + vec3(.5, .6, .65) * bord * .5;
    // écume et eau aérée : le déferlement du noyau (près de la surface), la masse mêlée d'air de la fenêtre, le bord de la poche
    float f = cl.b, df = cl.a;
    float nz = vb(vec2(x * 16. + uT * .8, z * 16.)) * .6 + vb(vec2(x * 40., z * 40. - uT)) * .4;
    float wv = clamp((f * 1.4 + df * .7) * exp(-dd / (.18 + .5 * f)) * (.35 + nz * 1.1), 0., .95);
    wv = max(wv, aere * (.55 + .5 * nz));
    // le nuage de bulles : laiteux, teinté par l'eau, qui s'éteint en montant
    wv = max(wv, smoothstep(.05, .8, nuage) * .6);
    col = mix(col, vec3(.80, .89, .91) * (Ez * .7 + .3), wv);
    col = mix(col, cavite(poche, gp, Ez), max(smoothstep(.3, .6, poche), (1. - w) * smoothstep(.02, .3, poche)));
    a = clamp(w + smoothstep(.02, .3, poche), 0., 1.);   // pas de fil sombre entre l'eau et la cavité
    col *= a;
  } else if (poche > .02){
    // la cavité, hors de la masse reconstruite
    a = smoothstep(.02, .3, poche); col = cavite(poche, gp, vec3(1.) * exp(-.2 * max(0., eta - z))) * a;
  }
  // tirage simple (épaule) et retour en sRGB
  col = col / (1. + col * .6);
  o = vec4(sqrt(max(col, 0.)), a);
}`;

  // flou binomial 5 × 5 séparable (1 4 6 4 1), bords repliés
  function flou5(src, tmp, dst, nx, nz) {
    const K = [1, 4, 6, 4, 1];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0, w = 0; for (let a = -2; a <= 2; a++) { const ii = i + a; if (ii < 0 || ii >= nx) continue; s += src[j * nx + ii] * K[a + 2]; w += K[a + 2]; } tmp[j * nx + i] = s / w; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0, w = 0; for (let b = -2; b <= 2; b++) { const jj = j + b; if (jj < 0 || jj >= nz) continue; s += tmp[jj * nx + i] * K[b + 2]; w += K[b + 2]; } dst[j * nx + i] = s / w; }
  }
  function creer(canvas, cfg) {
    cfg = cfg || {};
    const ctx = canvas.getContext('2d');
    const eau = document.createElement('canvas'), ectx = eau.getContext('2d');   // eau à définition réduite
    let dpr = 1, W = 300, H = 200, cw = 0, ch = 0, img = null;
    const S = { suivi: true, fenetre: cfg.fenetre || 18, centre: 0, exag: 'auto', res: cfg.res || 0.5, exagCourant: 1, zhaut: 1.5, zbas: -3, carte: true, reglage: true };
    const surToucherFns = [], surCarteFns = [];
    const couches = [];
    let fond = cfg.fond, niveau = cfg.niveau || 0, env = null, lisse = null, tPrec = 0, dtPrec = 0.016, derniersChamps = null, vitreReflet = null, fondHall = null;
    const decor = cfg.decor || null;
    let G = null, Gessaye = false, fenetre = null;   // rendu GL de l'eau (B) ; dernière fenêtre de particules

    function redimensionner() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(200, Math.round(r.width || canvas.width)); H = Math.max(160, Math.round(r.height || canvas.height));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cw = Math.max(80, Math.round(W * S.res)); ch = Math.max(60, Math.round(H * S.res));
      eau.width = cw; eau.height = ch; img = ectx.createImageData(cw, ch);
      fondHall = null; vitreReflet = null;
    }

    // ─── géométrie de la vue ───
    const rep = { x0: 0, x1: 20, z0: -3, z1: 2, sx: 20, sz: 20, rect: { x: 0, y: 0, w: 100, h: 100 }, x2px: null, z2px: null, px2x: null, px2z: null, exag: 1 };
    rep.x2px = (x) => rep.rect.x + (x - rep.x0) * rep.sx;
    rep.z2px = (z) => rep.rect.y + (rep.z1 - z) * rep.sz;
    rep.px2x = (p) => rep.x0 + (p - rep.rect.x) / rep.sx;
    rep.px2z = (p) => rep.z1 - (p - rep.rect.y) / rep.sz;

    function surface(c, x) {                         // surface libre en x (m), le fond si la case est sèche
      const f = x / c.dx - 0.5, i = clamp(Math.floor(f), 0, c.nx - 2), t = clamp(f - i, 0, 1);
      const s0 = c.h[i] > 1e-3 ? c.b[i] + c.h[i] : c.b[i], s1 = c.h[i + 1] > 1e-3 ? c.b[i + 1] + c.h[i + 1] : c.b[i + 1];
      return lerp(s0, s1, t);
    }
    function lit(arr, x, dx, n) { const f = x / dx - 0.5, i = clamp(Math.floor(f), 0, n - 2), t = clamp(f - i, 0, 1); return lerp(arr[i], arr[i + 1], t); }

    function cadrage(c, dt) {
      const L = c.nx * c.dx;
      // enveloppe des vagues pour la mini-carte
      if (!env || env.length !== c.nx) { env = new Float32Array(c.nx); lisse = { x: L * 0.25, zh: 1.5, zb: -3 }; }
      for (let i = 0; i < c.nx; i++) {
        const e = c.h[i] > 1e-3 ? Math.abs(c.b[i] + c.h[i] - niveau) : 0;
        env[i] = Math.max(env[i] * Math.pow(0.97, dt * 60), e);
      }
      // suivi : la crête la plus haute, glissée sans à-coup (vitesse limitée), sinon on garde la place
      let cible = S.centre;
      if (S.suivi) {
        let best = 0.03, xb = -1;
        for (let i = 1; i < c.nx - 1; i++) { if (c.h[i] <= 1e-3) continue; const e = c.b[i] + c.h[i] - niveau; if (e > best) { best = e; xb = (i + 0.5) * c.dx; } }
        cible = xb >= 0 ? xb : (lisse.xcible != null ? lisse.xcible : L * 0.25);
        lisse.xcible = cible;
      }
      lisse.x = lerp(lisse.x, cible, 1 - Math.exp(-dt * 1.6));
      S.centre = S.suivi ? lisse.x : S.centre;
      const fen = clamp(S.fenetre, 3, L);
      let x0 = (S.suivi ? lisse.x : S.centre) - fen * 0.42, x1 = x0 + fen;
      if (x0 < -1.2) { x1 += -1.2 - x0; x0 = -1.2; }
      if (x1 > L + 1.2) { x0 -= x1 - L - 1.2; x1 = L + 1.2; }
      // verticale : du fond le plus bas visible à la crête la plus haute, avec de l'air au-dessus
      let zb = 1e9, zh = -1e9;
      for (let x = Math.max(0, x0); x <= Math.min(L, x1); x += c.dx * 2) { const i = clamp(Math.floor(x / c.dx), 0, c.nx - 1); zb = Math.min(zb, c.b[i]); zh = Math.max(zh, c.h[i] > 1e-3 ? c.b[i] + c.h[i] : c.b[i]); }
      if (zb > 1e8) { zb = -3; zh = niveau + 0.5; }
      zh = Math.max(zh, niveau + 0.35) + 0.35;
      zb = Math.min(zb, niveau - 0.5) - 0.35;
      lisse.zh = lerp(lisse.zh, zh, 1 - Math.exp(-dt * 1.5)); lisse.zb = lerp(lisse.zb, zb, 1 - Math.exp(-dt * 1.5));
      return { x0, x1, zh: lisse.zh, zb: lisse.zb };
    }

    function viser(c, dt) {
      const g = cadrage(c, dt);
      const mapH = S.carte ? Math.round(Math.max(44, H * 0.1)) + 8 : 0, bas = 22, haut = mapH + 10;
      const r = { x: 0, y: haut, w: W, h: H - haut - bas };
      const sxm = r.w / (g.x1 - g.x0);
      let exag = S.exag === 'auto' ? clamp((r.h / (g.zh - g.zb)) / sxm, 1, 3.2) : clamp(+S.exag || 1, 1, 6);
      // si l'exagération ne remplit pas, on garde la hauteur utile centrée sur le niveau de l'eau
      const szm = sxm * exag, span = r.h / szm, cen = (g.zh + g.zb) / 2;
      let z1 = cen + span / 2;
      if (z1 < g.zh) z1 = g.zh;                                           // jamais couper la crête
      rep.x0 = g.x0; rep.x1 = g.x1; rep.z1 = z1; rep.z0 = z1 - span; rep.sx = sxm; rep.sz = szm; rep.rect = r; rep.exag = exag; S.exagCourant = exag;
      rep.mapH = mapH;
    }

    // ─── fond de salle : un hall sombre, lumières douces hors foyer (documentaire) ───
    function dessinerHall() {
      if (!fondHall) {
        const o = document.createElement('canvas'); o.width = Math.round(W * dpr); o.height = Math.round(H * dpr);
        const g = o.getContext('2d'); g.scale(dpr, dpr);
        const grd = g.createLinearGradient(0, 0, 0, H);
        grd.addColorStop(0, '#0d1620'); grd.addColorStop(0.55, '#16232f'); grd.addColorStop(1, '#0a1016');
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
        if (decor && decor.complete && decor.naturalWidth) {
          g.globalAlpha = 0.45; g.filter = 'blur(6px) brightness(0.5)';
          const k = Math.max(W / decor.naturalWidth, H / decor.naturalHeight); g.drawImage(decor, (W - decor.naturalWidth * k) / 2, (H - decor.naturalHeight * k) / 2, decor.naturalWidth * k, decor.naturalHeight * k);
          g.filter = 'none'; g.globalAlpha = 1;
        }
        // plafonniers hors foyer (disques doux, déterministes)
        for (let i = 0; i < 9; i++) {
          const x = (0.06 + 0.115 * i + hash(i, 3) * 0.04) * W, y = (0.08 + hash(i, 7) * 0.16) * H, r = (0.025 + hash(i, 9) * 0.03) * W;
          const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(210,235,255,0.20)'); rg.addColorStop(1, 'rgba(210,235,255,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
        fondHall = o;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fondHall, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ─── l'eau et la coupe de béton, pixel par pixel à définition réduite ───
    function dessinerEau(c, t) {
      const r = rep.rect, d = img.data, sxLow = cw / r.w, szLow = ch / r.h;
      const nCol = cw;
      const eta = new Float32Array(nCol), bed = new Float32Array(nCol), foam = new Float32Array(nCol), def = new Float32Array(nCol), lens = new Float32Array(nCol), slope = new Float32Array(nCol);
      const dxm = (rep.x1 - rep.x0) / nCol;
      for (let k = 0; k < nCol; k++) {
        const x = rep.x0 + (k + 0.5) * dxm;
        eta[k] = x < 0 || x > c.nx * c.dx ? niveau : surface(c, x);
        bed[k] = x < 0 || x > c.nx * c.dx ? c.b[0] : lit(c.b, x, c.dx, c.nx);
        if (x > c.nx * c.dx) { eta[k] = -1e3; bed[k] = -1e3; }   // derrière le mur du bout : le hall, pas d'eau
        foam[k] = c.ecume ? lit(c.ecume, x, c.dx, c.nx) : 0;
        def[k] = c.deferle ? lit(c.deferle, x, c.dx, c.nx) : 0;
      }
      for (let k = 2; k < nCol - 2; k++) {
        const e2 = (eta[k + 2] - 2 * eta[k] + eta[k - 2]) / (4 * dxm * dxm);
        const prof = Math.max(0.05, eta[k] - bed[k]);
        lens[k] = clamp(1 - Math.min(prof, 4) * 0.9 * e2, 0.25, 2.2);            // focalisation par la surface
        slope[k] = (eta[k + 2] - eta[k - 2]) / (4 * dxm);
      }
      lens[0] = lens[1] = lens[2]; lens[nCol - 1] = lens[nCol - 2] = lens[nCol - 3]; slope[0] = slope[1] = slope[2]; slope[nCol - 1] = slope[nCol - 2] = slope[nCol - 3];
      for (let k = 1; k < nCol - 1; k++) lens[k] = (lens[k - 1] + 2 * lens[k] + lens[k + 1]) / 4;
      const zTop = rep.z1, dz = (rep.z1 - rep.z0) / ch;
      const dCol = c.nx * c.dx;
      const ecl = 1;                                                                // éclairement de la surface
      for (let cy = 0; cy < ch; cy++) {
        const z = zTop - (cy + 0.5) * dz;
        for (let cx = 0; cx < nCol; cx++) {
          const p = (cy * nCol + cx) * 4, e = eta[cx], b = bed[cx];
          const x = rep.x0 + (cx + 0.5) * dxm;
          let R = 0, G = 0, B = 0, A = 0;
          const dSurf = e - z;                                                       // profondeur sous la surface
          if (dSurf < -dz) { d[p + 3] = 0; continue; }                               // air
          const aaSurf = clamp(dSurf / dz + 0.5, 0, 1);                              // bord de l'eau adouci d'un pixel
          if (z < b - 0.02) {
            // coupe de béton : gris chaud, grain, joints tous les 5 m, assombri en descendant
            const n1 = bruit(x * 9, z * 9) * 0.6 + bruit(x * 31, z * 31) * 0.4;
            const joint = (Math.abs(((x + 2.5) % 5 + 5) % 5 - 2.5) < 0.02) ? 0.55 : 1;
            const v = (0.30 + 0.14 * n1) * joint * (1 - clamp((b - z) * 0.05, 0, 0.45));
            R = v * 0.98 * 255; G = v * 0.96 * 255; B = v * 0.93 * 255; A = 255;
            if (z > b - 0.06) { R *= 0.7; G *= 0.7; B *= 0.7; }                      // arête du fond
          } else {
            const dBed = z - b, plan = 0.28;                                         // le fond vu en plongée légère : bande de 0,28 m
            // lumière dans l'eau : transmission par couleur et rais
            const dd = Math.max(0, dSurf);
            const kx = Math.round(SOLEIL_PENTE * dd / dxm);                          // rais inclinés : on lit la lentille plus haut dans le faisceau
            const lc = lens[clamp(cx - kx, 0, nCol - 1)];
            const tr = [Math.exp(-KD[0] * dd), Math.exp(-KD[1] * dd), Math.exp(-KD[2] * dd)];
            // diffusion de volume : turquoise près de la surface, bleu profond plus bas (la couleur de l'eau vient de l'absorption)
            const diff = [0.05, 0.46, 0.56], ambiant = [0.01, 0.08, 0.14];
            R = (diff[0] * tr[0] * ecl * (0.78 + 0.22 * lc) + ambiant[0]) * 255 * 1.0;
            G = (diff[1] * tr[1] * ecl * (0.78 + 0.22 * lc) + ambiant[1]) * 255 * 1.0;
            B = (diff[2] * tr[2] * ecl * (0.80 + 0.20 * lc) + ambiant[2]) * 255 * 1.0;
            // rais de lumière, plus nets près de la surface
            const rais = (lc - 1) * Math.exp(-0.18 * dd) * 0.35;
            R += rais * 255 * 0.55; G += rais * 255 * 0.95; B += rais * 255 * 1.0;
            // le fond (plongée légère) : béton clair éclairé par les caustiques
            if (dBed < plan && dBed >= 0) {
              const dprof = e - b, caust = Math.pow(clamp(lens[clamp(cx - Math.round(SOLEIL_PENTE * dprof / dxm), 0, nCol - 1)], 0.2, 2.2), 2.2);
              const g0 = 0.52 + 0.1 * bruit(x * 14, 3);
              const th = [Math.exp(-KD[0] * dprof), Math.exp(-KD[1] * dprof), Math.exp(-KD[2] * dprof)];
              const w = (1 - dBed / plan) * 0.92;
              R = lerp(R, g0 * 255 * th[0] * caust * 0.95 + 8, w); G = lerp(G, g0 * 255 * th[1] * caust * 0.98 + 22, w); B = lerp(B, g0 * 255 * th[2] * caust * 1.02 + 44, w);
            }
            // reflet interne sous la surface (angle limite) : liseré clair sur 4 cm
            if (dd < 0.05) { const f = 1 - dd / 0.05; R += 40 * f; G += 60 * f; B += 70 * f; }
            // écume et bulles : épaisseur ∝ écume du noyau, plus mince en profondeur
            const f = foam[cx], dfm = def[cx];
            if (f > 0.02 || dfm > 0.2) {
              const nz = bruit(x * 16 + t * 0.8, z * 16) * 0.6 + bruit(x * 40, z * 40 - t) * 0.4;
              const wv = clamp((f * 1.4 + dfm * 0.7) * Math.exp(-dd / (0.18 + 0.5 * f)) * (0.35 + nz * 1.1), 0, 0.95);
              R = lerp(R, 236, wv); G = lerp(G, 246, wv); B = lerp(B, 250, wv);
            }
            A = 255;
          }
          d[p] = clamp(R, 0, 255); d[p + 1] = clamp(G, 0, 255); d[p + 2] = clamp(B, 0, 255); d[p + 3] = Math.round(A * (z < b - 0.02 ? 1 : aaSurf));
        }
      }
      ectx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(eau, r.x, r.y, r.w, r.h);
      return { eta, bed, foam };
    }

    function initGL() {
      Gessaye = true;
      if (!(typeof window !== 'undefined' && window.VGL)) return null;
      const cv = document.createElement('canvas');
      const C = VGL.creer(cv, { alpha: true, preserve: true, depth: false, nom: 'bassin' });
      if (!C) return null;
      const P = C.programme(null, FS_EAU, 'bassin eau');
      if (!P) return null;
      const g = { cv, C, P, nc: 0, col: null, col2: null, tCol: null, tCol2: null, tDens: null, tAir: null, fn: '', tDecor: null, vide: C.texture(1, 1, { format: 'r8', donnees: new Uint8Array([0]) }) };
      if (decor && decor.complete && decor.naturalWidth) g.tDecor = C.texture(0, 0, { source: decor, mip: true });
      return g;
    }
    // la lèvre plongeante sans fenêtre de particules : le profil de B (EAU_PROFILS) posé sur la crête qui déferle du canal 1D,
    // mis à l'échelle de sa hauteur et vieilli depuis le début du déferlement ; rempli en pair-impair (le tube reste vide)
    let suiviLame = null, masqueCv = null;
    function masqueProfil(c, t) {
      if (!(typeof window !== 'undefined' && window.EAU_PROFILS) || !c.deferle) return null;
      let ib = -1, eb = -1e9;
      for (let i = 1; i < c.nx - 1; i++) if (c.deferle[i] > 0.25 && c.h[i] > 1e-3) { const e = c.b[i] + c.h[i]; if (e > eb) { eb = e; ib = i; } }
      if (ib < 0) { suiviLame = null; return null; }
      // seulement une lèvre qui plonge vers la plage, dans de l'eau : jamais la nappe déjà montée sur le sec ni la vague qui revient du mur
      if (c.b[ib] > niveau - 0.12) { suiviLame = null; return null; }
      { const p = Math.max(3, Math.round(1 / c.dx)), av = Math.min(c.nx - 1, ib + p), ar = Math.max(0, ib - p); if (c.b[av] + c.h[av] > c.b[ar] + c.h[ar]) { suiviLame = null; return null; } }
      const x = (ib + 0.5) * c.dx;
      if (!suiviLame || Math.abs(x - suiviLame.x) > 3) suiviLame = { x, t0: t };
      suiviLame.x = x;
      let emin = eb; for (let j = ib; j < Math.min(c.nx, ib + Math.round(3 / c.dx)); j++) if (c.h[j] > 1e-3) emin = Math.min(emin, c.b[j] + c.h[j]);
      const H = Math.max(0.04, eb - Math.min(emin, niveau));
      const age = (t - suiviLame.t0) / (2.7 * Math.sqrt(H / 2.2)) + 0.1;
      if (age > 1.6) return null;
      const T = EAU_PROFILS.table('plongeant');
      let bas = 1e9; for (let j = Math.max(0, ib - Math.round(5 * H / c.dx)); j < Math.min(c.nx, ib + Math.round(5 * H / c.dx)); j++) bas = Math.min(bas, c.b[j]);
      bas -= 0.05;
      const x0 = x - 5 * H, mw = 10 * H, nx = 256, cel = mw / nx, haut = niveau + 1.4 * H - bas, nz = Math.max(8, Math.min(256, Math.ceil(haut / cel)));
      if (!masqueCv) masqueCv = document.createElement('canvas');
      if (masqueCv.width !== nx || masqueCv.height !== nz) { masqueCv.width = nx; masqueCv.height = nz; }
      const g = masqueCv.getContext('2d', { willReadFrequently: true });
      g.clearRect(0, 0, nx, nz); g.fillStyle = '#fff'; g.beginPath();
      const X = (xm) => (xm - x0) / cel, Y = (zm) => nz - (zm - bas) / cel;
      for (let k = 0; k < T.NS; k++) { const q = EAU_PROFILS.point(T, k / (T.NS - 1), age); const px = X(x + q[0] * H), py = Y(niveau + q[1] * H); k ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.lineTo(X(x + 5 * H), nz + 2); g.lineTo(X(x0), nz + 2); g.closePath(); g.fill('evenodd');
      const im = g.getImageData(0, 0, nx, nz).data, densite = new Float32Array(nx * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) densite[j * nx + i] = im[((nz - 1 - j) * nx + i) * 4 + 3] / 255 * 4;
      return { x0, x1: x0 + mw, z0: bas, cellule: cel, nx, nz, densite, air: null, surface: null, profil: true };
    }
    // densité lissée, rapportée à la part de chaque case qui est au-dessus du fond (sans quoi l'eau se troue le long du béton et les nappes
    // minces disparaissent) ; cavités = cases vides que l'air libre n'atteint pas ; nuage de bulles
    function preparerFenetre(F, c) {
      if (G.Fvue === F && G.Ft === F.t) return;
      G.Fvue = F; G.Ft = F.t;
      const nx = F.nx, nz = F.nz, n = nx * nz, cle = nx + 'x' + nz;
      if (G.fn !== cle) {
        G.fn = cle; if (G.tDens) { G.C.liberer(G.tDens); G.C.liberer(G.tAir); }
        G.tDens = G.C.texture(nx, nz, { format: 'r16f' }); G.tAir = G.C.texture(nx, nz, { format: 'rgba16f' });
        ['dens', 'tmp', 'a1', 'a2', 'ouv', 'cav'].forEach((k) => { G[k] = new Float32Array(n); }); G.airv = new Float32Array(n * 4); G.libre = new Uint8Array(n); G.pile = new Int32Array(n); G.lit = new Int32Array(nx); G.x0F = null;
      }
      if (G.x0F !== F.x0 || G.z0F !== F.z0) { G.x0F = F.x0; G.z0F = F.z0; G.cav.fill(0); }
      const ouv = G.ouv, dens = G.dens, tmp = G.tmp;
      for (let i = 0; i < nx; i++) {
        const zb = (lit(c.b, F.x0 + (i + 0.5) * F.cellule, c.dx, c.nx) - F.z0) / F.cellule;
        G.lit[i] = clamp(Math.floor(zb), 0, nz - 1);
        for (let j = 0; j < nz; j++) ouv[j * nx + i] = clamp(j + 1 - zb, 0, 1);
      }
      if (F.profil) for (let q = 0; q < n; q++) ouv[q] = 1;
      flou5(F.densite, tmp, G.a2, nx, nz); flou5(G.a2, tmp, dens, nx, nz);   // deux passes : la surface des particules est rugueuse à l'échelle de 3 à 5 cases
      flou5(ouv, tmp, G.a2, nx, nz); flou5(G.a2, tmp, G.a1, nx, nz);
      for (let i = 0; i < nx; i++) {
        let v = 0;
        for (let j = nz - 1; j >= 0; j--) { const q = j * nx + i; if (G.a1[q] > 0.3 && j >= G.lit[i]) v = dens[q] / G.a1[q]; dens[q] = v; }   // sous le fond : on prolonge la valeur du dessus
      }
      G.C.envoyer(G.tDens, dens);
      // l'air libre, du haut de la grille vers le bas (4 voisins) ; ce qui reste vide au-dessus du fond est enfermé
      // (un passage d'une ou deux cases ne compte pas comme ouvert : le tube est fermé dès que la lèvre touche l'eau)
      const libre = G.libre, pile = G.pile, vide = (i, j) => i < 0 || j < 0 || i >= nx || j >= nz || dens[j * nx + i] < 2 && j >= G.lit[i]; libre.fill(0); let sp = 0;
      const essaie = (i, j) => { const q = j * nx + i; if (!(libre[q] & 1) && vide(i, j) && vide(i - 1, j) && vide(i + 1, j) && vide(i, j + 1) && vide(i, j - 1)) { libre[q] |= 1; pile[sp++] = q; } };
      for (let i = 0; i < nx; i++) essaie(i, nz - 1);
      while (sp) { const q = pile[--sp], i = q % nx, j = (q / nx) | 0; if (i > 0) essaie(i - 1, j); if (i < nx - 1) essaie(i + 1, j); if (j > G.lit[i]) essaie(i, j - 1); if (j < nz - 1) essaie(i, j + 1); }
      const A1 = G.a1, A2 = G.a2;
      for (let i = 0; i < nx; i++) {
        let dessus = false;   // une cavité a toujours de l'eau au-dessus d'elle
        for (let j = nz - 1; j >= 0; j--) {
          const q = j * nx + i, l = libre[q] | (i ? libre[q - 1] : 1) | (i < nx - 1 ? libre[q + 1] : 1) | (j ? libre[q - nx] : 0) | (j < nz - 1 ? libre[q + nx] : 1);
          A1[q] = !F.profil && dessus && !(l & 1) && dens[q] < 2 && j >= G.lit[i] ? 1 : 0;
          if (dens[q] >= 2) dessus = true;
        }
      }
      flou5(A1, tmp, A2, nx, nz);
      for (let q = 0; q < n; q++) G.cav[q] += (Math.min(1, A2[q] * 1.7) - G.cav[q]) * 0.6;   // la cavité s'éclaire et s'éteint en douceur
      A1.fill(0);
      if (F.bulles && F.bulles.n) for (let i = 0; i < F.bulles.n; i++) {
        const ii = Math.floor(F.bulles.x[i] / F.cellule), jj = Math.floor(F.bulles.z[i] / F.cellule);
        if (ii >= 0 && jj >= 0 && ii < nx && jj < nz) A1[jj * nx + ii] += 0.5 + F.bulles.r[i] / F.cellule;
      }
      flou5(A1, tmp, A2, nx, nz);
      for (let q = 0; q < n; q++) { G.airv[q * 4] = G.cav[q]; G.airv[q * 4 + 1] = Math.min(1, A2[q] * 1.6); }
      G.C.envoyer(G.tAir, G.airv);
      // épaisseur d'eau de chaque colonne (somme des particules) et part « pleine » de la colonne (0 sous une lèvre ou une cavité)
      const ep = G.ep = G.ep && G.ep.length === nx ? G.ep : new Float32Array(nx), pl = G.pl = G.pl && G.pl.length === nx ? G.pl : new Float32Array(nx);
      if (F.profil) { ep.fill(0); pl.fill(0); return; }
      for (let i = 0; i < nx; i++) {
        let se = 0, ss = 0, w = 0;
        for (let a = -4; a <= 4; a++) { const ii = i + a; if (ii < 0 || ii >= nx) continue; const k = 5 - Math.abs(a); let e = 0; for (let j = G.lit[ii]; j < nz; j++) e += F.densite[j * nx + ii]; se += k * e; if (F.surface) ss += k * Math.max(0, F.z0 + F.surface[ii] - lit(c.b, F.x0 + (ii + 0.5) * F.cellule, c.dx, c.nx)); w += k; }
        ep[i] = se / w / 4 * F.cellule; const S0 = ss / w;
        pl[i] = clamp((ep[i] / Math.max(0.02, S0) - 0.45) / 0.3, 0, 1) * (1 - clamp((ep[i] - 0.45) / 0.3, 0, 1)) * clamp((ep[i] - 0.006) / 0.01, 0, 1);
      }
      for (let pas = 0; pas < 3; pas++) { let av = pl[0]; for (let i = 1; i < nx - 1; i++) { const v = pl[i]; pl[i] = (av + 2 * v + pl[i + 1]) / 4; av = v; } }   // pas de bord vertical là où la nappe rejoint la masse
    }
    function dessinerEauGL(c, t) {
      const r = rep.rect;
      const k = Math.min(dpr, Math.sqrt(1.2e6 / Math.max(1, r.w * r.h)));
      const w = Math.max(64, Math.round(r.w * k)), h = Math.max(48, Math.round(r.h * k));
      if (G.cv.width !== w || G.cv.height !== h) { G.cv.width = w; G.cv.height = h; }
      const nc = Math.min(1024, w);
      if (G.nc !== nc) {
        G.nc = nc; G.col = new Float32Array(nc * 4); G.col2 = new Float32Array(nc * 4);
        if (G.tCol) { G.C.liberer(G.tCol); G.C.liberer(G.tCol2); }
        G.tCol = G.C.texture(nc, 1, { format: 'rgba16f', donnees: G.col }); G.tCol2 = G.C.texture(nc, 1, { format: 'rgba16f', donnees: G.col2 });
      }
      const dxm = (rep.x1 - rep.x0) / nc, L = c.nx * c.dx, eta = new Float32Array(nc), foam = new Float32Array(nc);
      const F = fenetre || masqueProfil(c, t);
      if (F && F.densite && F.nx && F.nz) preparerFenetre(F, c);
      for (let q = 0; q < nc; q++) {
        const x = rep.x0 + (q + 0.5) * dxm;
        let e = x < 0 || x > L ? niveau : surface(c, x);
        // dans la fenêtre : le sommet des particules d'eau par colonne (la lèvre qui surplombe est dans la densité)
        if (F && F.surface && x > F.x0 && x < F.x1) {
          const i = Math.min(F.nx - 1, Math.max(0, Math.floor((x - F.x0) / F.cellule)));
          let st = 0, nt = 0; for (let a = -5; a <= 5; a++) { const ii = i + a; if (ii >= 0 && ii < F.nx && F.surface[ii] > 0) { st += F.surface[ii]; nt++; } }
          const top = F.z0 + (nt ? st / nt : F.surface[i]);
          const u = (x - F.x0) / (F.x1 - F.x0), bl = Math.min(1, u / 0.04, (0.985 - u) / 0.055);
          if (F.surface[i] > 0) e = lerp(e, top, Math.max(0, bl)); else if (bl > 0) e = lerp(e, lit(c.b, x, c.dx, c.nx), bl);
        }
        eta[q] = e;
        const o = q * 4;
        G.col[o] = e; G.col[o + 1] = x < 0 ? c.b[0] : lit(c.b, x, c.dx, c.nx);
        if (x > L) { G.col[o] = -1e3; G.col[o + 1] = -1e3; }   // derrière le mur du bout : le hall, pas d'eau
        foam[q] = G.col[o + 2] = c.ecume ? lit(c.ecume, x, c.dx, c.nx) : 0; G.col[o + 3] = c.deferle ? lit(c.deferle, x, c.dx, c.nx) : 0;
      }
      for (let q = 0; q < nc; q++) {
        const a = Math.max(0, q - 3), b2 = Math.min(nc - 1, q + 3), dx2 = (b2 - a) * dxm;
        const e2 = (eta[b2] - 2 * eta[q] + eta[a]) / Math.max(1e-6, (dx2 / 2) * (dx2 / 2));
        const prof = Math.max(0.05, eta[q] - G.col[q * 4 + 1]);
        G.col2[q * 4] = clamp(1 - Math.min(prof, 4) * 0.9 * e2, 0.25, 2.2);
        G.col2[q * 4 + 1] = (eta[b2] - eta[a]) / Math.max(1e-6, dx2);
        // la nappe mince de la fenêtre : épaisseur et part pleine (0 hors de la fenêtre)
        const fi = F && G.ep && F.nx ? (rep.x0 + (q + 0.5) * dxm - F.x0) / F.cellule - 0.5 : -1;
        if (fi >= 0 && fi < F.nx - 1) { const i0 = Math.floor(fi), fr = fi - i0; G.col2[q * 4 + 2] = lerp(G.ep[i0], G.ep[i0 + 1], fr); G.col2[q * 4 + 3] = lerp(G.pl[i0], G.pl[i0 + 1], fr); }
        else if (F || !(G.fondu > 0.003)) { G.col2[q * 4 + 2] = 0; G.col2[q * 4 + 3] = 0; }
      }
      // lentille adoucie (rais réguliers, pas un peigne quand la surface est hachée) ; éteinte là où l'eau est brisée
      for (let pas = 0; pas < 4; pas++) for (let q = 1; q < nc - 1; q++) G.col2[q * 4] = (G.col2[(q - 1) * 4] + 2 * G.col2[q * 4] + G.col2[(q + 1) * 4]) / 4;
      for (let q = 0; q < nc; q++) {
        const br = Math.min(1, G.col[q * 4 + 2] * 2 + G.col[q * 4 + 3]);
        // dans la fenêtre de particules, la surface est brisée : pas de rais réguliers (ils feraient des colonnes dans toute la masse)
        const x = rep.x0 + (q + 0.5) * dxm, dansF = F && F.densite && x > F.x0 && x < F.x1 ? 1 : 0;
        G.col2[q * 4] = 1 + (G.col2[q * 4] - 1) * (1 - br) * (1 - 0.9 * dansF);
        if (dansF) G.col2[q * 4 + 1] *= 0.3;
      }
      G.C.envoyer(G.tCol, G.col); G.C.envoyer(G.tCol2, G.col2);
      // la fenêtre de particules : densité et cavités d'air (recalculées seulement quand les particules ont bougé)
      let fen = [0, 0, 1, 0], fenN = [1, 1];
      if (F && F.densite && F.nx && F.nz) {
        preparerFenetre(F, c);
        G.fen = [F.x0, F.z0, F.cellule, 1]; G.fenN = [F.nx, F.nz]; G.fondu = 1; G.finProfil = !!F.profil;
        fen = G.fen; fenN = G.fenN;
      } else if (G.fen && G.fondu > 0.003 && !G.finProfil) {
        // la fenêtre vient de se refermer : la masse des particules se fond dans la surface du canal
        G.fondu = Math.max(0, G.fondu - Math.min(dtPrec, 0.1) / 0.7);
        fen = [G.fen[0], G.fen[1], G.fen[2], G.fondu * G.fondu * (3 - 2 * G.fondu)]; fenN = G.fenN;
      }
      G.C.passe(G.P, null, { uCol: G.tCol, uCol2: G.tCol2, uDens: G.tDens || G.vide, uAir: G.tAir || G.vide, uDecor: G.tDecor || G.vide,
        uVue: [rep.x0, rep.x1, rep.z0, rep.z1], uFen: fen, uFenN: fenN, uPx: [(rep.x1 - rep.x0) / w, (rep.z1 - rep.z0) / h], uT: t, uDecorOK: G.tDecor ? 1 : 0, uExag: rep.exag, uFinX: L },
        { effacer: [0, 0, 0, 0] });
      ctx.drawImage(G.cv, r.x, r.y, r.w, r.h);
      // embruns et bulles de la fenêtre, par-dessus (points doux)
      if (F && !F.profil) {
        ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
        if (F.embrun && F.x) {
          ctx.fillStyle = 'rgba(240,250,255,0.75)';
          for (let i = 0; i < F.n; i++) if (F.embrun[i] && F.x0 + F.x[i] < L - 1) { const X = rep.x2px(F.x0 + F.x[i]), Y = rep.z2px(F.z0 + F.z[i]); ctx.fillRect(X - 0.8, Y - 0.8, 1.6, 1.6); }
        }
        if (F.bulles && F.bulles.n) {
          // bulles blanches qui montent et s'éteignent en approchant de la surface
          for (let i = 0; i < F.bulles.n; i++) {
            const xb = F.x0 + F.bulles.x[i], zb = F.z0 + F.bulles.z[i];
            const sous = surface(c, xb) - zb, al = Math.max(0, Math.min(1, sous / 0.08)) * 0.8;
            if (al <= 0.02) continue;
            const X = rep.x2px(xb), Y = rep.z2px(zb), R = Math.max(1.1, F.bulles.r[i] * rep.sx * 1.4);
            ctx.fillStyle = 'rgba(250,253,255,' + al.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.fill();
          }
        }
        if (F.mesure && F.mesure.ralentiConseille && F.mesure.ralentiConseille < 1) texte('ralenti ×' + (F.mesure.ralentiConseille === 0.5 ? '½' : F.mesure.ralentiConseille === 0.25 ? '¼' : '⅛'), r.x + r.w - 8, r.y + 18, { align: 'right', t: 13, gras: true, couleur: 'rgba(255,220,150,0.95)' });
        ctx.restore();
      }
      return { eta, bed: null, foam };
    }

    // surface : ligne brillante et embruns de crête (cercles doux, déterministes)
    function dessinerSurface(c, t, cols) {
      const r = rep.rect, n = cols.eta.length, dxm = (rep.x1 - rep.x0) / n;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      let on = false;
      for (let k = 0; k < n; k++) { const x = rep.x2px(rep.x0 + (k + 0.5) * dxm), y = rep.z2px(cols.eta[k]); if (!on) { ctx.moveTo(x, y); on = true; } else ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(214,244,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4; ctx.stroke();
      // écume au-dessus de la crête
      for (let k = 0; k < n; k++) {
        const f = cols.foam[k]; if (f < 0.12) continue;
        const x = rep.x0 + (k + 0.5) * dxm, nb = 1 + Math.floor(f * 3);
        for (let q = 0; q < nb; q++) {
          const h1 = hash(k, q), h2 = hash(k + 77, q), ph = (t * 0.6 + h1) % 1;
          const px = rep.x2px(x) + (h2 - 0.5) * 8, py = rep.z2px(cols.eta[k]) - ph * 10 * f - h1 * 2, rr = (1.2 + h2 * 2.6) * (1 - ph * 0.5);
          ctx.fillStyle = 'rgba(245,252,255,' + (0.8 * (1 - ph) * Math.min(1, f * 1.6)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }

    // ─── vitre, cadre, règles, mini-carte ───
    function texte(s, x, y, o) {
      o = o || {}; ctx.font = (o.gras ? '600 ' : '') + (o.t || 12) + 'px "Voyages Sans", system-ui, sans-serif';
      ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,12,18,0.7)'; ctx.strokeText(s, x, y);
      ctx.fillStyle = o.couleur || 'rgba(232,244,250,0.92)'; ctx.fillText(s, x, y);
    }
    function pasRegle(pxParM) { const cands = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20]; for (const c of cands) if (c * pxParM >= 46) return c; return 50; }

    function dessinerRegles(c) {
      const r = rep.rect;
      // règle verticale à gauche (hauteurs, en m par rapport au niveau de repos)
      const pz = pasRegle(rep.sz);
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      ctx.fillStyle = 'rgba(10,20,28,0.55)'; ctx.fillRect(r.x, r.y, 34, r.h);
      const zmin = Math.ceil((rep.z0 - niveau) / pz) * pz;
      for (let z = zmin; z <= rep.z1 - niveau + 1e-9; z += pz) {
        const y = rep.z2px(z + niveau), maj = Math.abs(z / (pz * 5) - Math.round(z / (pz * 5))) < 1e-6 || pz >= 1;
        ctx.strokeStyle = 'rgba(235,245,250,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(r.x + (maj ? 14 : 22), y); ctx.lineTo(r.x + 34, y); ctx.stroke();
        if (maj || pz >= 0.5) texte((z > 0 ? '+' : '') + (Math.abs(z) < 1e-9 ? '0' : (pz < 1 ? z.toFixed(1) : z.toFixed(0))).replace('.', ','), r.x + 4, y - 3, { t: 12 });
      }
      // niveau de repos
      ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(235,245,250,0.55)'; ctx.beginPath(); ctx.moveTo(r.x + 34, rep.z2px(niveau)); ctx.lineTo(r.x + r.w, rep.z2px(niveau)); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      // règle horizontale en bas (distance au batteur), sur le cadre
      const px = pasRegle(rep.sx), y0 = r.y + r.h;
      ctx.fillStyle = 'rgba(10,20,28,0.78)'; ctx.fillRect(r.x, y0, r.w, 22);
      const xmin = Math.ceil(rep.x0 / px) * px;
      for (let x = xmin; x <= rep.x1; x += px) {
        const X = rep.x2px(x); ctx.strokeStyle = 'rgba(235,245,250,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X, y0); ctx.lineTo(X, y0 + 6); ctx.stroke();
        const mid = px / 5; for (let q = 1; q < 5; q++) { const X2 = X + q * mid * rep.sx; ctx.beginPath(); ctx.moveTo(X2, y0); ctx.lineTo(X2, y0 + 3); ctx.stroke(); }
        texte((px < 1 ? x.toFixed(1) : x.toFixed(0)).replace('.', ',') + ' m', X + 3, y0 + 18, { t: 12 });
      }
      if (rep.exag > 1.05) texte('hauteurs ×' + rep.exag.toFixed(1).replace('.', ','), r.x + r.w - 6, r.y + r.h - 6, { align: 'right', t: 12, couleur: 'rgba(255,220,150,0.95)' });
    }

    function dessinerVitre() {
      const r = rep.rect;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      // reflets en diagonale sur la vitre, très discrets, et vignettage
      const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h * 0.6);
      g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(0.18, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.025)'); g.addColorStop(0.62, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.05)');
      ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
      const v = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.35, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,6,12,0.5)'); ctx.fillStyle = v; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.restore();
      // cadre d'acier brossé autour de la vitre
      ctx.fillStyle = '#2b3640'; ctx.fillRect(0, r.y - 6, W, 6); ctx.fillRect(0, r.y + r.h + 22, W, 3);
      ctx.fillStyle = 'rgba(190,205,215,0.35)'; ctx.fillRect(0, r.y - 6, W, 1);
    }

    function dessinerBatteur(c, bat) {
      if (rep.x0 > 0.2) return;
      const r = rep.rect, x = rep.x2px(0), pos = bat && bat.position != null ? bat.position : 0;
      const w = Math.max(6, 0.35 * rep.sx);
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      const g = ctx.createLinearGradient(x - w, 0, x, 0); g.addColorStop(0, '#7e8a94'); g.addColorStop(1, '#4c5762');
      ctx.fillStyle = g; ctx.fillRect(x - w + pos * rep.sx, r.y, w, r.h);
      ctx.restore();
    }

    function dessinerCarte(c) {
      if (!S.carte) return;
      const m = rep.mapH, x = 10, y = 6, w = W - 20, h = m;
      const L = c.nx * c.dx;
      ctx.fillStyle = 'rgba(10,20,28,0.72)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(200,220,230,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      let zmin = 1e9, zmax = -1e9; for (let i = 0; i < c.nx; i += 4) { zmin = Math.min(zmin, c.b[i]); zmax = Math.max(zmax, c.b[i], c.b[i] + Math.max(0, c.h[i])); }
      zmax = Math.max(zmax, niveau + 0.6);
      const X = (m1) => x + 2 + (m1 / L) * (w - 4), Z = (z) => y + h - 4 - ((z - zmin) / (zmax - zmin)) * (h - 10);
      // fond
      ctx.beginPath(); ctx.moveTo(X(0), y + h - 2);
      for (let i = 0; i < c.nx; i += 4) ctx.lineTo(X((i + 0.5) * c.dx), Z(c.b[i]));
      ctx.lineTo(X(L), y + h - 2); ctx.closePath(); ctx.fillStyle = 'rgba(140,150,150,0.8)'; ctx.fill();
      // enveloppe des vagues
      ctx.beginPath(); for (let i = 0; i < c.nx; i += 4) { const px = X((i + 0.5) * c.dx), py = Z(niveau + env[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      for (let i = c.nx - 1; i >= 0; i -= 4) ctx.lineTo(X((i + 0.5) * c.dx), Z(niveau - env[i]));
      ctx.closePath(); ctx.fillStyle = 'rgba(90,200,230,0.45)'; ctx.fill();
      // surface actuelle
      ctx.beginPath(); for (let i = 0; i < c.nx; i += 3) { const s = c.h[i] > 1e-3 ? c.b[i] + c.h[i] : c.b[i]; const px = X((i + 0.5) * c.dx), py = Z(s); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.strokeStyle = 'rgba(230,248,255,0.95)'; ctx.lineWidth = 1.2; ctx.stroke();
      // fenêtre de la vue
      ctx.strokeStyle = 'rgba(255,214,130,0.95)'; ctx.lineWidth = 1.5; ctx.strokeRect(X(Math.max(0, rep.x0)), y + 1.5, X(Math.min(L, rep.x1)) - X(Math.max(0, rep.x0)), h - 3);
      texte('0', x + 4, y + 12, { t: 12 }); texte(Math.round(L) + ' m', x + w - 4, y + 12, { t: 12, align: 'right' });
      rep.carte = { x, y, w, h, L };
    }

    // ─── la boucle de dessin ───
    function dessiner(champs, t, dt, fen) {
      if (!champs) return;
      fenetre = fen !== undefined ? fen : (champs.fenetre || null);
      dt = dt != null ? dt : Math.max(0.001, Math.min(0.1, t - tPrec)); tPrec = t; dtPrec = dt; derniersChamps = champs;
      if (!img) redimensionner();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      viser(champs, dt);
      dessinerHall();
      if (!Gessaye && cfg.gl !== false) { try { G = initGL(); } catch (x) { G = null; } }
      let cols;
      if (G && !G.C.perdu) cols = dessinerEauGL(champs, t);
      else cols = dessinerEau(champs, t);
      dessinerBatteur(champs, cfg.batteur);
      if (!G) dessinerSurface(champs, t, cols);
      dessinerVitre();
      dessinerRegles(champs);
      for (const f of couches) f(ctx, rep, champs, t);
      dessinerCarte(champs);
    }

    // ─── toucher ───
    function ptr(e) { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    function enCarte(px, py) { const k = rep.carte; return k && px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h; }
    function sousClic(e) {
      const [px, py] = ptr(e);
      if (enCarte(px, py)) { const x = (px - rep.carte.x - 2) / (rep.carte.w - 4) * rep.carte.L; S.suivi = false; S.centre = x; surCarteFns.forEach(f => f(x)); return; }
      const r = rep.rect; if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) return;
      surToucherFns.forEach(f => f(rep.px2x(px), rep.px2z(py), e));
    }
    canvas.addEventListener('pointerdown', sousClic);

    redimensionner();
    const V = {
      dessiner, redimensionner, couches, repere: rep, etat: S,
      regler(o) {
        Object.assign(S, o); if (o.res) redimensionner();
        if (o.centre != null && o.suivi == null) S.suivi = false;
        if (o.centre != null && lisse) lisse.x = o.centre;
      },
      fond(f, n) { fond = f; if (n != null) niveau = n; env = null; },
      surToucher(f) { surToucherFns.push(f); }, surCarte(f) { surCarteFns.push(f); },
      detruire() { canvas.removeEventListener('pointerdown', sousClic); couches.length = 0; if (G) { try { G.C.toutLiberer(); } catch (x) { /* déjà perdu */ } G = null; } }
    };
    return V;
  }

  const API = { creer, KD };
  root.CANAL_VUE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
