/* Nimbus — la scène par-dessus le ciel, le catalogue et les salles de la foudre
   1. Les nuits (spectacles posés sur un vrai ciel), Belle-Île, la cellule orageuse qui grandit.
   2. La foudre du ciel : traceur, arc en retour, arcs subséquents, perles, éclairs dans le nuage, super-éclair
      chargé au doigt ; distance réelle → tonnerre à 343 m/s, assourdi et prolongé par la distance, écho du lieu ;
      le carnet d'orage (distance, compte à rebours du tonnerre).
   3. Les concerts (harpes, méduses, verger, palais de givre), le phare, le feu de Saint-Elme, les farfadets.
      Tout ce qui brille est dessiné dans l'émission de LUMIERE (halo, persistance, reflets, lumière portée) ;
      ce qui est éclairé (silhouettes) est dessiné dans la matière, aux couleurs du ciel.
   4. Le catalogue unique de l'onglet Scènes et les salles de la foudre (créations et archive).
   Écrit pour Voyages (GPL-3.0) à partir de la scène du module reçu (duels arena.ai, voir CREDITS.md). */
'use strict';
// la page telle qu'elle a été chargée, pour « Télécharger le HTML » (tous les scripts sont en ligne dans le fichier autonome)
offlineSource = (() => { const root = document.documentElement.cloneNode(true); root.querySelector('#webTools')?.remove(); return '<!DOCTYPE html>\n' + root.outerHTML; })();

/* ═════════════ 1. Les nuits, Belle-Île, la cellule ═════════════ */
const theatre = [
  ['polar_song', 'Les harpes du Nord', 'Abisko · Des cordes de plasma sous les draperies boréales.', 'laponie', '2026-10-10', 22.6, 0, 13, { aurora: 1, turb: .59 }],
  ['medusa', 'La marée des méduses', 'Belle-Île · Des méduses de lumière montent de la mer au rythme du phare.', 'belle', '2026-07-14', 23.28, 287, 14, { high: 'Ci', hCov: .13, turb: .68 }],
  ['orchard', 'Le verger des fées', 'Périgord · Des arbres de lumière fleurissent au milieu des lucioles.', 'perigord', '2026-06-18', 22.52, 306, 10, { high: 'Ci', hCov: .15, turb: .83 }],
  ['genesis', 'Naissance d’un géant', 'Aubrac · Du premier bourgeon à l’enclume, jusqu’au premier éclair.', 'aubrac', '2026-09-16', 18.78, 289, 16, { low: 'Cb', lSp: 1, lCov: .4, lFeat: 128 | 2 | 256, heroAz: 289, wind: .84, precip: 'rain', regime: 'shower', pDist: 'far', pInt: .77 }],
  ['crystal', 'Le palais de givre', 'Queyras · Des prismes de glace tournent autour d’une lanterne : leur halo de 22° s’allume.', 'alpes', '2026-01-20', 18.65, 246, 18, { turb: .58, precip: 'diamond_dust', pInt: .55, snowInit: .7 }],
  ['farfadets', 'L’orage lointain', 'Belle-Île · Un orage à 80 km sur l’horizon : éclairs muets dans le nuage, farfadets rouges au-dessus.', 'belle', '2026-08-12', 23.4, 252, 9, { low: 'Cb', lSp: 1, lCov: .22, lFeat: 128 | 256, heroAz: 252, high: 'Ci', hCov: .08, turb: .7, wind: .5, precip: 'none' }],
];
for (const [id, name, desc, site, date, hour, yaw, pitch, sky] of theatre) PRESETS.push({ id, name, desc, site, date, hour, yaw, pitch, sky, speed: id === 'genesis' ? 60 : 1 });

// Belle-Île : six des dix tableaux de Cælum (les quatre autres doublaient une échappée : voir NOTES.md),
// recomposés pour retrouver leur sujet (la tour de l'averse, la grêle) : cap sur la cellule, couverture plus ouverte.
const BELLE = {
  reference: ['Sc', .52, 16, '2026-04-19', 19.9, 282, {}],
  both: ['Ac', .50, 18, '2026-03-01', 18, 257, {}],
  croissant: ['Ac', .56, 12, '2026-04-19', 20.2, 271, { mVar: 1 }],
  lastray: ['Cb', .46, 22, '2026-06-19', 21.62, 302, { lSp: 1, lFeat: 128 | 2 | 8, precip: 'rain', pInt: .77, pDist: 'far', regime: 'shower', heroAz: 302, hero: 1 }],
  overcast: ['St', .98, 14, '2026-06-19', 21.7868, 310, {}],
  grele: ['Cb', .5, 26, '2026-05-27', 16.1, 244, { lSp: 1, lFeat: 128 | 2, precip: 'hail', regime: 'shower', pInt: .85, pDist: 'mid', heroAz: 244, hero: 1 }],
};
const BELLE_TEXTES = {
  reference: ['Le ciel de référence', 'Stratocumulus · lumière de fin de jour sur le phare'],
  both: ['Tout se lève, tout se couche', 'Soleil et Lune · 24 h en 4 min 48'],
  croissant: ['Le croissant dans la trouée', 'Lune fine · altocumulus perlucidus'],
  lastray: ['L’averse du dernier rayon', 'Cumulonimbus · l’averse s’allume au couchant'],
  overcast: ['Coucher sous stratus', 'Ciel bouché · même heure que le couchant sur la mer'],
  grele: ['L’heure de la grêle', 'Cumulonimbus calvus · averse de grêle'],
};
for (const code in BELLE) {
  const [gen, cov, wind, date, hour, yaw, extra] = BELLE[code], tier = GENUS_MAP[gen].tier, id = 'ile_' + code;
  PRESETS.push({ id, name: BELLE_TEXTES[code][0], desc: 'Belle-Île · ' + BELLE_TEXTES[code][1], site: 'belle', date, hour, yaw, pitch: code === 'grele' || code === 'lastray' ? 11 : 13,
    speed: code === 'both' ? 300 : 12, sky: { [tier]: gen, [tier[0] + 'Cov']: cov, wind: Math.min(2.5, wind / 18), turb: .89, ...extra } });
}
// les scènes de foudre ont l'orage allumé d'office
const ORAGES = ['genesis', 'cb_anvil', 'ile_lastray', 'ile_grele', 'farfadets'];
function pickScene(id) { fermerSalle(); stopTrip(); applyPreset(id, true); setPlaying(true); toggleDrawer(false); wakeHud(); }

let performanceMode = '', stormOn = false, showAge = 0, stormAt = 0, mag = 0, cellAz = 289, cellLift = 1, flashAt = [.5, .4], masterFlash = .6;
// le vent et l'évolution : la loi de Ciel Vivant (∝ vitesse^0,42). Plus rapide, les nuages en volume perdent
// le lissage d'une image à l'autre et se couvrent d'une trame (analyse du lot 5, § 2.1).
function advanceWeather(seconds) {
  app.cloudTime += seconds * app.cur.wind;
  app.evoTime += seconds * app.sky.evo;
}
function convection(c) {
  const run = (app.cloudTime - 42), age = app.evoTime - 18, gen = performanceMode === 'genesis';
  const drift = run * (gen ? .043 : .085), local = ((drift + 48) % 96 + 96) % 96 - 48;
  // la naissance d'un géant a sa propre horloge : 6 min 30 de la bulle à l'enclume, quelle que soit la vitesse
  const phase = gen ? Math.min(935, showAge * 2.4) : ((age + 410) % 940 + 940) % 940;
  cellLift = gen ? ease(0, 397, phase) : ease(0, 397, phase) * (1 - ease(620, 935, phase));
  if (performanceMode === 'farfadets') { cellLift = 1; cellAz = c.heroAz; return { amp: 1, dist: 80 }; }
  cellAz = wrapDeg(c.heroAz + (gen ? 0 : local));
  if (gen && !app.freeView && !app.dragging) {
    app.yaw = wrapDeg(c.heroAz + (innerWidth < innerHeight ? 4 : 6) * Math.sin(showAge * .05));
    app.pitch = 10 + 6 * cellLift;
  }
  const opacity = (.45 + .55 * cellLift) * (gen ? 1 : 1 - ease(36, 48, Math.abs(local)));
  return { amp: opacity, dist: 19.2 + Math.abs(gen ? 0 : local) * .105 + 1.4 * Math.sin(run * .005) };
}

/* ═════════════ 2. Couleurs calculées (table CIE 1931 de FKR, Fascinations, GPL-3.0) ═════════════ */
const SPECTRE = (() => {
  const CIE = [[0.001368, 0.000039, 0.00645], [0.004243, 0.00012, 0.02005], [0.01431, 0.000396, 0.06785], [0.04351, 0.00121, 0.2074], [0.13438, 0.004, 0.6456],
    [0.2839, 0.0116, 1.3856], [0.34828, 0.023, 1.74706], [0.3362, 0.038, 1.77211], [0.2908, 0.06, 1.6692], [0.19536, 0.09098, 1.28764],
    [0.09564, 0.13902, 0.81295], [0.03201, 0.20802, 0.46518], [0.0049, 0.323, 0.272], [0.0093, 0.503, 0.1582], [0.06327, 0.71, 0.07825],
    [0.1655, 0.862, 0.04216], [0.2904, 0.954, 0.0203], [0.43345, 0.99495, 0.00875], [0.5945, 0.995, 0.0039], [0.7621, 0.952, 0.0021],
    [0.9163, 0.87, 0.00165], [1.0263, 0.757, 0.0011], [1.0622, 0.631, 0.0008], [1.0026, 0.503, 0.00034], [0.85445, 0.381, 0.00019],
    [0.6424, 0.265, 0.00005], [0.4479, 0.175, 0.00002], [0.2835, 0.107, 0], [0.1649, 0.061, 0], [0.0874, 0.032, 0],
    [0.04677, 0.017, 0], [0.0227, 0.00821, 0], [0.011359, 0.004102, 0], [0.00579, 0.002091, 0], [0.002899, 0.001047, 0],
    [0.00144, 0.00052, 0], [0.00069, 0.000249, 0], [0.000332, 0.00012, 0], [0.000166, 0.00006, 0], [0.000083, 0.00003, 0], [0.000042, 0.000015, 0]];
  const g = (k) => CIE[Math.max(0, Math.min(40, k))];
  function cmf(l) {
    if (l < 380 || l > 780) return [0, 0, 0];
    const x = (l - 380) / 10, i = Math.min(39, Math.floor(x)), f = x - i, p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), f2 = f * f, f3 = f2 * f;
    return [0, 1, 2].map((c) => Math.max(0, .5 * (2 * p1[c] + (p2[c] - p0[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * f3)));
  }
  const planck = (l, T) => { const x = l * 1e-9; return 1 / (x ** 5 * (Math.exp(1.4388e-2 / (x * T)) - 1)); };
  // raies [nm, poids] (+ un continuum de corps noir) → sRGB linéaire normalisé, ramené dans la gamme par ajout de blanc
  function couleur(raies, T = 0, kT = 0) {
    let X = 0, Y = 0, Z = 0;
    for (const [l, w] of raies) { const c = cmf(l); X += c[0] * w; Y += c[1] * w; Z += c[2] * w; }
    if (T) { let x = 0, y = 0, z = 0, n = 0; for (let l = 380; l <= 780; l += 5) { const c = cmf(l), p = planck(l, T); x += c[0] * p; y += c[1] * p; z += c[2] * p; n = Math.max(n, y); }
      const k = kT * Math.max(Y, .2) / (y || 1); X += x * k; Y += y * k; Z += z * k; }
    let r = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z];
    const m = Math.min(...r); if (m < 0) r = r.map((v) => v - m);
    const M = Math.max(...r) || 1; return r.map((v) => v / M);
  }
  const css = (c, l = 1) => 'rgb(' + c.map((v) => Math.round(255 * Math.pow(Math.min(1, v * l), 1 / 2.2))).join(',') + ')';
  // l'éclair : azote ionisé (N II 399,5 / 463,0 / 500,5 / 567,9 / 594,2), Hα 656,3, et le continuum du canal chaud
  const ECLAIR = couleur([[399.5, .35], [463, .55], [500.5, 1], [567.9, .5], [594.2, .25], [656.3, .6]], 28000, .9);
  const ECLAIR_HALO = couleur([[399.5, .35], [463, .55], [500.5, 1], [567.9, .5], [594.2, .25], [656.3, .6]]);
  // farfadet : bandes de l'azote N₂ (premier système positif, rouge) et un pied bleu (N₂ second positif)
  const FARFADET = couleur([[661, .8], [670, 1], [680, .8], [646, .5], [632, .3]]);
  const FARFADET_PIED = couleur([[391.4, .6], [427.8, .5], [337.1, .2], [380.5, .4]]);
  // feu de Saint-Elme : décharge couronne dans l'air, bleu-violet (N₂ et N₂⁺)
  const ELME = couleur([[337.1, .4], [357.7, .5], [380.5, .6], [391.4, .9], [427.8, .7], [470.9, .3]]);
  // gaz de la sphère (créations) : raies d'émission des décharges dans le gaz
  const GAZ = {
    Argon: couleur([[415.9, .5], [420.1, .7], [425.9, .4], [433.4, .3], [696.5, .6], [706.7, .5], [738.4, .4]]),
    'Néon': couleur([[585.2, 1], [588.2, .5], [594.5, .5], [614.3, .6], [640.2, .9], [650.7, .6], [703.2, .4]]),
    'Xénon': couleur([[462.4, .9], [467.1, 1], [473.4, .6], [480.7, .5], [484.4, .4], [529.2, .3], [541.9, .3]]),
    Aurore: couleur([[557.7, 1], [630, .35], [427.8, .25]]),
  };
  const teinte = (c) => { const [r, g2, b] = c, mx = Math.max(r, g2, b), mn = Math.min(r, g2, b); if (mx === mn) return 0;
    let h = mx === r ? (g2 - b) / (mx - mn) : mx === g2 ? 2 + (b - r) / (mx - mn) : 4 + (r - g2) / (mx - mn); return ((h * 60) + 360) % 360; };
  return { couleur, css, teinte, ECLAIR, ECLAIR_HALO, FARFADET, FARFADET_PIED, ELME, GAZ };
})();

/* ═════════════ 3. La lumière par-dessus le ciel ═════════════ */
let LUM = null;
const lumCanvas = document.getElementById('lumCanvas');
try { LUM = LUMIERE.creer(lumCanvas); } catch (e) { console.warn(e); LUM = null; }
if (!LUM) lumCanvas.hidden = true;
let lumVu = 0; // dernier instant où quelque chose a été émis
function lumTaille() { if (LUM) LUM.taille(innerWidth, innerHeight, { budget: modestDevice ? 6e5 : 1.1e6, budgetE: modestDevice ? 2.2e5 : 3.6e5 }); }
lumTaille(); addEventListener('resize', lumTaille);
// contexte de dessin pour tout ce qui brille par-dessus le ciel (les lucioles du ciel l'empruntent aussi)
function contexteCiel() {
  if (!LUM) { const g = fx.ctx; g.emission = () => (g.globalCompositeOperation = 'lighter'); g.matiere = () => { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }; return g; }
  if (!contexteCiel.p || contexteCiel.a !== fx.ctx) { contexteCiel.a = fx.ctx; contexteCiel.p = LUMIERE.doubleContexte(fx.ctx, LUM.emission.getContext('2d'), () => LUM.emission.width / innerWidth); }
  return contexteCiel.p;
}

const stageFX = (() => {
  const { min, max, sin, cos, hypot, abs, sqrt, exp } = Math, pi = Math.PI, tau = pi * 2, R = Math.random, cl = (a, l = 0, h = 1) => max(l, min(a, h));
  let g, S, W, H, bolts = [], signals = [], tick = -1, voices = 0, emis = false, charge = null, carnet = [], dtImage = 0;
  const EC = SPECTRE.css(SPECTRE.ECLAIR), ECH = SPECTRE.css(SPECTRE.ECLAIR_HALO, .8);

  /* ── primitives (dans l'émission : un cœur fin et clair, le halo vient de la pyramide) ── */
  function glow(x, y, r, col, a = 1) {
    if (a < .004 || r < .2) return; if (g.globalCompositeOperation === 'lighter') emis = true;
    if (LUM && g.lumiere && g.lumiere()) { LUM.lueur(g.M, x, y, r, col, cl(a * .4), 1); return; }
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, col); f.addColorStop(.18, col.replace('rgb', 'rgba').replace(')', ',.35)')); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = cl(a * .4); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1;
  }
  function line(p, col, w, a = 1) {
    if (p.length < 2 || a <= 0) return; if (g.globalCompositeOperation === 'lighter') emis = true;
    if (LUM && g.lumiere && g.lumiere()) { LUM.trait(g.M, p, col, max(.6, w), cl(a), false, true); return; }
    g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length; i++) g.lineTo(...p[i]);
    g.globalAlpha = cl(a); g.lineWidth = max(.6, w); g.strokeStyle = col; g.stroke(); g.globalAlpha = 1;
  }
  const hsl = (h, l = 62) => 'hsl(' + (Math.round(h * 2) / 2 % 360) + ',100%,' + l + '%)';
  // un trait lumineux : un corps teinté et un cœur blanc ; plus fin, il est plus intense (l'énergie se conserve)
  function fire(p, col, w, a = 1) {
    // les traits colorés gardent leur teinte jusqu'au cœur ; l'éclair a un cœur blanc
    const teinte = typeof col === 'number', c = teinte ? hsl(col) : col, coeur = teinte ? hsl(col, 74) : '#fffaff';
    line(p, c, w * 2.6, (teinte ? .42 : .32) * a); line(p, coeur, max(.6, w * .9), min(1, a * (teinte ? .55 : 1.1) / max(.7, w * .5)));
  }
  function bolt(A, B, n = 6, s = .15, seed = R() * 1e7) {
    let p = [A, B], r = () => ((seed = Math.imul(seed | 0, 1664525) + 1013904223 | 0) / 2147483648);
    for (let j = 0; j < n; j++) {
      let q = [p[0]];
      for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1], [u, v] = p[i], d = r() * s, z = r() * .07; q.push([(x + u) / 2 - (v - y) * d + (u - x) * z, (y + v) / 2 + (u - x) * d + (v - y) * z], p[i]); }
      p = q; s *= .952;
    } return p;
  }
  // l'arbre d'un éclair : branches qui s'éteignent avant le canal principal (seul le chemin vers le sol reçoit l'arc en retour)
  function tree(p, col, w, a, seed, branches, aBr = a) {
    fire(p, col, w, a);
    for (let j = 0; j < branches; j++) {
      const i = 1 + Math.floor((.08 + .72 * (sin(j * 3.1 + seed) * .5 + .5)) * (p.length - 2)), [x, y] = p[i];
      const ang = Math.atan2(y - p[i - 1][1], x - p[i - 1][0]) + sin(j * 23 + seed) * 1.1, L = S * (.05 + .13 * abs(sin(seed + j)));
      const q = bolt([x, y], [x + cos(ang) * L, y + sin(ang) * L], 4, .24, seed + j * 325);
      fire(q, col, w * .38, aBr * .7);
      const [u, v] = q[8]; fire(bolt(q[8], [u + L * .44 * cos(ang + 1), v + L * .44 * sin(ang + 1)], 3, .24, j + seed), col, w * .2, aBr * .45);
    }
  }
  const light = () => g.emission(), normal = () => g.matiere();

  /* ── projection : direction (azimut, hauteur en degrés) → écran ── */
  function foc() { return H * .5 / Math.tan(app.fov * DEG / 2); }
  function proj(az, alt) {
    const d = shortAngleDiff(app.yaw, az) * DEG; if (abs(d) > 1.45) return null;
    const f = foc(); return [W * .5 + f * Math.tan(d), H * .5 - f * Math.tan((alt - app.pitch) * DEG)];
  }
  const horizonY = () => H * (.5 + .5 * Math.tan(app.pitch * DEG) / Math.tan(app.fov * DEG * .5));

  /* ── le tonnerre (brique `artifice` 9 : la vraie distance) ── */
  let bruit = null, echos = {};
  function tonnerreBuffer(c) {
    if (bruit) return bruit;
    // bruit brun stéréo de 6 s, bouclé sans couture
    bruit = c.createBuffer(2, c.sampleRate * 6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = bruit.getChannelData(ch); let a = 0; for (let i = 0; i < d.length; i++) { a = .985 * a + .03 * (2 * R() - 1); d[i] = a * 2.4; } }
    return bruit;
  }
  // une réponse d'écho par lieu : le lac (long et clair), la mer (court), la montagne (retours discrets), la plaine
  function echo(c, lieu) {
    if (echos[lieu]) return echos[lieu];
    const T = { lac: 4.5, mer: 2.4, montagne: 5.2, plaine: 2.8 }[lieu] || 3, n = Math.floor(c.sampleRate * T), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) { const t = i / c.sampleRate; d[i] = (2 * R() - 1) * Math.exp(-t * ({ lac: 1.1, mer: 2.6, montagne: 1.3, plaine: 2.2 }[lieu] || 2)) * .5; }
      if (lieu === 'montagne') for (const [t0, k] of [[.42, .7], [.93, .5], [1.6, .35], [2.4, .22]]) { const i0 = Math.floor((t0 + ch * .03) * c.sampleRate); for (let i = 0; i < 2400; i++) d[i0 + i] += (2 * R() - 1) * k * Math.exp(-i / 500); }
    }
    const cv = c.createConvolver(); cv.buffer = b; const gn = c.createGain(); gn.gain.value = .55; cv.connect(gn).connect(audio.master);
    return (echos[lieu] = cv);
  }
  const lieuSon = () => ({ laponie: 'lac', tromso: 'lac', alpes: 'montagne', chamonix: 'montagne', bretagne: 'mer', belle: 'mer', dune: 'mer', reunion: 'montagne' })[app.site] || 'plaine';
  // d en km ; pan de −1 à 1 ; force 0–1,5. Rien au-delà de 25 km : on ne l'entend plus (à 80 km, les éclairs sont muets).
  function tonnerre(d, pan, force = 1) {
    if (!audio.enabled || !audio.ctx || d > 25) return;
    const c = audio.ctx, t0 = c.currentTime + d / .343, buf = tonnerreBuffer(c), wet = echo(c, lieuSon());
    const dur = 1.6 + d * .55 + force * .8, amp = force * .9 / (1 + d / 2.2);
    const voie = (fc, q, v, dt, len, attack) => {
      if (voices > 18) return;
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc; f.Q.value = q;
      const a = c.createGain(), p = c.createStereoPanner(); p.pan.value = cl(pan, -1, 1);
      a.gain.setValueAtTime(1e-5, t0 + dt); a.gain.exponentialRampToValueAtTime(v, t0 + dt + attack); a.gain.exponentialRampToValueAtTime(1e-5, t0 + dt + len);
      s.connect(f).connect(a).connect(p); p.connect(audio.master); p.connect(wet);
      voices++; s.onended = () => { voices--; s.disconnect(); a.disconnect(); p.disconnect(); };
      s.start(t0 + dt, R() * 5); s.stop(t0 + dt + len + .05);
    };
    // claquement (seulement proche : les aigus s'absorbent), roulement (le canal tortueux arrive par morceaux), grondement
    if (d < 2.5) voie(4200 / (1 + d), .7, amp * .9, 0, .35 + d * .1, .004);
    for (let i = 0; i < 3 + Math.floor(d / 3); i++) voie(900 / (1 + d / 3) * (.7 + .5 * R()), 1.2, amp * (.5 + .4 * R()) * (i ? .7 : 1), i * (.18 + d * .09) * (.6 + R()), dur * (.45 + .4 * R()), .03 + d * .01);
    voie(140, .5, amp * .85, .05, dur * 1.2, .08 + d * .02);
  }
  function note(f, d, v, pan) {
    if (!audio.enabled || !audio.ctx || !app.playing || voices > 16) return;
    const c = audio.ctx, n = c.currentTime + .036, amp = c.createGain(), p = c.createStereoPanner(), o = c.createOscillator(); p.pan.value = cl(pan, -1, 1);
    o.frequency.value = f; o.connect(amp); amp.gain.setValueAtTime(1e-5, n); amp.gain.exponentialRampToValueAtTime(v, n + .093); amp.gain.exponentialRampToValueAtTime(1e-5, n + d);
    amp.connect(p).connect(audio.master); voices++; o.onended = () => { voices--; o.disconnect(); amp.disconnect(); p.disconnect(); }; o.start(n); o.stop(n + d + .025);
  }

  /* ── le carnet d'orage (repris de « La vallée s'éveille » : distance et compte à rebours) ── */
  const carnetEl = document.getElementById('carnet');
  function noter(d, genre) {
    if (d > 25) { carnetEl.textContent = 'Éclair à ' + Math.round(d) + ' km · trop loin pour l’entendre'; carnet.push({ fin: showAge + 3.5 }); return; }
    carnet.push({ d, genre, au: showAge, arrive: showAge + d / .343, fin: showAge + d / .343 + 2.6 });
  }
  function majCarnet() {
    carnet = carnet.filter((c) => c.fin > showAge);
    const c = carnet[carnet.length - 1];
    carnetEl.hidden = !c || !stormOn;
    if (!c || c.d === undefined) return;
    const reste = c.arrive - showAge, km = c.d.toFixed(1).replace('.', ',');
    carnetEl.textContent = (c.genre === 'nuage' ? 'Éclair dans le nuage à ' : 'Éclair à ') + km + ' km · ' + (reste > 0 ? 'tonnerre dans ' + Math.ceil(reste) + ' s' : 'le tonnerre roule');
  }

  /* ── déclencher un éclair ── */
  // x, y en fraction de l'écran ; genre : 'sol' (touché sous l'horizon : impact exact), 'nuage' (dans le ciel), 'auto', 'super'
  function trigger(x, y, tap = false, force = 1) {
    const k = performanceMode;
    if (!app.playing || app.compareSaved) return;
    if (k && !['genesis', 'farfadets'].includes(k) && tap) {
      signals.push({ x, y, at: showAge, h: (x * 310 + showAge * 14) % 360 }); if (signals.length > 7) signals.shift();
      note(220 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, Math.floor(x * 6))] / 12), 2.6, .29, x * 2 - 1);
    }
    if (!stormOn) return;
    W = innerWidth; H = innerHeight;
    const hy = horizonY() / H, f = foc(), az = wrapDeg(app.yaw + Math.atan((x - .5) * W / f) / DEG);
    // distance : au sol, d'après l'angle sous l'horizon (œil à ≈ 1,7 m … mais on vise des impacts de 0,4 à 9 km) ;
    // dans le ciel, la cellule si on la regarde, sinon un orage entre 2 et 14 km
    let genre = y > hy + .01 ? 'sol' : 'nuage', d;
    const vers = abs(shortAngleDiff(az, cellAz)) < 25 && app.sky.hero > .1;
    if (genre === 'sol') d = .4 + 8.6 * Math.pow(1 - cl((y - hy) / max(.05, 1 - hy)), 2.2);
    else d = vers ? (performanceMode === 'farfadets' ? 80 : 4 + 4 * R()) : 2 + 12 * R();
    // l'orage lointain : à 250 km, la cellule est sur l'horizon ; les farfadets montent à 13–20° au-dessus
    if (performanceMode === 'farfadets') { genre = 'nuage'; d = 240 + 30 * R(); }
    const sup = force > 1.2;
    const baseY = genre === 'sol' ? y : cl(y - .05, .08, hy - .04);
    const top = Math.max(.04, Math.min(.32, hy - .32 - .08 * R()));
    const org = [x + .18 * (R() - .5), top];
    // arcs subséquents : 0 à 4, à 40–120 ms d'intervalle (le scintillement d'un éclair)
    const coups = [0]; let t = 0; const n = genre === 'sol' ? Math.floor(R() * 4) + (sup ? 2 : 0) : 0;
    for (let i = 0; i < n; i++) { t += .04 + .08 * R(); coups.push(t); }
    bolts.push({ x, y: baseY, org, at: showAge, seed: Math.floor(R() * 1e7), genre, d, coups, sup, hue: k === 'polar_song' ? 169 : k === 'orchard' ? 48 : null });
    if (bolts.length > 6) bolts.shift();
    flashAt = [x, genre === 'sol' ? top : baseY]; mag = masterFlash * (genre === 'nuage' ? .8 : 1) * (sup ? 1.4 : 1) * (d > 30 ? .7 : 1);
    // les farfadets ne se voient que de loin (100 à 500 km), au-dessus d'un orage qu'on ne voit presque plus
    if (performanceMode === 'farfadets' && R() < .7) farfadet(x, d);
    tonnerre(d, 2 * x - 1, (genre === 'sol' ? 1 : .7) * (sup ? 1.5 : 1));
    noter(d, genre);
  }
  /* ── farfadets : 50 à 90 km au-dessus d'un gros coup positif, 10 à 100 ms, rouges en haut, bleutés au pied ── */
  let fars = [];
  function farfadet(x, d) {
    if (getAstro(app.hour).sunAlt > -.12) return;  // de nuit seulement (on ne les voit pas de jour)
    fars.push({ x, d, at: showAge + .01 + .06 * R(), seed: R() * 1e4, n: 3 + Math.floor(R() * 5) });
    if (fars.length > 4) fars.shift();
  }

  function step(dt) {
    showAge += dt; dtImage += dt; mag *= exp(-dt * 8);
    const k = performanceMode;
    if (charge && showAge - charge.t0 > .25) charge.n = min(1.6, (showAge - charge.t0) * 1.1);
    if (stormOn && showAge > stormAt) {
      stormAt = showAge + (k === 'farfadets' ? 1.2 + R() * 3.5 : 2.6 + R() * 5.6);
      const gen = k === 'genesis';
      if (!gen || cellLift > .5) {
        W = innerWidth; H = innerHeight;
        const f = foc(), da = shortAngleDiff(app.yaw, cellAz) * DEG;
        const x = app.sky.hero > .1 && abs(da) < 1.1 ? cl(.5 + f / W * Math.tan(da) + .16 * (R() - .5), .05, .95) : .17 + .66 * R();
        const hy = horizonY() / H;
        trigger(x, k === 'farfadets' ? hy - .06 : (R() < .6 ? hy + .02 + .2 * R() : hy - .12 * R()), false);
      }
    }
    // la naissance d'un géant : le premier éclair est garanti au sommet de la croissance
    if (k === 'genesis' && cellLift > .86 && !step.premier) { step.premier = true; stormAt = showAge + .2; }
    if (k && !['genesis', 'farfadets', 'crystal'].includes(k)) {
      const beat = Math.floor(showAge / .82);
      if (beat !== tick) {
        tick = beat;
        const seq = [0, 7, 14, 16, 19, 12, 9, 7, 2, 9, 14, 19, 21, 16, 14, 7], root = ({ polar_song: 146.83, medusa: 110, orchard: 130.81 })[k];
        const f = root * 2 ** (seq[beat % 16] / 12);
        note(f, 3.8, .19, sin(beat * 2.4) * .68); note(f * 2.006, 2.1, .051, -sin(beat) * .6);
        if (beat % 4 === 0) note(root * (beat % 16 >= 8 ? .75 : .5), 5.2, .23, 0);
      }
    }
    if (k === 'crystal') { const beat = Math.floor(showAge / 1.64); if (beat !== tick) { tick = beat; note(164.81 * 2 ** ([0, 7, 12, 16, 19, 23][beat % 6] / 12), 5, .12, sin(beat) * .5); } }
    majCarnet();
  }

  /* ── le décor de Belle-Île : l'île, le phare (matière aux couleurs du ciel) et sa lumière (émission) ── */
  function couleurCiel() {
    const a = getAstro(app.hour), s = a.sunAlt / DEG, cover = clamp((app.cur.lCov || 0) * .8 + (app.cur.mCov || 0) * .4, 0, 1);
    const jour = ease(-6, 8, s), nuit = 1 - ease(-14, -4, s);
    // silhouette à contre-jour : un gris bleuté qui suit la lumière du ciel, voilé par la brume vers l'horizon
    const r = lerp(lerp(.07, .11, 1 - nuit), .34, jour) * (1 - .25 * cover), gg = lerp(lerp(.08, .12, 1 - nuit), .37, jour) * (1 - .2 * cover), b = lerp(lerp(.13, .17, 1 - nuit), .42, jour) * (1 - .15 * cover);
    return { r, g: gg, b, jour, nuit };
  }
  // images générées (NOTES.md) : le phare détouré, la méduse (luminance), la plaque de glace
  const DECOR = {}; if (typeof NIMBUS_DECORS === 'object') for (const k in NIMBUS_DECORS) { DECOR[k] = new Image(); DECOR[k].src = NIMBUS_DECORS[k]; if (DECOR[k].decode) DECOR[k].decode().catch(() => {}); }
  const pret = (k) => DECOR[k] && DECOR[k].complete && DECOR[k].naturalWidth ? DECOR[k] : null;
  // le phare et la côte prennent la couleur de la lumière du ciel : la photo (peu colorée) multipliée par la teinte du
  // moment (la côte, plus lointaine et voilée, reste plus sombre que la tour)
  const teintes = {};
  function teinte(nom, cc, kJour, kNuit) {
    const im = pret(nom); if (!im) return null;
    const T = teintes[nom] || (teintes[nom] = { c: null, cle: '' });
    const k = cc.jour > .3 ? kJour : kNuit, cle = [cc.r, cc.g, cc.b].map((v) => Math.round(v * k * 160)).join();
    if (T.cle !== cle) {
      const c = T.c || (T.c = document.createElement('canvas')); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(im, 0, 0);
      x.globalCompositeOperation = 'multiply'; x.fillStyle = rgb(cc, k); x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); T.cle = cle;
    }
    return T.c;
  }
  const rgb = (c, k = 1) => 'rgb(' + [c.r, c.g, c.b].map((v) => Math.round(255 * Math.pow(Math.min(1, v * k), 1 / 2.2))).join(',') + ')';
  function isle(y, t) {
    const P = proj(310, 0); if (!P) return; const x = P[0], h = H * .092 * (W < H ? .8 : 1);
    if (x < -h * 5 || x > W + h * 5) return;
    const cc = couleurCiel(), eau = true;
    normal(); g.save(); g.translate(x, y);
    const ile = () => { g.beginPath(); g.moveTo(-h * 4, 0); for (let i = -40; i <= 40; i++) g.lineTo(h * i * .1, -h * (1 - abs(i) / 40) * (.24 + .075 * sin(i * .3) + .038 * sin(i * 7.7))); g.lineTo(h * 4, 2); g.lineTo(-h * 4, 2); };
    const tour = () => { g.beginPath(); g.moveTo(-.15 * h, -.18 * h); g.lineTo(-.09 * h, -h); g.lineTo(.09 * h, -h); g.lineTo(.15 * h, -.18 * h); };
    // reflet sur la mer : la silhouette retournée, ridée et plus pâle
    // la photo du phare sur son îlot : lanterne à 1,16 h au-dessus de la mer (repères mesurés sur l'image)
    const ph = teinte('phare', cc, 2.5, 1.55), sc = ph ? 1.16 * h / 366 : 0;
    // la côte : la photo d'une île basse de granit, 8 h de long, posée sur la mer (son pied à 68 px sur 71)
    const co = teinte('cote', cc, 1.7, 1.1), cote = () => g.drawImage(co, -4 * h, -.36 * h * 68 / 71, 8 * h, .36 * h);
    const photoPhare = () => g.drawImage(ph, -192 * sc, -425 * sc, ph.width * sc, ph.height * sc);
    if (eau) { g.save(); g.scale(1, -.62); g.globalAlpha = .38; g.fillStyle = rgb(cc, .8); if (co) cote(); else { ile(); g.fill(); } if (ph) { g.globalAlpha = .3; photoPhare(); } else { tour(); g.fill(); } g.restore(); g.globalAlpha = 1; }
    g.fillStyle = rgb(cc, .78); if (co) cote(); else { ile(); g.fill(); }
    if (ph) { photoPhare(); line([[0, -1.33 * h], [0, -1.43 * h]], rgb(cc, .9), max(1, h * .012)); }
    else {
    // la tour : un côté plus éclairé, du côté du ciel le plus clair
    const grad = g.createLinearGradient(-.15 * h, 0, .15 * h, 0);
    grad.addColorStop(0, rgb(cc, cc.jour > .3 ? 2.1 : 1.15)); grad.addColorStop(1, rgb(cc, cc.jour > .3 ? 1.3 : .9));
    g.fillStyle = grad; tour(); g.fill();
    g.fillStyle = rgb(cc, .7); g.fillRect(-.15 * h, -1.06 * h, .3 * h, h * .08); g.fillRect(-.1 * h, -1.25 * h, .2 * h, .18 * h);
    line([[-.16 * h, -1.24 * h], [0, -1.36 * h], [.16 * h, -1.24 * h]], rgb(cc, .6), 3);
    }
    normal();
    if (getAstro(app.hour).sunAlt < .09) {
      light();
      // le faisceau tourne : visible dans l'air humide, plus fort par temps de brume ou de pluie
      const hum = .55 + .45 * clamp((app.cur.lCov || 0) + (app.cur.pInt || 0) * .6, 0, 1);
      const d = sin(t * .72) * W * .65, face = Math.pow(max(0, cos(t * .72)), 18), p = .27 + .73 * face;
      for (const [w, a] of [[.035, .09], [.08, .035], [.16, .012]]) {
        const lg = g.createLinearGradient(0, -h, d || 1, -h); lg.addColorStop(0, 'rgba(255,214,150,' + a * hum + ')'); lg.addColorStop(1, 'rgba(255,214,150,0)');
        g.fillStyle = lg; g.beginPath(); g.moveTo(0, -1.16 * h); g.lineTo(d, -1.17 * h - abs(d) * w); g.lineTo(d, -1.17 * h + abs(d) * w * .5); g.fill();
      }
      glow(0, -h * 1.16, h * .32, 'rgb(255,226,171)', p); g.fillStyle = '#ffe2ab'; g.fillRect(-h * .065, -1.21 * h, h * .13, .09 * h); emis = true;
      const pt = ph ? 1.43 : 1.36; // la pointe du paratonnerre
      // feu de Saint-Elme au paratonnerre quand l'orage est sur l'île
      if (stormOn && (performanceMode === '' || performanceMode === 'farfadets')) {
        const e = .5 + .5 * sin(t * 31) * sin(t * 7.3);
        for (let i = 0; i < 7; i++) { const a = -pi / 2 + (i - 3) * .32 + .1 * sin(t * 13 + i); line([[0, -pt * h], [cos(a) * h * .09 * (1 + .4 * sin(t * 23 + i)), -pt * h + sin(a) * h * .09]], SPECTRE.css(SPECTRE.ELME), 1, .5 + .4 * e); }
        glow(0, -(pt + .01) * h, h * .14, SPECTRE.css(SPECTRE.ELME), .55 + .35 * e);
      }
    }
    g.restore();
  }

  /* ── les concerts ── */
  // la photo de la méduse (luminance) teintée une fois par teinte, puis posée dans l'émission
  const meduses = new Map();
  function meduseTeinte(h) {
    const im = pret('meduse'); if (!im) return null; const k = (Math.round(h / 10) * 10) % 360;
    let c = meduses.get(k);
    if (!c) {
      c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
      x.drawImage(im, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = hsl(k, 64); x.fillRect(0, 0, c.width, c.height); meduses.set(k, c);
    }
    return c;
  }
  function jelly(x, y, r, h, T, haze) {
    if (r < .4) return; g.save(); g.translate(x, y); const pulse = sin(T * 1.8) * .13 + 1;
    glow(0, 0, r * 1.6, hsl(h, 55), .32 * haze);
    const im = meduseTeinte(h);
    if (im) {
      // l'ombrelle se contracte (plus large, plus basse) et les filaments ondulent : repères de l'image (bord à 133 px, demi-largeur 147 px)
      const s = r / 147; g.save(); g.transform(pulse, 0, .1 * sin(T * .9), 1 / Math.sqrt(pulse), 0, 0);
      if (LUM && g.lumiere && g.lumiere()) LUM.image(g.M, im, -151 * s, -133 * s, im.width * s, im.height * s, cl(.6 * haze));
      else { g.globalAlpha = cl(.6 * haze); g.drawImage(im, -151 * s, -133 * s, im.width * s, im.height * s); g.globalAlpha = 1; }
      emis = true; g.restore();
    }
    for (let j = 0; j < (im ? 1 : 9); j++) {
      const p = [];
      for (let i = 0; i <= 36; i++) { const a = i * pi / 36, u = cos(j * .24); p.push([r * pulse * cos(a) * (.65 + .35 * cos(j * .4)), r * (-sin(a) * .79 / pulse + .14 * u + .06 * sin(4 * a + T))]); }
      line(p, hsl(h + j * 4, 70), max(.6, r * .01), .22 * haze);
      if (j === 0) fire(p, h, max(.8, r * .018), (im ? .45 : .9) * haze);
    }
    for (let j = 0; j < 11; j++) {
      const p = [];
      for (let i = 0; i < 34; i++) { const u = i / 33; p.push([r * ((j - 5) * .167 * (1 - u * .45) + .28 * u * sin(T * 1.8 - 6 * u + j * .74) + .077 * sin(u * 14 + T + j)), r * (.09 + u * (1.46 + .47 * sin(j + T * .26)))]); }
      fire(p, h + 32 * sin(j), max(.6, r * .01), (.39 + .32 * sin(j * 4 + T)) * haze * (im ? .4 : 1)); glow(...p[33], r * .09, hsl(h, 70), .6 * haze);
    }
    g.restore();
  }
  function branch(x, y, l, a, depth, T, h, key) {
    const X = x + cos(a) * l, Y = y + sin(a) * l;
    fire(bolt([x, y], [X, Y], 3, .123, key), h + depth * 8, .5 + depth * .3, .85);
    if (depth === 0) { glow(X, Y, S * .03, hsl(h, 70), .55 + .3 * sin(T + key)); return; }
    for (const i of [-1, 1]) branch(X, Y, l * (.69 + .06 * sin(key + T)), a + i * (.36 + .24 * cos(T * .57 + key * .03)), depth - 1, T, h, key * 3 + i);
  }
  // le palais de givre : des prismes de glace hexagonaux (colonnes et plaques) en vraie 3D autour d'une lanterne ;
  // la lumière qui traverse les cristaux fait le halo de 22° (rouge dedans, bleuâtre dehors) et des parhélies
  let glace3D = null;   // GLACE (nimbus-glace.js) ; false : refusé, on garde les prismes dessinés
  function palais(cx, cy, t) {
    if (glace3D === null && LUM && pret('givre')) { try { glace3D = GLACE.creer(LUM.gl, pret('givre')); } catch (e) { console.warn(e); glace3D = false; } }
    if (glace3D && g.lumiere && g.lumiere()) return palaisDeGlace(cx, cy, t);
    // le halo garde ses 22° ; les cristaux restent à l'échelle de l'écran (en portrait, le halo déborde : il fait 44° de large)
    const f = foc(), rad = f * Math.tan(22 * DEG), cristaux = 11, rc = Math.min(rad, W * .42);
    // le halo de 22° autour de la lanterne
    for (let i = 0; i < 6; i++) {
      const rr = rad * (1 + i * .025), col = ['rgb(255,90,60)', 'rgb(255,170,80)', 'rgb(250,240,190)', 'rgb(180,230,255)', 'rgb(140,180,255)', 'rgb(120,140,255)'][i];
      g.beginPath(); g.arc(cx, cy, rr, 0, tau); g.lineWidth = max(1, rad * .018); g.strokeStyle = col; g.globalAlpha = .055 * (.7 + .3 * sin(t * .7)); g.stroke(); g.globalAlpha = 1; emis = true;
    }
    for (const s of [-1, 1]) glow(cx + s * rad * 1.03, cy, rad * .07, 'rgb(255,236,205)', .4);
    glow(cx, cy, rad * .35, 'rgb(205,226,255)', .14); glow(cx, cy, rad * .07, 'rgb(255,248,230)', .7);
    for (let k = 0; k < cristaux; k++) {
      const plaque = k % 3 === 0, ang = k / cristaux * tau + t * .11, rr = rc * (.55 + .25 * sin(k * 2.3));
      const X = cx + cos(ang) * rr, Y = cy + sin(ang) * rr * .42 + sin(t * .4 + k) * rc * .04, z = sin(ang);
      const sz = rc * (plaque ? .16 : .11) * (1 + .25 * z), hh = plaque ? sz * .25 : sz * 1.7;
      // rotation du cristal (deux axes)
      const a1 = t * (.3 + .05 * k) + k, a2 = .5 + .4 * sin(t * .2 + k), ca = cos(a1), sa = sin(a1), cb = cos(a2), sb = sin(a2);
      const P = [];
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) {
        const a = i * pi / 3; let px = cos(a) * sz, py = e * hh / 2, pz = sin(a) * sz;
        [px, pz] = [px * ca - pz * sa, px * sa + pz * ca]; [py, pz] = [py * cb - pz * sb, py * sb + pz * cb];
        const s2 = 1 / (1 + pz / (rad * 3)); P.push([X + px * s2, Y + py * s2, pz]);
      }
      const near = .55 + .45 * (z + 1) / 2;
      // faces : un éclat spectral quand une face renvoie la lanterne vers l'œil (la dispersion du prisme)
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6, nz = (P[i][2] + P[j][2]) / 2, eclat = Math.pow(max(0, sin(a1 * 2 + i * 1.05 + k)), 24);
        if (eclat > .05) { const c = SPECTRE.css(SPECTRE.couleur([[440 + 260 * ((i / 6 + k * .13 + t * .05) % 1), 1]])); glow((P[i][0] + P[j + 6][0]) / 2, (P[i][1] + P[j + 6][1]) / 2, sz * .5, c, eclat * near); }
        void nz;
      }
      const glace = pret('givre');
      if (glace) {
        // la glace elle-même : la plaque photographiée sur les deux bases, son cœur (bulles, fêlures) sur les faces vues
        const tri = (u, p, poly) => plaquer(glace, u, p, poly, .38 * near);
        const C0 = [0, 0], C1 = [0, 0]; for (let i = 0; i < 6; i++) { C0[0] += P[i][0] / 6; C0[1] += P[i][1] / 6; C1[0] += P[i + 6][0] / 6; C1[1] += P[i + 6][1] / 6; }
        for (let i = 0; i < 6; i++) {
          const j = (i + 1) % 6, a = P[i], b = P[j], c = P[i + 6], v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          if (v > 0) tri([[140, 150], [372, 150], [140, 362]], [a, b, c], [a, b, P[j + 6], c]);
        }
        for (const [o, C] of [[0, C0], [6, C1]]) tri([[256, 256], [475, 129.5], [475, 382.5]], [C, P[o], P[o + 1]], P.slice(o, o + 6));
      }
      const col = 'rgb(190,225,255)';
      for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; line([P[i], P[j]], col, .9, .55 * near); line([P[i + 6], P[j + 6]], col, .9, .55 * near); line([P[i], P[i + 6]], col, .8, .38 * near); }
    }
  }
  // les cristaux flottent autour de la lanterne sur trois étages, chacun à son allure : grandes colonnes devant et en bas, plaques qui
  // planent à plat (comme les vraies : c'est ce qui fait les parhélies), petites aiguilles au loin
  const PRISMES = Array.from({ length: 17 }, (_, i) => {
    const h = (k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, plaque = i % 3 === 1, grand = i % 5 === 0;
    return { plaque, ang: i * 2.39996, ray: .46 + .46 * h(1), haut: ((i * 7) % 17 / 8 - 1) * .80, vit: .055 + .012 * h(2), r: (plaque ? .110 + .075 * h(3) : .050 + .045 * h(3)) * (grand ? 1.45 : 1), al: plaque ? .10 + .16 * h(4) : 1.1 + 1.9 * h(4) * h(4), p: h(5) * 6.28, s: .10 + .16 * h(6), g: h(7) };
  });
  function palaisDeGlace(cx, cy, t) {
    const f = foc(), rad = f * Math.tan(22 * DEG), rc = Math.min(rad * .9, W * .47, H * .33), m = g.M; emis = true;
    LUM.lueur(m, cx, cy, rad, 'rgb(255,250,240)', .026 * (.85 + .15 * sin(t * .7)), 4);                                     // le halo de 22°
    for (const s of [-1, 1]) { LUM.lueur(m, cx + s * rad * 1.0, cy, rad * .05, 'rgb(255,120,70)', .10, 1); LUM.lueur(m, cx + s * rad * 1.035, cy, rad * .085, 'rgb(255,238,214)', .16, 1); }
    // la lanterne : une flamme dans un globe de glace, et l'air givré qu'elle allume
    const v = .92 + .08 * sin(t * 5.1) * sin(t * 3.3);
    LUM.lueur(m, cx, cy, rc * .95, 'rgb(255,206,140)', .075 * v, 0); LUM.lueur(m, cx, cy, rc * .20, 'rgb(255,226,176)', .42 * v, 0); LUM.lueur(m, cx, cy, rc * .055, 'rgb(255,250,236)', 1.0 * v, 0);
    const C = PRISMES.map((q) => {
      const a = q.ang + t * q.vit, R = q.ray * rc, b = .02 * rc * sin(t * .5 + q.p);
      return { x: cos(a) * R, y: q.haut * rc + b, z: sin(a) * R * .9, r: q.r * rc, h: q.r * rc * q.al, g: q.g, e: 1.25 * v,
        // une colonne tourne et bascule ; une plaque plane presque à l'horizontale et oscille comme une feuille
        a: q.p + t * q.s * 2.2, b: q.plaque ? .42 + .28 * sin(t * q.s * 2.6 + q.p) : .25 * sin(t * q.s + q.p), c: q.plaque ? .24 * sin(t * q.s * 2.1 + q.p * 2) : .75 * sin(q.p * 3) + .3 * sin(t * q.s * 1.3 + q.p) };
    }).sort((a, b) => a.z - b.z);
    LUM.glace((gl, w, h, k) => glace3D.dessiner(gl, w, h, k, C, { centre: [cx, cy], t, force: rc * .62 }));
  }
  // pose l'image sur un polygone (une face de prisme ou une base hexagonale) : les trois points u de l'image vont sur
  // les trois points q de l'écran (transformation affine), le polygone découpe
  function plaquer(im, u, q, poly, a) {
    const [u0, u1, u2] = u, [p0, p1, p2] = q;
    const a1 = u1[0] - u0[0], b1 = u1[1] - u0[1], a2 = u2[0] - u0[0], b2 = u2[1] - u0[1], det = a1 * b2 - a2 * b1; if (!det) return;
    const x1 = p1[0] - p0[0], y1 = p1[1] - p0[1], x2 = p2[0] - p0[0], y2 = p2[1] - p0[1];
    const A = (x1 * b2 - x2 * b1) / det, B = (y1 * b2 - y2 * b1) / det, Cc = (x2 * a1 - x1 * a2) / det, D = (y2 * a1 - y1 * a2) / det;
    g.save(); g.beginPath(); g.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0], poly[i][1]); g.closePath(); g.clip();
    g.transform(A, B, Cc, D, p0[0] - A * u0[0] - Cc * u0[1], p0[1] - B * u0[0] - D * u0[1]);
    g.globalAlpha = cl(a); g.drawImage(im, 0, 0); g.globalAlpha = 1; emis = true; g.restore();
  }
  function concert(k, y, t) {
    const base = proj(({ polar_song: 0, medusa: 287, orchard: 306, crystal: 246 })[k], 0); const bx = base ? base[0] : -W * 4;
    const por = W < H;
    if (k === 'polar_song') {
      // des cordes réparties sur la largeur visible (en portrait aussi), du rideau d'aurore au lac
      const n = por ? 9 : 15, sp = W / (n - 1) * (por ? 1.05 : .92);
      for (let i = 0; i < n; i++) {
        const x = (por ? W / 2 : bx) + (i - (n - 1) / 2) * sp, phase = t * .59 + i * .27, z = y - H * (.34 + .16 * sin(phase) + .07 * cos(2 * phase + t * .38)), v = y - H * .045;
        if (x < -40 || x > W + 40) continue;
        const h = 172 + 63 * sin(i * .23 + t * .2), on = Math.pow(.5 + .5 * cos(t * 2.2 + i * .9), 8), p = [];
        for (let j = 0; j <= 32; j++) { const q = j / 32; p.push([x + (1 - q) * sp * .4 * sin(phase + q * 3) + q * sp * .1 * sin(q * 9 + phase) + on * 2 * sin(j * 2.1 + t * 10), z + (v - z) * q]); }
        fire(p, h, .7 + on * 1.1, .14 + on * .46); glow(...p[0], S * .03, hsl(h, 70), .3); glow(...p[32], S * .02, hsl(h, 70), .5);
        if (on > .29) fire(bolt(p[0], [x + sp * .5 * sin(t), v], 5, .17, i + Math.floor(t * 5)), h + 20, 1.1, on);
      }
    } else if (k === 'medusa') {
      for (let i = 0; i < 7; i++) {
        const f2 = (i * .382 + t * .018) % 1, dist = .5 + .5 * sin(i * 12.7), r = S * (.03 + .05 * dist);
        const x = (por ? W / 2 : bx) + W * (.135 * (i - 3) * (por ? 1.6 : 1) + .062 * sin(t * .4 + i * 17)), Y = y - H * (.08 + f2 * .62);
        // les plus lointaines (petites) sont voilées par la brume de mer
        jelly(x, Y, r * ease(0, .085, f2) * (1 - ease(.9, 1, f2)), 182 + 112 * (.5 + .5 * sin(i * 3 + t * .24)), t + i * 31, .45 + .55 * dist);
      }
    } else if (k === 'orchard') {
      const n = por ? 3 : 5;
      for (let i = 0; i < n; i++) { const j = i - (n - 1) / 2, u = t * .53 + j * 1.7, r = S * (.1 + .045 * cos(u)) * (por ? 1.25 : 1); branch((por ? W / 2 : bx) + j * W * (por ? .3 : .173), y + S * .06, r, -pi / 2 + .12 * sin(u), 5, t + j, 24 + 116 * (1 + sin(t * .27 + j)), 202 + j * 73); }
    } else if (k === 'crystal') {
      palais(por ? W / 2 : bx, y - H * (por ? .3 : .36), t);
    }
  }
  function farfadetsDessin(y) {
    const PIED = SPECTRE.css(SPECTRE.FARFADET_PIED), TETE = SPECTRE.css(SPECTRE.FARFADET);
    for (const e of fars) {
      const q = showAge - e.at; if (q < 0 || q > .32) continue;
      const a = Math.exp(-q * 14) * (q < .015 ? q / .015 : 1), f = foc(), d = e.d;
      const x = e.x * W, h = (z) => y - f * Math.tan(Math.atan(z / d) - 0) ; // hauteur z km à d km
      const y85 = h(85), y60 = h(60), y45 = h(45), w = f * 30 / d;
      for (let i = 0; i < e.n; i++) {
        const dx = (i - (e.n - 1) / 2) * w * .5 + sin(e.seed + i) * w * .2;
        // la tête rouge en couronne, les filaments qui pendent jusqu'au pied bleu
        glow(x + dx, y60 + (y85 - y60) * .3, w * .6, TETE, a);
        for (let j = 0; j < 5; j++) line(bolt([x + dx + (j - 2) * w * .12, y60], [x + dx + (j - 2) * w * .22, y45], 3, .2, e.seed + i * 7 + j), j % 2 ? TETE : PIED, 1.6, a * .8);
        line([[x + dx, y85], [x + dx - w * .2, y60], [x + dx + w * .2, y60], [x + dx, y85]], TETE, 1, a * .35);
      }
    }
    fars = fars.filter((e) => showAge - e.at < .5);
  }

  function paint(st) {
    const k = performanceMode;
    W = innerWidth; H = innerHeight; S = min(W, H);
    if (!k && !bolts.length && !signals.length && app.site !== 'belle' && !fars.length && !paint.lucioles) { if (LUM) finLumiere(st); return; }
    g = contexteCiel(); emis = false;
    const y = horizonY();
    fx.painted = true; g.save();
    if (app.site === 'belle') isle(y, st.realTime);
    light();
    if (k && !['genesis', 'farfadets'].includes(k)) concert(k, y, showAge);
    for (const e of signals) {
      const u = (showAge - e.at) / 3.2, r = u * S * .28; if (u >= 1) continue;
      const p = []; for (let i = 0; i <= 144; i++) { const a = i * pi / 72, d = r * (.84 + .16 * sin(a * 7 + u * 7)); p.push([e.x * W + d * cos(a), e.y * H + d * sin(a)]); }
      fire(p, e.h, 1.3, 1 - u);
    }
    signals = signals.filter((e) => showAge - e.at < 3.2);
    farfadetsDessin(y);
    for (const e of bolts) {
      const q = showAge - e.at, x = e.x * W, Y = e.y * H, X0 = e.org[0] * W, Y0 = e.org[1] * H;
      const loin = e.d > 30 ? .35 : e.d > 10 ? .65 : 1, col = e.hue != null ? hsl(e.hue, 66) : EC;
      if (e.genre === 'nuage') {
        // éclair dans le nuage : une araignée horizontale qui s'allume par saccades
        const w = (exp(-q * 7) + .5 * exp(-((q - .12) ** 2) * 500)) * loin;
        const k2 = min(1, sqrt(10 / e.d)), L2 = S * .25 * k2;
        if (e.d > 30) {
          // un orage sous l'horizon : on ne voit le nuage que quand il s'allume de l'intérieur (tour et enclume)
          const f = foc(), hTop = f * 15 / e.d, base = horizonY();
          for (let i = 0; i < 9; i++) { const u = i / 8; glow(x + (u - .5) * hTop * .5, base - hTop * (.2 + .6 * u), hTop * (.8 + .4 * u), ECH, .45 * w); }
          for (let i = 0; i < 7; i++) glow(x + (i - 3) * hTop * .45, base - hTop * 1.02, hTop * .7, ECH, .32 * w);
        }
        const p = bolt([x - L2, Y + L2 * .08], [x + L2, Y - L2 * .12], 6, .2, e.seed);
        tree(p, col, S * .0022 * loin * k2, w * .8, e.seed, 7, w * .6);
        glow(x, Y, S * .3 * k2, ECH, .35 * w);
        continue;
      }
      // traceur par bonds (≈ 30 ms) : un trait faible qui descend
      const lead = cl(q / .03), p = bolt([X0, Y0], [x, Y], 7, .163, e.seed);
      if (q < .03) { fire(p.slice(0, max(2, Math.ceil(p.length * lead))), ECH, S * .0012, .5 * loin); continue; }
      // arc en retour et arcs subséquents : chaque coup rallume le même canal, sans ses branches
      let w = 0; for (const c of e.coups) { const u = q - .03 - c; if (u >= 0) w = max(w, exp(-u * 17) * (c ? .8 : 1)); }
      const reste = exp(-(q - .03) * 4.5);
      const W0 = S * .0038 * (e.sup ? 1.8 : 1) * loin;
      if (w > .02) { tree(p, col, W0, min(1.3, w * 1.25) * loin, e.seed, e.sup ? 18 : 12, (q - .03 < .06 ? 1 : 0) * loin); glow(...p[0], S * .35, ECH, .38 * w * loin); glow(x, Y, S * .14, ECH, w * .75 * loin); }
      // les perles : le canal qui refroidit se brise en grains lumineux
      if (q > .12) { for (let i = 2; i < p.length - 1; i += 3) { const b = reste * (.5 + .5 * sin(i * 7.1 + e.seed)); if (b > .03) glow(...p[i], S * .006, 'rgb(255,210,190)', b * .9 * loin); } }
    }
    bolts = bolts.filter((e) => showAge - e.at < .95);
    // la charge du super-éclair, sous le doigt
    if (charge && charge.n > .1) { const c = charge; glow(c.x * W, c.y * H, S * .05 * (1 + c.n), ECH, .25 + .35 * c.n * (.7 + .3 * sin(showAge * 40))); }
    g.restore(); normal();
    if (emis || bolts.length) lumVu = showAge;
    finLumiere(st);
  }
  function finLumiere(st) {
    if (!LUM) return;
    const actif = showAge - lumVu < .8;
    if (!actif) { if (!lumCanvas.hidden) { lumCanvas.hidden = true; LUM.effacer(); } LUM.debut(); return; }
    lumCanvas.hidden = false;
    const nuit = clamp(st.night + .25 * (1 - ease(-.05, .2, st.sunDir[1])), 0, 1);
    const eau = st.siteIdx === 1 || st.siteIdx === 3;
    const teinte = eau ? [.42, .55, .7] : ['laponie', 'alpes', 'chamonix', 'tromso'].includes(app.site) ? [.85, .9, 1] : [.45, .5, .38];
    const hy = horizonY() / H;
    LUM.rendre({ dt: dtImage, expo: (.9 + .1 * nuit) * (st.exposure / 1.05) * masterFlash / .6, nuit, halo: .9, horizon: hy, eau, portee: .55, teinte, persistance: 1 });
    LUM.debut(); dtImage = 0;
  }
  function reset() { bolts = []; signals = []; fars = []; carnet = []; tick = -1; mag = 0; showAge = 0; lumVu = -10; if (LUM) LUM.effacer(); stormAt = 2; step.premier = false; carnetEl.hidden = true; }
  return { step, trigger, paint, reset, charger(x, y) { charge = { x, y, t0: showAge, n: 0 }; }, lacher() { const c = charge; charge = null; return c; }, get charge() { return charge; }, rgbSilhouette: couleurCiel };
})();

/* ═════════════ 4. Le catalogue unique (onglet Scènes) ═════════════ */
// Les salles de la foudre : une par famille (règle de tri du lot 5, détail dans NOTES.md)
const SALLES = [
  ['fun', 'La nuit des ferrailleurs', 'Pulvérise neuf jouets. Maintiens pour carboniser, balaie pour enchaîner.'],
  ['ball', 'La sphère captive', 'Le plasma suit chacun de tes doigts. Rapproche-les pour nouer un pont de lumière.'],
  ['lab', 'Le cabinet des arcs', 'Deux électrodes, quatre expériences et le temps au ralenti.'],
  ['iris', 'L’iris électrique', 'Un kaléidoscope vivant. Écarte deux doigts pour le déployer.'],
  ['a6-1', 'La cour aux éclairs', 'Sept machines, six réactions secrètes selon l’ordre de tes tirs.'],
  ['a6-3', 'Spectre', 'Rosaces, doubles hélices et nappes lydiennes. Glisse pour tisser un ruban.'],
  ['a6-4', 'Prisme', 'Cristaux, fractures et percussions doriennes.'],
  ['a6-5', 'La régie libre', 'Huit touches, un verrou et sept combinaisons secrètes.'],
];
const CIEL_ORDRE = ['nuages', 'dream', 'clear_dawn', 'story_aubrac', 'bow', 'rose', 'sea', 'lenticular_dusk', 'cb_anvil', 'autumn_rain', 'winter_snow', 'diamond_dust', 'full_moon_eq', 'aurora', 'sylve', 'meteors', 'nebula', 'eclipse_soleil', 'eclipse_lune'];
const CATALOGUE = {
  carte(id, nom, desc, img, actif, clic) {
    const b = document.createElement('button'); b.className = 'carte' + (actif ? ' active' : ''); b.setAttribute('aria-pressed', String(!!actif));
    b.innerHTML = '<span class="carte-img" style="background-image:url(\'' + img + '\')"></span><b>' + nom + '</b><small>' + desc + '</small>';
    b.title = desc; b.onclick = clic; return b;
  },
  rendre() {
    const vign = (id) => theatrePics[id] || photos[id] || EGIDE_VIGNETTES[id] || theatrePics['cb_anvil_1'];
    const rang = (box, items) => { const el = $(box); el.replaceChildren(...items); };
    const a = app.activePreset;
    rang('concerts', theatre.map(([id, n, d]) => this.carte(id, n, d.split(' · ')[1] || d, vign(id === 'farfadets' ? 'cb_anvil_2' : id), a === id && !salle, () => pickScene(id))));
    rang('presetGrid', CIEL_ORDRE.filter((id) => PRESETS.some((q) => q.id === id)).map((id) => { const p = PRESETS.find((q) => q.id === id); return this.carte(id, p.name, p.desc.split(' · ').slice(-1)[0], vign(id), a === id && !salle, () => pickScene(id)); }));
    rang('islandList', Object.keys(BELLE).map((c) => { const id = 'ile_' + c; return this.carte(id, BELLE_TEXTES[c][0], BELLE_TEXTES[c][1], theatrePics[id] || photos[{ reference: 'rose', both: 'clear_dawn', croissant: 'full_moon_eq', lastray: 'cb_anvil', overcast: 'autumn_rain', grele: 'winter_snow' }[c]], a === id && !salle, () => pickScene(id)); }));
    rang('sallesFoudre', SALLES.map(([id, n, d]) => this.carte(id, n, d, EGIDE_VIGNETTES[id] || vign('cb_anvil'), salle === id, () => ouvrirSalle(id))));
  },
};
function renderPresets() { CATALOGUE.rendre(); }

/* ═════════════ 5. Les salles de la foudre ═════════════ */
let salle = null, archive = null;
const salleBar = document.getElementById('salleBar');
function ouvrirSalle(id) {
  fermerSalle(true); stopTrip(); toggleDrawer(false);
  salle = id; annex = true; // le ciel se met en pause (frame() saute les images quand annex est vrai)
  if (audio.ctx && audio.enabled) audio.ctx.suspend();
  $('salleTitre').textContent = SALLES.find((s) => s[0] === id)[1];
  document.body.classList.add('en-salle'); salleBar.hidden = false;
  if (!id.includes('-')) { FOUDRE.ouvrir(id, { son: audio.enabled, eclat: masterFlash }); }
  else {
    archive = document.createElement('iframe'); archive.id = 'archive'; archive.title = $('salleTitre').textContent;
    archive.onload = () => {
      try {
        const w = archive.contentWindow, d = archive.contentDocument;
        d.querySelector('[data-s="' + id.split('-')[1] + '"]')?.click();
        w.nimbusRegle?.({ son: audio.enabled, eclat: masterFlash / .6 });
        w.focus();
      } catch (e) { console.warn(e); }
    };
    archive.srcdoc = NIMBUS_ARCHIVE; document.body.append(archive);
  }
  CATALOGUE.rendre(); demanderEveil();
}
function fermerSalle(silence) {
  if (!salle) return;
  if (archive) { try { archive.contentWindow.shut?.(); } catch (e) { /* */ } archive.remove(); archive = null; }
  FOUDRE.fermer();
  salle = null; annex = null; salleBar.hidden = true; document.body.classList.remove('en-salle');
  lastFrame = performance.now(); if (audio.enabled && audio.ctx) audio.ctx.resume();
  if (!silence) { wakeHud(); CATALOGUE.rendre(); }
}
function reglerSalles() {
  if (!salle) return;
  if (archive) { try { archive.contentWindow.nimbusRegle?.({ son: audio.enabled, eclat: masterFlash / .6 }); } catch (e) { /* */ } }
  else FOUDRE.regler({ son: audio.enabled, eclat: masterFlash });
}
$('salleRetour').onclick = () => fermerSalle();
$('salleSon').onclick = () => { $('btnAudio').click(); };
$('salleEcran').onclick = () => { $('btnFs').click(); };

/* ═════════════ 6. Boutons, réglages, éveil ═════════════ */
function updateStorm() { $('boltToggle').classList.toggle('active', stormOn); $('boltToggle').setAttribute('aria-pressed', String(stormOn)); }
$('boltToggle').onclick = () => {
  stormOn = !stormOn; updateStorm(); stormAt = showAge + 3;
  if (stormOn) { stageFX.trigger(.54, .72, true); showToast('Foudre active · touche le sol pour viser, le ciel pour un éclair dans le nuage, maintiens pour charger.'); }
  else showToast('Foudre désactivée');
};
$('flashStrength').oninput = (e) => { masterFlash = +e.target.value / 100; $('valFlash').textContent = e.target.value + ' %'; reglerSalles(); };
$('playShow').onclick = () => { trip = true; leg = route.indexOf('polar_song'); journey = 0; applyPreset(route[leg], true); setPlaying(true); toggleDrawer(false); };
// son : un seul interrupteur pour tout le module
$('btnAudio').addEventListener('click', () => setTimeout(() => { $('salleSon').setAttribute('aria-pressed', String(audio.enabled)); $('salleSon').classList.toggle('active', audio.enabled); if (salle && audio.ctx) audio.ctx.suspend(); reglerSalles(); }, 0));
// garder l'écran allumé pendant qu'on regarde (Wake Lock), le rendre quand la page se cache
let eveil = null;
async function demanderEveil() { try { if ('wakeLock' in navigator && !eveil && !document.hidden) { eveil = await navigator.wakeLock.request('screen'); eveil.addEventListener('release', () => { eveil = null; }); } } catch (e) { eveil = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) demanderEveil(); FOUDRE.pause(document.hidden); });
addEventListener('pointerdown', demanderEveil, { once: true });

window.returnSky = () => fermerSalle();
window.nimbusBack = () => {
  if (salle) { fermerSalle(); return true; }
  if (app.drawerOpen) { toggleDrawer(false); return true; }
  if (app.uiHidden) { setUiHidden(false); return true; }
  if (trip) { stopTrip(); wakeHud(); return true; }
  return false;
};
window.voyagesBack = window.nimbusBack;   // le contrat commun de la boutique (socle/retour.js)
window.nimbusSleep = (hidden) => { if (salle) FOUDRE.pause(hidden); else if (audio.enabled && audio.ctx) hidden ? audio.ctx.suspend() : audio.ctx.resume(); };
if (window.NimbusFiles) $('btnFs').hidden = true;
window.skyFull = () => { if (!window.NimbusFiles) $('btnFs').click(); };
boot();
CATALOGUE.rendre();
// ouverture directe depuis la boutique de Voyages (nimbus/index.html#egide) : la cour aux éclairs, la salle d'Égide
if (location.hash === '#egide') ouvrirSalle('a6-1');
