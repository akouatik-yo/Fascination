/* Voyages — briques/sable · l'Archipel suspendu : la simulation, sans DOM (lancée dans le même worker que le noyau).
   SABLE_SUSPENDU() → { Monde(graine), emballer(m), deballer(m, octets), PLATEAUX, BASSIN, ... }

   Cinq plateaux pendus chacun par une chaîne à un bras d'un mât de bronze, les uns sous les autres et décalés.
   Chaque plateau pivote sur l'axe de son anse (une articulation à mi-profondeur) : une quille pendue dessous le
   ramène à l'horizontale, un loquet à friction le retient. Le sable s'y accumule (champ de hauteur 64 × 32 dans
   le repère du plateau) ; tant que le loquet tient, le plateau penche à petits coups (glissement collé : le moment
   du sable dépasse la friction, la pente saute d'un demi-degré, la chaîne frémit, quelques grains filent au bord
   bas) ; quand le moment dépasse le seuil du loquet (qui respire lentement), ou que la charge l'écrase, le plateau
   bascule librement : inertie, butée, oscillation amortie. Le sable glisse par-dessus le rebord en rideau, tombe
   sur les plateaux du dessous (qui peuvent basculer à leur tour) ou dans le bassin. Vidé, le plateau revient.

   L'eau : un nuage qui dérive arrose les plateaux à débit variable. L'eau s'infiltre dans la peau du sable
   (cohésion capillaire : la pente tient jusqu'à ~70°), ruisselle quand le sable est gorgé, creuse des ravines,
   déborde en gouttes chargées de sable qui bâtissent des tours en gouttes sur le plateau du dessous ; noyé, le
   sable coule comme une boue ; en séchant, il s'effondre. L'eau pèse : la pluie fait basculer plus tôt.

   Le bassin : une vitrine vue en coupe (automate granulaire 2D de 256 × 106 cases) qui recueille tout ce qui
   tombe ; chaque plateau teinte son sable d'une couleur qui dérive lentement, chaque basculement y dépose une
   couche ; l'eau y descend en fronts humides, le sable mouillé tient en parois et surplombs, le sable noyé glisse
   en lobes ; une vidange lente par le fond (deux orifices qui alternent ; chaque case vidée envoie un vide qui
   remonte d'un coup le long d'une marche au hasard, diffusion des vides de Litwiniszyn) tire les couches en entonnoirs. Le sable
   vidé remonte par un tourbillon autour du mât et retombe en filet sur le plateau du haut : la scène tourne sans fin.

   Écrit pour Voyages. Méthodes publiées : angle de talus et hystérésis (Bagnold ; Forterre et Pouliquen),
   cohésion capillaire du sable humide (Hornbaker et al. 1997 ; Pakpour et al. 2012, « How to construct the
   perfect sandcastle »), tours en gouttes (drip castles) ; automate granulaire à glissements diagonaux et
   roulements (Gardner ; comme s-sable.js de Fascinations) ; glissement collé et friction de Coulomb ;
   écoulement en entonnoir d'un silo à débit constant (Beverloo et al. 1961). */
function SABLE_SUSPENDU() {
  'use strict';
  const SIM_DT = 1 / 60, GR = 9.8;
  const NXp = 64, NZp = 40, NC = NXp * NZp;
  const RIM = 0.07, RIM_BOUT = 0.05, ENCOCHE = 0.18, VIDE = -0.7;   // rebords de 7 cm devant et derrière, murets de 5 cm aux bouts percés d'un bec
  const TAN_LISSE = 0.36, EP_LISSE = 0.03;   // une couche mince glisse sur le bronze lisse dès ~20°
  const TAN_DYN = 0.6, TAN_START = 0.76;
  const COH = 2.3, NOYE = -0.3;            // supplément de tangente du sable humide (~72°) ; sable noyé : boue
  const POR = 0.35, PEAU_EAU = 0.06, RHO_EAU = 0.62, PEAU = 0.02;
  const MAT = { x: 0, z: -1.0 };            // le mât, derrière la pile
  const SOURCE_Y = 7.2, NUAGE_Y = 7.95, MER = -2.95;
  const GM = 1.6e-5;                        // volume porté par un grain de rideau (m³)
  const S2 = Math.SQRT2, DIST = [1, 1, 1, 1, S2, S2, S2, S2];
  const OFF = [1, -1, NXp, -NXp, NXp + 1, NXp - 1, -NXp + 1, -NXp - 1];

  // les plateaux : pivot (x, y), largeur hors tout ; quille (moment de rappel), seuil du loquet, charge qui l'écrase
  const PLATEAUX = [
    { x: 0.0, y: 5.55, W: 1.6, seuil: 0.0165, cap: 0.14, chaine: 0.55 },
    { x: -0.75, y: 4.3, W: 1.9, seuil: 0.016, cap: 0.17, chaine: 0.58 },
    { x: 1.0, y: 3.05, W: 1.9, seuil: 0.016, cap: 0.17, chaine: 0.6 },
    { x: -0.8, y: 1.8, W: 2.1, seuil: 0.021, cap: 0.21, chaine: 0.6 },
    { x: 0.6, y: 0.7, W: 2.2, seuil: 0.026, cap: 0.25, chaine: 0.62 },
  ];
  const NP = PLATEAUX.length;
  PLATEAUX.forEach((p, k) => {
    p.quille = p.seuil * 0.7;                         // moment de rappel de la quille : faible, le plateau relâché part jusqu'à la butée
    p.ecrase = p.cap;                                 // la charge (en volume) qui écrase le loquet : il part d'un côté ou de l'autre
    p.dx = p.W / (NXp - 2); p.D = p.dx * (NZp - 2);
    p.anse = p.D * 0.5 + 0.07;                       // hauteur du sommet de l'anse au-dessus du pivot
    p.bras = p.y + p.anse + p.chaine;                 // hauteur du bras qui tient la chaîne
    p.dq = 0.42 + 0.03 * k;                           // profondeur de la quille sous le pivot
    p.Mq = p.quille / p.dq;                           // masse (en volume de sable) de la quille et du plateau
    p.Iq = p.Mq * p.dq * p.dq + 0.03 * p.W * p.W / 12 + 0.004;
    p.Lp = p.anse + p.chaine;                         // longueur du pendule
  });
  // le bassin vitré, vu en coupe
  // prof : la profondeur qui donne son volume à une case ; vue : l'épaisseur visible entre les deux verres ; auge : la trémie
  const BASSIN = { x0: -2.25, x1: 2.25, y0: -2.5, y1: -0.62, prof: 0.8, vue: 0.34, auge: 0.4, NX: 256 };
  BASSIN.c = (BASSIN.x1 - BASSIN.x0) / BASSIN.NX;
  BASSIN.NY = Math.floor((BASSIN.y1 - BASSIN.y0) / BASSIN.c);
  BASSIN.vol = BASSIN.c * BASSIN.c * BASSIN.prof;
  const BW = BASSIN.NX, BH = BASSIN.NY, BN = BW * BH;
  BASSIN.orifices = [Math.round(BW * 0.31), Math.round(BW * 0.69)];
  // une palette sobre, en boucle : ivoire, ocre doré, terre cuite, prune, gris d'ardoise, olive
  const PALETTE = [[224, 208, 178], [206, 150, 78], [178, 92, 56], [132, 88, 100], [118, 118, 122], [138, 136, 98]];
  function teinte(ph, out) {
    const t = ((ph % 1) + 1) % 1 * PALETTE.length, i = Math.floor(t), f = t - i, a = PALETTE[i], b = PALETTE[(i + 1) % PALETTE.length];
    const u = f * f * (3 - 2 * f);
    out[0] = a[0] + (b[0] - a[0]) * u; out[1] = a[1] + (b[1] - a[1]) * u; out[2] = a[2] + (b[2] - a[2]) * u;
    return out;
  }
  const emballe = (r, g, b) => (Math.max(1, Math.min(255, r | 0)) << 16) + (Math.max(1, Math.min(255, g | 0)) << 8) + Math.max(1, Math.min(255, b | 0));
  const lisse = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  function hasard(graine) {
    let s = (graine >>> 0) || 0x9e3779b9;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  // la cohésion du sable selon son humidité (fraction des pores de la peau) et l'eau libre posée dessus
  function coh(e, w) {
    if (w > 0.004) return NOYE;
    if (e < 0.06) return 0;
    if (e < 0.3) return COH * lisse((e - 0.06) / 0.24);
    if (e < 0.82) return COH;
    return COH - (COH - NOYE) * lisse((e - 0.82) / 0.18);
  }

  function Monde(graine) {
    const rnd = hasard(graine || 11);
    const N = NP * NC;
    const h = new Float32Array(N), sand = new Float32Array(N), bed = new Float32Array(N), ox = new Float32Array(N), oz = new Float32Array(N);
    const cr = new Float32Array(N), cg = new Float32Array(N), cb = new Float32Array(N);
    const eau = new Float32Array(N), w = new Float32Array(N), sed = new Float32Array(N), frais = new Float32Array(N), coule = new Float32Array(N);
    const tanS = new Float32Array(N), eveil = new Uint8Array(N), vide = new Uint8Array(NC);
    const sp = new Float32Array(N), spR = new Float32Array(N), spG = new Float32Array(N), spB = new Float32Array(N), spE = new Float32Array(N);
    const wp = new Float32Array(N), wpS = new Float32Array(N);
    const bouge = new Int32Array(4096); let nBouge = 0;
    const ex = new Float32Array(8);
    const stats = { recuPl: new Array(NP).fill(0), bassinRecu: 0, bascules: 0, parPlateau: new Array(NP).fill(0), declenche: 0, aval: 0, coups: 0, chaineMax: 0, enChaine: 0, gouttes: 0, perdu: 0, vidange: 0, recu: 0, pluie: 0, effondre: 0 };
    const journal = [];   // les basculements récents (temps, plateau, côté, volume)
    const M = { scene: 'archipel', suspendu: true, stats, journal, evts: [], rafale: 0, vent: 0.35, secheK: 1, avalFrame: 0 };

    /* ── la géométrie des plateaux dans leur repère ── */
    for (let k = 0; k < NP; k++) {
      const p = PLATEAUX[k], b = k * NC;
      for (let z = 0; z < NZp; z++) for (let x = 0; x < NXp; x++) {
        const c = z * NXp + x, i = b + c;
        const v = x === 0 || z === 0 || x === NXp - 1 || z === NZp - 1, r = !v && (z === 1 || z === NZp - 2), rb = !v && !r && (x === 1 || x === NXp - 2);
        if (k === 0) vide[c] = v ? 1 : 0;
        // rebords : devant et derrière, et aux deux bouts des murets percés d'un bec : le plateau se vide par ses becs
        const bec = rb && Math.abs((z - (NZp - 1) / 2) * p.dx) < ENCOCHE;
        bed[i] = v ? VIDE : r ? RIM : rb ? (bec ? 0.003 : RIM_BOUT) : 0; h[i] = bed[i];
        ox[i] = (x - (NXp - 1) / 2) * p.dx; oz[i] = (z - (NZp - 1) / 2) * p.dx;
        tanS[i] = TAN_START + 0.06 * (rnd() - 0.5) + 0.03 * Math.sin(x * 0.7 + z * 1.3 + k);
      }
    }
    // l'état mécanique de chaque plateau
    const PL = PLATEAUX.map((p, k) => ({
      k, th: 0, om: 0, loquet: true, colle: true, th0: 0, A: 0, B: 0, Ms: 0, Is: 0, tq: 0, thW: 0,
      sx: 0, sz: 0, vsx: 0, vsz: 0, yo: 0, vyo: 0, frisson: 0.2, tPenche: 0, tension: 0, secousse: 0, recu: 0, tRelache: -99, tLoquet: 0,
      pivot: [p.x, p.y, 0], cos: 1, sin: 0, rel: p.seuil, cascade: 0, couleur: [0, 0, 0], phase: k * 0.2 + 0.05,
    }));

    /* ── le bassin : automate granulaire en coupe ── */
    const occ = new Uint8Array(BN), bR = new Uint8Array(BN), bG = new Uint8Array(BN), bB = new Uint8Array(BN), moi = new Uint8Array(BN), tag = new Uint8Array(BN);
    const top = new Int16Array(BW), acc = new Float32Array(BW), accR = new Float32Array(BW), accG = new Float32Array(BW), accB = new Float32Array(BW), accE = new Float32Array(BW), accW = new Float32Array(BW);
    let niveauB = 0.55, parite = 0, orifice = 0, ouvert = [1, 0], tOrifice = 170, debitV = 1, debitVc = 1, tDebitV = 60, accVid = 0;

    /* ── le tourbillon et le filet ── */
    let reserve = 0.12, accFilet = 0, tFilet = 0;
    const transit = [];            // [arrivée, volume, r, g, b] : le sable vidé qui remonte
    const couleursVortex = new Float32Array(64 * 3); let nCV = 0;
    const src = { x: PLATEAUX[0].x, z: 0 }, cible = { x: PLATEAUX[0].x, z: 0 };
    let tire = false, auto = true, derniereMain = -1e9, tChoix = 8;
    let env = 1, envC = 1, envT = 30, debitMul = 1, ventMul = 1;
    const couleurFilet = [236, 226, 206];

    /* ── la pluie ── */
    const nuage = { x: -0.3, z: 0.05, cx: -0.3, cz: 0.05, niveau: 0.6, cible: 0.6, tC: 25, tPos: 0, regle: 'auto', main: -1e9, giboulee: 0 };
    let accPluie = 0, accNuee = 0, accPous = 0;
    const NIVEAUX = { arret: 0, lente: 0.35, moyenne: 1, averse: 2.3 };

    let temps = 0, decal = 0, sens = 0;

    /* ═════ outils de repère ═════ */
    function pose(k) {
      const p = PLATEAUX[k], s = PL[k];
      s.pivot[0] = p.x + s.sx; s.pivot[1] = p.y + s.yo; s.pivot[2] = s.sz;
      s.cos = Math.cos(s.th); s.sin = Math.sin(s.th);
    }
    // monde → plateau (rotation de -θ autour de z)
    function versLocal(k, x, y, z, o) {
      const s = PL[k], dx = x - s.pivot[0], dy = y - s.pivot[1];
      o[0] = s.cos * dx + s.sin * dy; o[1] = -s.sin * dx + s.cos * dy; o[2] = z - s.pivot[2];
    }
    function versMonde(k, lx, ly, lz, o) {
      const s = PL[k];
      o[0] = s.pivot[0] + s.cos * lx - s.sin * ly; o[1] = s.pivot[1] + s.sin * lx + s.cos * ly; o[2] = s.pivot[2] + lz;
    }
    // hauteur du sable dans le repère du plateau ; -1e9 hors du plateau
    function hLocal(k, lx, lz) {
      const p = PLATEAUX[k];
      if (Math.abs(lx) > p.W * 0.5 || Math.abs(lz) > p.D * 0.5) return -1e9;
      let gx = lx / p.dx + (NXp - 1) / 2, gz = lz / p.dx + (NZp - 1) / 2;
      gx = Math.max(1, Math.min(NXp - 2.001, gx)); gz = Math.max(1, Math.min(NZp - 2.001, gz));
      const x0 = gx | 0, z0 = gz | 0, fx = gx - x0, fz = gz - z0, i = k * NC + z0 * NXp + x0;
      const a = h[i] + (h[i + 1] - h[i]) * fx, c = h[i + NXp] + (h[i + NXp + 1] - h[i + NXp]) * fx;
      return a + (c - a) * fz;
    }
    function reveil(i) {
      eveil[i] = 1; eveil[i + 1] = 1; eveil[i - 1] = 1; eveil[i + NXp] = 1; eveil[i - NXp] = 1;
      eveil[i + NXp + 1] = 1; eveil[i + NXp - 1] = 1; eveil[i - NXp + 1] = 1; eveil[i - NXp - 1] = 1;
    }
    // ajouter du sable (et son eau) dans une case : la couleur se mêle à la peau
    function ajoute(i, dm, r, g, b, e, fr) {
      const s = sand[i], c = s < PEAU ? s : PEAU, ce = s < PEAU_EAU ? s : PEAU_EAU, t = c + dm;
      cr[i] = (cr[i] * c + r * dm) / t; cg[i] = (cg[i] * c + g * dm) / t; cb[i] = (cb[i] * c + b * dm) / t;
      eau[i] = Math.min(1, (eau[i] * ce + e * dm) / (ce + dm));
      sand[i] = s + dm; h[i] += dm;
      if (fr > frais[i]) frais[i] = fr;
      reveil(i);
    }
    // dépôt d'un volume au point local (lx, lz), noyau 3 × 3
    function deposePl(k, lx, lz, vol, r, g, b, e, fr, strict) {
      const p = PLATEAUX[k];
      let x0 = Math.round(lx / p.dx + (NXp - 1) / 2), z0 = Math.round(lz / p.dx + (NZp - 1) / 2);
      if (x0 < 1 || z0 < 1 || x0 > NXp - 2 || z0 > NZp - 2) { if (strict) return false; x0 = Math.max(1, Math.min(NXp - 2, x0)); z0 = Math.max(1, Math.min(NZp - 2, z0)); }
      const hpc = vol / (p.dx * p.dx), base = k * NC;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        let x = x0 + dx, z = z0 + dz;
        if (x < 1) x = 1; if (x > NXp - 2) x = NXp - 2; if (z < 1) z = 1; if (z > NZp - 2) z = NZp - 2;
        const wgt = (dx === 0 ? 2 : 1) * (dz === 0 ? 2 : 1);
        ajoute(base + z * NXp + x, (hpc * wgt) / 16, r, g, b, e, fr);
      }
      return true;
    }
    function eauPl(k, lx, lz, vol) {
      const p = PLATEAUX[k];
      const x = Math.round(lx / p.dx + (NXp - 1) / 2), z = Math.round(lz / p.dx + (NZp - 1) / 2);
      if (x < 1 || z < 1 || x > NXp - 2 || z > NZp - 2) return;
      const i = k * NC + z * NXp + x; w[i] += vol / (p.dx * p.dx); eveil[i] = 1;
    }

    /* ═════ le sable sur un plateau : avalanche dans la pesanteur inclinée ═════ */
    function avalanchePl(k, init) {
      const p = PLATEAUX[k], s_ = PL[k], b = k * NC, dx = p.dx, tq = s_.tq, sh = s_.secousse;
      sens = (sens + 1) & 3;
      const revX = (sens & 1) === 1, revZ = (sens & 2) === 2;
      let masse = 0;
      for (let zz = 1; zz < NZp - 1; zz++) {
        const z = revZ ? NZp - 1 - zz : zz;
        for (let xx = 1; xx < NXp - 1; xx++) {
          const x = revX ? NXp - 1 - xx : xx, c = z * NXp + x, i = b + c;
          if (eveil[i] === 0) continue;
          const s = sand[i];
          if (s <= 1e-6) { coule[i] = 0; if (w[i] <= 0) eveil[i] = 0; continue; }
          const ei = h[i] + ox[i] * tq;
          let mx = 0;
          for (let q = 0; q < 8; q++) { const n = i + OFF[q], sl = (ei - h[n] - ox[n] * tq) / (DIST[q] * dx); if (sl > mx) mx = sl; }
          const cgx = (h[i + 1] - h[i - 1]) + (ox[i + 1] - ox[i - 1]) * tq, cgz = h[i + NXp] - h[i - NXp];
          const G = Math.sqrt(cgx * cgx + cgz * cgz) / (2 * dx), pente = G > 0.9 * mx ? G : 0.9 * mx;
          const fl = coule[i], actif = fl > 0.15;
          let co = coh(eau[i], w[i]);
          if (co > 0 && sh > 0.02) co *= Math.max(0, 1 - sh * 5);   // une secousse brise les ponts capillaires
          let seuil = (init || actif ? TAN_DYN : tanS[i] + decal - sh) + co;
          const lis = s < EP_LISSE ? 1 - s / EP_LISSE : 0;      // couche mince sur le fond lisse : le bronze retient moins que le sable, même mouillé
          if (lis > 0) seuil += (TAN_LISSE + 0.3 * Math.max(0, co) - seuil) * lis;
          if ((pente - seuil) * dx <= 1.2e-4) {
            const nf = fl * 0.86; coule[i] = nf < 0.02 ? 0 : nf;
            if (nf < 0.02 && w[i] <= 0 && eau[i] < 0.02) eveil[i] = 0;
            continue;
          }
          if (!actif && !init) { stats.declenche++; if (eau[i] > 0.25) stats.effondre++; }
          let somme = 0;
          for (let q = 0; q < 8; q++) { const d = ei - h[i + OFF[q]] - ox[i + OFF[q]] * tq; if (d > 0) { const e = (d * d) / DIST[q]; ex[q] = e; somme += e; } else ex[q] = 0; }
          if (somme <= 0) continue;
          const exces = (pente - (lis > 0 ? TAN_DYN + co + (TAN_LISSE * 0.8 + 0.3 * Math.max(0, co) - TAN_DYN - co) * lis : TAN_DYN + co)) * dx;
          if (exces <= 0) continue;
          let qm = (init ? 0.45 : 0.32 + 0.24 * rnd()) * exces;
          if (qm > s) qm = s;
          const r0 = cr[i], g0 = cg[i], b0 = cb[i], e0 = eau[i];
          for (let q = 0; q < 8; q++) {
            const n = i + OFF[q];
            if (ex[q] > 0) {
              const dm = (qm * ex[q]) / somme;
              if (vide[c + OFF[q]]) { sp[n] += dm; spR[n] += r0 * dm; spG[n] += g0 * dm; spB[n] += b0 * dm; spE[n] += e0 * dm; continue; }
              const sn = sand[n], cc = sn < PEAU ? sn : PEAU, ce = sn < PEAU_EAU ? sn : PEAU_EAU, t = cc + dm;
              cr[n] = (cr[n] * cc + r0 * dm) / t; cg[n] = (cg[n] * cc + g0 * dm) / t; cb[n] = (cb[n] * cc + b0 * dm) / t;
              eau[n] = Math.min(1, (eau[n] * ce + e0 * dm * 0.85) / (ce + dm));
              sand[n] = sn + dm; h[n] += dm;
              if (coule[n] < 0.9) coule[n] = 0.9;
              if (!init) frais[n] = 1;
            } else if (!init && rnd() < 0.45 && !vide[c + OFF[q]]) { if (coule[n] < 0.5) coule[n] = 0.5; }
            eveil[n] = 1; eveil[n + 1] = 1; eveil[n - 1] = 1; eveil[n + NXp] = 1; eveil[n - NXp] = 1;
          }
          sand[i] = s - qm; h[i] -= qm; coule[i] = 1;
          if (!init) { frais[i] = 1; if (nBouge < bouge.length) bouge[nBouge++] = i; }
          masse += qm * dx * dx;
        }
      }
      stats.aval += masse; M.avalFrame += masse;
      return masse;
    }

    /* ═════ l'eau sur un plateau : infiltration, ruissellement, ravines, gouttes au bord ═════ */
    function eauPlateau(k, dt) {
      const p = PLATEAUX[k], s_ = PL[k], b = k * NC, dx = p.dx, tq = s_.tq;
      const evap = dt * 0.0006;
      for (let z = 1; z < NZp - 1; z++) for (let x = 1; x < NXp - 1; x++) {
        const c = z * NXp + x, i = b + c;
        let wi = w[i];
        if (wi <= 0) continue;
        // infiltration dans la peau du sable
        const cap = POR * (sand[i] < PEAU_EAU ? sand[i] : PEAU_EAU);
        if (cap > 1e-5 && eau[i] < 1) {
          const d = Math.min(wi, (1 - eau[i]) * cap, 0.0008 + wi * 0.25);
          eau[i] += d / cap; wi -= d;
        }
        wi -= evap; if (wi < 1e-6) { if (sed[i] > 0) { ajoute(i, sed[i], cr[i], cg[i], cb[i], 1, 0.6); sed[i] = 0; } w[i] = 0; continue; }
        // ruissellement : vers les voisins plus bas (surface de l'eau, pesanteur inclinée)
        const ew = h[i] + wi + ox[i] * tq;
        let tot = 0, dmax = 0;
        for (let q = 0; q < 4; q++) {
          const n = i + OFF[q], d = ew - (h[n] + w[n] + ox[n] * tq);
          if (d > 0) { ex[q] = d; tot += d; if (d > dmax) dmax = d; } else ex[q] = 0;
        }
        if (tot <= 0) { w[i] = wi; continue; }
        const f = Math.min(wi, dmax * 0.45);
        const pente = dmax / dx;
        // le flux arrache le sable gorgé d'eau (ravine) ou dépose ce qu'il porte quand il ralentit
        const capa = 0.6 * f * Math.min(3, pente);
        let si = sed[i];
        if (eau[i] > 0.8 && si < capa && sand[i] > 0.002) {
          const er = Math.min((capa - si) * 0.35, sand[i] * 0.25, 0.0012);
          sand[i] -= er; h[i] -= er; si += er; frais[i] = 1; coule[i] = Math.max(coule[i], 0.4); reveil(i);
        } else if (si > capa) {
          const dep = (si - capa) * 0.3; si -= dep; sand[i] += dep; h[i] += dep; eau[i] = Math.max(eau[i], 0.9);
        }
        const fs = wi > 0 ? si * (f / wi) : 0;
        for (let q = 0; q < 4; q++) {
          if (ex[q] <= 0) continue;
          const n = i + OFF[q], part = ex[q] / tot, fw = f * part, fsd = fs * part;
          if (vide[c + OFF[q]]) { wp[n] += fw * dx * dx; wpS[n] += fsd * dx * dx; continue; }
          w[n] += fw; sed[n] += fsd; eveil[n] = 1;
        }
        w[i] = wi - f; sed[i] = si - fs;
      }
    }

    /* ═════ le moment du sable, la mécanique du plateau ═════ */
    function couples(k) {
      const b = k * NC, dx2 = PLATEAUX[k].dx * PLATEAUX[k].dx;
      let A = 0, B = 0, Ms = 0, Is = 0;
      for (let z = 1; z < NZp - 1; z++) for (let x = 1; x < NXp - 1; x++) {
        const i = b + z * NXp + x, s = sand[i];
        const m = s + RHO_EAU * (w[i] + eau[i] * POR * (s < PEAU_EAU ? s : PEAU_EAU));
        if (m <= 0) continue;
        const lx = ox[i], ly = bed[i] + s * 0.5;
        A += m * lx; B += m * ly; Ms += m; Is += m * (lx * lx + ly * ly);
      }
      const s_ = PL[k];
      s_.A = A * dx2; s_.B = B * dx2; s_.Ms = Ms * dx2; s_.Is = Is * dx2;
    }
    const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
    function lacher(k, g0) {
      const s = PL[k];
      s.loquet = false; s.colle = false; s.tRelache = temps;
      const ecrase = g0 <= s.rel;
      const cote = ecrase ? (rnd() < 0.5 + Math.max(-0.3, Math.min(0.3, s.A / s.rel)) ? 1 : -1) : s.A > 0 ? 1 : -1;
      s.om += -cote * (ecrase ? 0.35 : 0.05);
      stats.bascules++; stats.parPlateau[k]++;
      M.evts.push(['bascule', Math.min(1, s.Ms / 0.08), k]);
      s.frisson = Math.min(1.5, s.frisson + 0.8);
      // un basculement dans les quelques secondes qui suivent celui du dessus : une cascade en chaîne
      let ch = 1;
      for (let q = 0; q < k; q++) if (temps - PL[q].tRelache < 6 && PL[q].cascade + 1 > ch) ch = PL[q].cascade + 1;
      s.cascade = ch; stats.chaineMax = Math.max(stats.chaineMax, ch); if (ch > 1) stats.enChaine++;
      journal.push([+temps.toFixed(2), k, -cote, +s.Ms.toFixed(4), ch]); if (journal.length > 400) journal.shift();
    }
    function mecanique(k, dt) {
      const p = PLATEAUX[k], s = PL[k];
      couples(k);
      const I = p.Iq + s.Is, Mt = p.Mq + s.Ms;
      // le seuil du loquet respire lentement : on ne sait jamais tout à fait quand il cédera
      s.rel = p.seuil * (1 + 0.13 * Math.sin(temps * 0.153 + k * 1.7) + 0.08 * Math.sin(temps * 0.363 + k * 2.9));
      const Ts = 0.02 * Mt, Tk = 0.6 * Ts;
      const gam = (th) => -(s.A * Math.cos(th) - s.B * Math.sin(th)) - p.quille * Math.sin(th);
      const Kl = p.seuil / 0.075;
      const nSub = 4, h_ = dt / nSub;
      const om0 = s.om;
      for (let j = 0; j < nSub; j++) {
        if (s.loquet) {
          const net = gam(s.th) - Kl * s.th;
          // le loquet cède : moment trop fort, ou charge trop lourde (testé aussi quand le plateau est collé)
          const g0 = Math.abs(s.A);
          if (g0 > s.rel || s.Ms > p.ecrase * (1 + 0.1 * Math.sin(temps * 0.21 + k))) { lacher(k, g0); continue; }
          if (s.colle) {
            if (Math.abs(net) > Ts) { s.colle = false; s.th0 = s.th; }
            else { s.om = 0; continue; }
          }
          const sens_ = s.om !== 0 ? sgn(s.om) : sgn(net);
          const a = GR * (net - sens_ * Tk) / I - 2.2 * s.om;
          const avant = s.om;
          s.om += a * h_;
          if ((avant !== 0 && sgn(s.om) !== sgn(avant)) || (Math.abs(s.om) < 2e-3 && Math.abs(net) < Ts)) {
            // le plateau se recolle : un coup de grincement, la chaîne frémit, le sable tressaille
            s.om = 0; s.colle = true;
            const d = Math.abs(s.th - s.th0);
            if (d > 0.0015) {
              stats.coups++;
              M.evts.push(['grince', Math.min(1, d * 60), k]);
              s.frisson = Math.min(1.2, s.frisson + d * 18);
              s.secousse = Math.min(0.16, s.secousse + 0.04 + d * 4);
              s.vsx += -sgn(s.th) * d * 0.6;
            }
          }
          s.th += s.om * h_;
        } else {
          // resté penché (sable mouillé collé au fond) : le plateau tremble sur sa chaîne jusqu'à se vider
          if (Math.abs(s.th) > 0.3) {
            s.tPenche += h_;
            if (s.tPenche > 2.5) { s.secousse = Math.max(s.secousse, Math.min(0.24, 0.08 + 0.04 * (s.tPenche - 2.5))); if (rnd() < h_ * 4) { s.om += (rnd() - 0.5) * 0.3; s.frisson = Math.min(1.2, s.frisson + 0.2); if (rnd() < 0.3) M.evts.push(['grince', 0.5, k]); } }
          } else if (Math.abs(s.th) < 0.2) s.tPenche = 0;
          const a = GR * (gam(s.th) - sgn(s.om) * 0.12 * Ts) / I - 0.22 * s.om;
          s.om += a * h_; s.th += s.om * h_;
          const BUT = 0.92;
          if (Math.abs(s.th) > BUT) {
            const out = sgn(s.th);
            s.th = out * BUT;
            if (s.om * out > 0) {
              const v = Math.abs(s.om);
              if (v > 0.25) { M.evts.push(['butee', Math.min(1, v / 3), k]); s.frisson = Math.min(1.6, s.frisson + v * 0.35); s.secousse = Math.min(0.25, s.secousse + v * 0.05); s.vyo -= v * 0.05; }
              s.vsx += -out * v * 0.04;
              s.om = -0.22 * s.om;
            }
          }
          // vidé (ou presque), le plateau revient : le loquet se réenclenche près de l'horizontale
          if (Math.abs(s.th) < 0.45 && Math.abs(s.om) < 0.4 && Math.abs(s.A) < 0.45 * s.rel && s.Ms < 0.7 * p.ecrase && temps - s.tRelache > 2) {
            s.loquet = true; s.colle = true; s.om = 0; s.tLoquet = temps;
            M.evts.push(['cliquet', 0.4, k]);
          }
        }
      }
      // le loquet ramène doucement vers l'horizontale ce qui y est revenu (le ressort l'emporte sur la friction)
      if (s.loquet && s.colle && Math.abs(s.A) < 0.25 * s.rel && Math.abs(s.th) > 0.004) s.th *= Math.exp(-dt * 0.6);
      // le pendule : la chaîne et l'anse se balancent
      const w2 = GR / p.Lp;
      s.vsx += (-w2 * s.sx - 0.32 * s.vsx) * dt - (s.om - om0) * 0.035;
      s.vsz += (-w2 * s.sz - 0.32 * s.vsz) * dt;
      s.sx += s.vsx * dt; s.sz += s.vsz * dt;
      // la chaîne s'étire sous la charge et rebondit quand le plateau se vide
      const yeq = -0.006 * (Mt / p.Mq);
      s.vyo += (-320 * (s.yo - yeq) - 5 * s.vyo) * dt; s.yo += s.vyo * dt;
      s.frisson *= Math.exp(-dt * 2.0);
      s.secousse *= Math.exp(-dt * 2.6);
      s.tension = s.loquet ? Math.max(Math.abs(s.A) / s.rel, s.Ms / (p.ecrase * (1 + 0.1 * Math.sin(temps * 0.21 + k)))) : 1;
      if (s.loquet && s.tension > 0.7) s.frisson = Math.max(s.frisson, (s.tension - 0.7) * 0.5);
      s.tq = Math.tan(Math.max(-1.3, Math.min(1.3, s.th)));
      if (Math.abs(s.th - s.thW) > 0.003) { eveil.fill(1, k * NC, k * NC + NC); s.thW = s.th; }
      pose(k);
    }

    /* ═════ les grains ═════ */
    const MAXG = 16000, LIBRE = 0, AIR = 1, FLOTTE = 4, NUAGE = 5, GOUTTE = 6, ECLAB = 7, VORTEX = 8, NUEE = 9;
    const gp = new Float32Array(MAXG * 3), gv = new Float32Array(MAXG * 3), gs = new Uint8Array(MAXG), gb = new Uint8Array(MAXG);
    const gage = new Float32Array(MAXG), gvie = new Float32Array(MAXG), gtaille = new Float32Array(MAXG), gcol = new Float32Array(MAXG), ga = new Float32Array(MAXG), gg = new Float32Array(MAXG);
    const gm = new Float32Array(MAXG), gw = new Float32Array(MAXG), ge = new Float32Array(MAXG), gfil = new Uint8Array(MAXG), gu = new Float32Array(MAXG * 3);
    const libres = new Int32Array(MAXG); let nLibres = 0, vivants = 0;
    for (let i = MAXG - 1; i >= 0; i--) libres[nLibres++] = i;
    function nait(x, y, z, vx, vy, vz, st, taille, col, vie) {
      if (nLibres < (st === AIR ? 1 : 400)) return -1;   // le sable qui porte de la masse passe avant le décor
      const i = libres[--nLibres]; vivants++;
      const p = i * 3;
      gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
      gs[i] = st; gb[i] = 0; gage[i] = 0; gvie[i] = vie || 8; gtaille[i] = taille; gcol[i] = col; ga[i] = 1; gg[i] = rnd();
      gm[i] = 0; gw[i] = 0; ge[i] = 0; gfil[i] = 0; gu[i * 3] = 0; gu[i * 3 + 1] = 0;
      return i;
    }
    function meurt(i) { gs[i] = LIBRE; libres[nLibres++] = i; vivants--; }
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0], tcol = [0, 0, 0];
    // un grain qui touche un plateau : dépôt de sable et d'eau, quantité de mouvement rendue au plateau
    function touchePlateau(i, k, lx, ly, lz) {
      const p = i * 3, s = PL[k], P = PLATEAUX[k];
      const m = gm[i], wv = gw[i];
      if (m > 0) {
        const c = gcol[i];
        deposePl(k, lx, lz, m, (c >> 16) & 255, (c >> 8) & 255, c & 255, ge[i], 0.7);
        s.recu += m; stats.recu += m; stats.recuPl[k] += m;
      }
      if (wv > 0) eauPl(k, lx, lz, wv);
      const mm = m + wv * RHO_EAU;
      if (mm > 0) {
        const X = gp[p] - s.pivot[0], Y = gp[p + 1] - s.pivot[1];
        const I = P.Iq + s.Is, Mt = P.Mq + s.Ms;
        if (s.loquet && s.colle) {
          // un choc décolle le loquet s'il est assez fort
          const L = (X * gv[p + 1] - Y * gv[p]) * mm * 0.9;
          if (Math.abs(L) > 0.0025 * Mt) { s.colle = false; s.th0 = s.th; s.om += L / I; }
        } else s.om += (X * gv[p + 1] - Y * gv[p]) * mm * 0.9 / I;
        s.vsx += gv[p] * mm / Mt * 0.6; s.vsz += gv[p + 2] * mm / Mt * 0.6; s.vyo += gv[p + 1] * mm / Mt * 0.5;
        s.frisson = Math.min(1.4, s.frisson + mm * 3);
      }
    }
    // dans le bassin : dépôt dans la colonne (la couleur et l'humidité avec)
    function toucheBassin(i, x) {
      const col = Math.max(1, Math.min(BW - 2, Math.floor((x - BASSIN.x0) / BASSIN.c)));
      if (gm[i] > 0) {
        const c = gcol[i], n = gm[i] / BASSIN.vol;
        acc[col] += n; accR[col] += ((c >> 16) & 255) * n; accG[col] += ((c >> 8) & 255) * n; accB[col] += (c & 255) * n; accE[col] += ge[i] * n;
        stats.recu += gm[i]; stats.bassinRecu += gm[i];
      }
      if (gw[i] > 0) accW[col] += gw[i] / (BASSIN.vol * POR);
    }
    let impactsFrame = 0, gouttesFrame = 0, chocPlateau = new Float32Array(NP);
    function majGrains(dt) {
      for (let i = 0; i < MAXG; i++) {
        const st = gs[i]; if (st === LIBRE) continue;
        const p = i * 3; gage[i] += dt;
        if (gage[i] > gvie[i]) { if (gm[i] > 0) { versAbime(gm[i], gcol[i]); } meurt(i); continue; }
        let x = gp[p], y = gp[p + 1], z = gp[p + 2], vx = gv[p], vy = gv[p + 1], vz = gv[p + 2];
        if (st === AIR || st === GOUTTE) {
          vy -= GR * dt;
          vx += (M.vent * ventMul * 0.25 - vx * 0.02) * dt;
          const x0 = x, y0 = y, z0 = z;
          x += vx * dt; y += vy * dt; z += vz * dt;
          gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
          let fini = false;
          // les plateaux
          for (let k = 0; k < NP && !fini; k++) {
            const s = PL[k], P = PLATEAUX[k], R = P.W * 0.5 + 0.1;
            if (Math.abs(x - s.pivot[0]) > R || y - s.pivot[1] > R + 0.6 || s.pivot[1] - y > R + 0.3) continue;
            versLocal(k, x, y, z, tmp);
            if (Math.abs(tmp[0]) > P.W * 0.5 || Math.abs(tmp[2]) > P.D * 0.5) continue;
            const hs = hLocal(k, tmp[0], tmp[2]);
            if (tmp[1] > hs + 0.004) continue;
            versLocal(k, x0, y0, z0, tmp2);
            if (tmp2[1] < hLocal(k, tmp2[0], tmp2[2]) - 0.08 && tmp[1] < -0.07) continue;   // passé dessous
            fini = true;
            if (gm[i] > 0 || gw[i] > 0) {
              const lourd = gm[i] > 0;
              touchePlateau(i, k, tmp[0], tmp[1], tmp[2]);
              chocPlateau[k] += gm[i];
              if (lourd) {
                impactsFrame++;
                if (rnd() < 0.12) { // une gerbe légère à l'impact
                  const c = gcol[i], sp_ = Math.min(1.6, -vy * 0.18);
                  for (let e = 0; e < 2; e++) { const a = rnd() * 6.283; const j = nait(x, y + 0.01, z, Math.cos(a) * sp_ * 0.5 + vx * 0.2, sp_ * (0.5 + rnd() * 0.6), Math.sin(a) * sp_ * 0.5, AIR, 0.006 + rnd() * 0.004, c, 1.2); if (j >= 0) gb[j] = 3; }
                }
                if (gfil[i] === 0 && rnd() < 0.006) bouffee(x, y, z, vx * 0.1, vz * 0.1, 1, 0.1, gcol[i]);
              } else {
                gouttesFrame++;
                if (rnd() < 0.35) for (let e = 0; e < 2; e++) { const a = rnd() * 6.283, v = 0.4 + rnd() * 0.7; nait(x, y + 0.005, z, Math.cos(a) * v * 0.5, v, Math.sin(a) * v * 0.5, ECLAB, 0.004, 0, 0.25 + rnd() * 0.15); }
              }
              meurt(i);
            } else if (gb[i] < 2 && vy < -0.6) {
              // un grain léger rebondit une fois, puis s'éteint
              const nx = -s.sin, ny = s.cos, vn = vx * nx + vy * ny;
              gv[p] = (vx - 1.35 * vn * nx) * 0.5; gv[p + 1] = (vy - 1.35 * vn * ny) * 0.5; gv[p + 2] *= 0.5;
              versMonde(k, tmp[0], hs + 0.006, tmp[2], tmp2); gp[p] = tmp2[0]; gp[p + 1] = tmp2[1]; gp[p + 2] = tmp2[2];
              gb[i]++;
            } else meurt(i);
          }
          if (fini) continue;
          // le bassin
          // la trémie : une auge de bronze au-dessus de la vitrine ramène entre les deux verres ce qui tombe dedans
          if (y < BASSIN.y1 + 0.1 && y > BASSIN.y1 - 0.25 && x > BASSIN.x0 - 0.15 && x < BASSIN.x1 + 0.15 && Math.abs(z) < BASSIN.auge && Math.abs(z) > BASSIN.vue * 0.45) {
            x = Math.max(BASSIN.x0 + 0.02, Math.min(BASSIN.x1 - 0.02, x)); z = (z > 0 ? 1 : -1) * BASSIN.vue * 0.4 * rnd();
            gp[p] = x; gp[p + 2] = z; gv[p] *= 0.3; gv[p + 2] *= 0.1;
          }
          if (x > BASSIN.x0 && x < BASSIN.x1 && Math.abs(z) < BASSIN.vue * 0.5 && y < BASSIN.y1 + 0.02) {
            const col = Math.max(0, Math.min(BW - 1, Math.floor((x - BASSIN.x0) / BASSIN.c)));
            const ys = BASSIN.y0 + top[col] * BASSIN.c;
            if (y <= ys) {
              if (gm[i] > 0 || gw[i] > 0) {
                toucheBassin(i, x);
                if (gm[i] > 0 && rnd() < 0.08) { const c = gcol[i], v = Math.min(1.4, -vy * 0.15); const j = nait(x, ys + 0.01, z, (rnd() - 0.5) * v, v * (0.5 + rnd() * 0.5), (rnd() - 0.5) * v * 0.4, AIR, 0.006 + rnd() * 0.004, c, 1); if (j >= 0) gb[j] = 3; }
                if (gw[i] > 0 && gm[i] === 0 && rnd() < 0.3) nait(x, ys + 0.005, z, (rnd() - 0.5) * 0.5, 0.5 + rnd() * 0.5, (rnd() - 0.5) * 0.3, ECLAB, 0.004, 0, 0.25);
              }
              meurt(i); continue;
            }
          }
          if (y < MER - 0.25) {
            if (gm[i] > 0) { versAbime(gm[i], gcol[i]); if (M.debug) { const b = Math.max(0, Math.min(39, Math.floor((x + 5) * 4))); M.debug[st === GOUTTE ? 'goutte' : gfil[i] ? 'filet' : 'rideau'][b] += gm[i]; M.debug.z[Math.abs(z) < 0.15 ? 0 : Math.abs(z) < 0.4 ? 1 : 2] += gm[i]; const o = gu[i * 3] | 0; if (st === AIR && o > 0) M.debug.orig[(o - 1) * 2 + (gu[i * 3 + 1] ? 1 : 0)] += gm[i]; } }
            meurt(i); continue;
          }
        } else if (st === ECLAB) {
          vy -= GR * dt; x += vx * dt; y += vy * dt; z += vz * dt;
          ga[i] = 1 - gage[i] / gvie[i];
          gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
        } else if (st === FLOTTE) {
          x += vx * dt; y += vy * dt; z += vz * dt;
          ga[i] = Math.sin(Math.min(gage[i] / gvie[i], 1) * Math.PI) * 0.75;
          gp[p] = x; gp[p + 1] = y; gp[p + 2] = z;
        } else if (st === NUAGE) {
          const k = gage[i] / gvie[i];
          vx += (0.12 - vx) * dt * 0.6; vz += (-vz) * dt * 0.6; vy += (0.05 - vy) * dt * 0.8;
          x += vx * dt; y += vy * dt; z += vz * dt;
          ga[i] = Math.min(1, k * 8) * (1 - k) * (1 - k);
          gtaille[i] *= 1 + dt * 0.35;
          gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
        } else if (st === NUEE) {
          // les flocons du nuage de pluie : ils suivent le nuage, gonflent et s'effacent
          const k = gage[i] / gvie[i], q = i * 3;
          const tx = nuage.x + gu[q], ty = NUAGE_Y + gu[q + 1], tz = nuage.z + gu[q + 2];
          vx += ((tx - x) * 0.6 - vx) * dt; vy += ((ty - y) * 0.6 - vy) * dt; vz += ((tz - z) * 0.6 - vz) * dt;
          x += vx * dt; y += vy * dt; z += vz * dt;
          ga[i] = lisse(k * 4) * lisse((1 - k) * 3) * (0.35 + 0.65 * Math.min(1, nuage.niveau * 1.4 + 0.15));
          gtaille[i] *= 1 + dt * 0.05;
          gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
        } else if (st === VORTEX) {
          majVortex(i, dt);
        }
      }
    }
    function bouffee(x, y, z, vx, vz, n, taille, col) {
      for (let k = 0; k < n; k++) {
        const i = nait(x + (rnd() - 0.5) * 0.2, y + 0.03 + rnd() * 0.08, z + (rnd() - 0.5) * 0.2, vx * (0.5 + rnd()) + (rnd() - 0.5) * 0.2, 0.05 + rnd() * 0.15, vz * (0.5 + rnd()) + (rnd() - 0.5) * 0.2,
          NUAGE, taille * (0.6 + rnd() * 0.8), col, 2.5 + rnd() * 3.5);
        if (i >= 0) ga[i] = 0;
      }
    }

    /* ═════ ce qui tombe d'un plateau : rideau de sable, gouttes chargées ═════ */
    function debords(k) {
      const p = PLATEAUX[k], s = PL[k], b = k * NC;
      for (let c = 0; c < NC; c++) {
        if (!vide[c]) continue;
        const i = b + c;
        if (sp[i] > 0) {
          let n = Math.floor(sp[i] * p.dx * p.dx / GM);
          if (n > 0) {
            n = Math.min(n, 8);
            const vol = sp[i] * p.dx * p.dx, mg = vol / n;
            const r = spR[i] / sp[i], g = spG[i] / sp[i], bl = spB[i] / sp[i], e = spE[i] / sp[i], col = emballe(r, g, bl);
            // vers l'extérieur du bord, le long de la pente du plateau
            const x = c % NXp, z = (c / NXp) | 0;
            const outX = x === 0 ? -1 : x === NXp - 1 ? 1 : 0, outZ = z === 0 ? -1 : z === NZp - 1 ? 1 : 0;
            const glisse = 0.25 + 1.1 * Math.abs(s.sin);
            if (M.debug && outZ) M.debug.zbord[k] += vol;
            for (let q = 0; q < n; q++) {
              const lx = ox[i] - outX * p.dx * 0.4 + (outZ ? (rnd() - 0.5) * p.dx : 0), lz = oz[i] - outZ * p.dx * 0.4 + (outX ? (rnd() - 0.5) * p.dx : 0), ly = RIM + 0.012;
              versMonde(k, lx, ly, lz, tmp);
              const vlx = outX * glisse * (0.7 + rnd() * 0.6), vly = -0.05, vlz = outZ * (0.06 + rnd() * 0.12) + (rnd() - 0.5) * 0.05;
              // vitesse du point du plateau (rotation) plus le glissement, dans le monde
              const X = tmp[0] - s.pivot[0], Y = tmp[1] - s.pivot[1];
              const vx = s.cos * vlx - s.sin * vly - s.om * Y + s.vsx, vy = s.sin * vlx + s.cos * vly + s.om * X, vz = vlz + s.vsz;
              const j = nait(tmp[0], tmp[1], tmp[2], vx, vy, vz, AIR, 0.018 + rnd() * 0.016, col, 6);
              if (j < 0) { versAbime(mg, col); continue; }
              gm[j] = mg; ge[j] = e; gu[j * 3] = k + 1; gu[j * 3 + 1] = outZ;
            }
            sp[i] = 0; spR[i] = spG[i] = spB[i] = spE[i] = 0;
          }
        }
        if (wp[i] > 1.5e-6) {
          // une goutte qui emporte le sable de la ravine
          const vol = Math.min(wp[i], 3e-6), part = vol / wp[i], sd = wpS[i] * part;
          const x = c % NXp, z = (c / NXp) | 0, outX = x === 0 ? -1 : x === NXp - 1 ? 1 : 0, outZ = z === 0 ? -1 : z === NZp - 1 ? 1 : 0;
          versMonde(k, ox[i] - outX * p.dx * 0.3, RIM * 0.5, oz[i] - outZ * p.dx * 0.3, tmp);
          const ii = i - outX - outZ * NXp, col = sd > 0 ? emballe(cr[ii], cg[ii], cb[ii]) : 0;   // la couleur du bord d'où elle part
          const j = nait(tmp[0], tmp[1], tmp[2], outX * 0.12 + s.vsx, -0.15, outZ * 0.12 + s.vsz, GOUTTE, sd > 0 ? 0.012 : 0.008, col, 6);
          if (j >= 0) { gw[j] = vol; if (sd > 0) { gm[j] = sd; ge[j] = 0.75; gfil[j] = 1; } stats.gouttes++; }
          wp[i] -= vol; wpS[i] -= sd;
        }
      }
    }

    /* ═════ le bassin ═════ */
    const BC = BASSIN.c;
    function remplirBassin() {
      const coul = [0, 0, 0];
      for (let x = 0; x < BW; x++) {
        const niv = BH * (0.68 + 0.05 * Math.sin(x * 0.021 + 1) + 0.035 * Math.sin(x * 0.067 + 3) - 0.03 * Math.exp(-Math.pow((x - BASSIN.orifices[0]) / 18, 2)));
        for (let y = 0; y < BH && y < niv; y++) {
          // une histoire inventée : couches ondulées, entonnoirs anciens au-dessus des orifices
          let u = y + 5 * Math.sin(x / 23 + 0.6) + 3 * Math.sin(x / 9.3 + y / 17) + 2.2 * Math.sin(x / 4.1 + y / 7);
          for (const o of BASSIN.orifices) u += 14 * Math.exp(-Math.pow((x - o) / (6 + y * 0.35), 2)) * (y / Math.max(1, niv));
          const L = Math.floor(u / 6.5 + 0.8 * Math.sin(x / 31));
          const f = u / 6.5 - Math.floor(u / 6.5);
          teinte(L * 0.37 + 0.1 * Math.sin(L * 1.3), coul);
          const lum = (f > 0.86 ? 0.84 : 1) * (0.94 + 0.12 * Math.sin(L * 2.1));
          const i = y * BW + x;
          occ[i] = 1; bR[i] = Math.max(1, coul[0] * lum); bG[i] = Math.max(1, coul[1] * lum); bB[i] = Math.max(1, coul[2] * lum);
          moi[i] = y < 12 ? 120 : 0;
        }
      }
      profilBassin();
    }
    function profilBassin() {
      for (let x = 0; x < BW; x++) {
        let y = BH - 1;
        while (y >= 0 && occ[y * BW + x] !== 1) y--;
        top[x] = y + 1;
      }
    }
    function bassinPas() {
      parite = (parite % 255) + 1; const P1 = parite;
      const sensX = (parite & 1) === 1;
      for (let y = 0; y < BH; y++) {
        const row = y * BW;
        for (let xx = 0; xx < BW; xx++) {
          const x = sensX ? xx : BW - 1 - xx, i = row + x, o = occ[i];
          if (o === 0 || tag[i] === P1) continue;
          if (o === 1) {
            if (y === 0) continue;
            const b = i - BW, ob = occ[b], m = moi[i];
            const humide = m > 34 && m < 232;
            if (ob !== 1) {
              // pas d'appui : le sable humide tient en surplomb si ses voisins le tiennent ; il s'émiette en séchant
              if (humide) {
                let tient = 0;
                if (x > 0 && occ[i - 1] === 1 && moi[i - 1] > 34) tient++;
                if (x < BW - 1 && occ[i + 1] === 1 && moi[i + 1] > 34) tient++;
                if (y < BH - 1 && occ[i + BW] === 1 && moi[i + BW] > 34) tient++;
                if (tient >= 2 && rnd() > 0.004 + (m < 70 ? 0.03 : 0)) continue;
              }
              echange(i, b, P1); continue;
            }
            const noye = m >= 232;
            if (humide && rnd() > 0.003) continue;            // le sable humide tient debout
            const d = rnd() < 0.5 ? -1 : 1;
            let bouge_ = false;
            for (let t = 0; t < 2 && !bouge_; t++) {
              const dd = t === 0 ? d : -d, xs = x + dd;
              if (xs < 0 || xs >= BW) continue;
              // en diagonale dès que la case d'en bas est libre : la vidange tire les couches en entonnoir
              if (occ[i + dd] !== 1 && occ[b + dd] !== 1 && rnd() < (noye ? 0.9 : 0.6)) { echange(i, b + dd, P1); bouge_ = true; }
              else if (!noye && xs + dd >= 0 && xs + dd < BW && occ[i + dd] !== 1 && occ[i + 2 * dd] !== 1 && occ[b + 2 * dd] !== 1 && occ[b + dd] === 1 && rnd() < 0.3) { echange(i, b + 2 * dd, P1); bouge_ = true; }
              else if (noye && occ[i + dd] === 0 && rnd() < 0.25) { echange(i, i + dd, P1); bouge_ = true; }   // la boue s'étale : lobes
            }
          } else if (o === 2) {
            if (y === 0) { if (rnd() < 0.02) { occ[i] = 0; moi[i] = 0; } continue; }
            const b = i - BW;
            if (occ[b] === 0) { echange(i, b, P1); continue; }
            if (occ[b] === 1 && moi[b] < 232) { moi[b] = Math.min(255, moi[b] + 150); occ[i] = 0; moi[i] = 0; continue; }
            if (occ[b] === 1 && rnd() < 0.004) { occ[i] = 0; moi[i] = 0; continue; }       // s'infiltre lentement
            const d = rnd() < 0.5 ? -1 : 1, xs = x + d;
            if (xs >= 0 && xs < BW) {
              if (occ[b + d] === 0) { echange(i, b + d, P1); }
              else if (occ[i + d] === 0) {
                // l'eau qui court sur le sable noyé en emporte un peu : une ravine
                if (occ[b] === 1 && moi[b] >= 232 && occ[b + d] === 1 && rnd() < 0.05 && y + 1 < BH && occ[i + d + BW] !== 1) { echange(b, i + d, P1); }
                else echange(i, i + d, P1);
              }
            }
          }
        }
      }
    }
    function echange(i, j, P1) {
      const o = occ[j], r = bR[j], g = bG[j], b = bB[j], m = moi[j];
      occ[j] = occ[i]; bR[j] = bR[i]; bG[j] = bG[i]; bB[j] = bB[i]; moi[j] = moi[i]; tag[j] = P1;
      occ[i] = o; bR[i] = r; bG[i] = g; bB[i] = b; moi[i] = m; tag[i] = o ? P1 : 0;
    }
    // l'humidité : l'eau descend par gravité, s'étale un peu, sort par le fond poreux, sèche en surface
    function humidite() {
      for (let y = 0; y < BH; y++) {
        const row = y * BW;
        for (let x = 0; x < BW; x++) {
          const i = row + x; if (occ[i] !== 1) continue;
          let m = moi[i];
          if (m === 0) continue;
          if (y === 0) { m = Math.max(0, m - 2); }
          else {
            const b = i - BW;
            if (occ[b] === 1 && m > 90 && moi[b] < 250) { const t = Math.min(m - 90, 250 - moi[b], 24); moi[b] += t; m -= t; }
          }
          if (x > 0 && occ[i - 1] === 1 && m > moi[i - 1] + 20) { const t = (m - moi[i - 1]) >> 4; moi[i - 1] += t; m -= t; }
          if (x < BW - 1 && occ[i + 1] === 1 && m > moi[i + 1] + 20) { const t = (m - moi[i + 1]) >> 4; moi[i + 1] += t; m -= t; }
          if ((y === BH - 1 || occ[i + BW] === 0) && rnd() < 0.25) m = Math.max(0, m - 1);
          else if (rnd() < 0.02) m = Math.max(0, m - 1);
          moi[i] = m;
        }
      }
    }
    // les dépôts reçus : une case naît à la surface de la colonne quand assez de sable y est tombé
    function deposeBassin() {
      for (let x = 0; x < BW; x++) {
        while (acc[x] >= 1) {
          const t = top[x]; if (t >= BH) { acc[x] = 0; accR[x] = accG[x] = accB[x] = accE[x] = 0; break; }
          const n = acc[x], i = t * BW + x;
          if (occ[i] === 2) { occ[i] = 0; }
          occ[i] = 1; bR[i] = Math.max(1, Math.min(255, accR[x] / n)); bG[i] = Math.max(1, Math.min(255, accG[x] / n)); bB[i] = Math.max(1, Math.min(255, accB[x] / n));
          moi[i] = Math.min(255, (accE[x] / n) * 210);
          accR[x] -= accR[x] / n; accG[x] -= accG[x] / n; accB[x] -= accB[x] / n; accE[x] -= accE[x] / n;
          acc[x] -= 1; top[x] = t + 1;
        }
        if (accW[x] >= 1) {
          accW[x] -= 1;
          const t = top[x];
          if (t < BH && occ[t * BW + x] === 0) { occ[t * BW + x] = 2; moi[t * BW + x] = 255; }
          else if (t > 0) moi[(t - 1) * BW + x] = Math.min(255, moi[(t - 1) * BW + x] + 120);
        }
      }
    }
    // la vidange par le fond : débit constant (Beverloo), deux orifices qui alternent lentement
    function vidange(dt) {
      tOrifice -= dt;
      if (tOrifice <= 0) { orifice ^= 1; tOrifice = 140 + rnd() * 130; }
      ouvert[orifice] = Math.min(1, ouvert[orifice] + dt / 25); ouvert[orifice ^ 1] = Math.max(0, ouvert[orifice ^ 1] - dt / 25);
      tDebitV -= dt; if (tDebitV <= 0) { debitVc = 0.75 + rnd() * 0.55; tDebitV = 40 + rnd() * 60; }
      debitV += (debitVc - debitV) * dt * 0.05;
      // le débit suit le niveau : la vitrine ne se vide ni ne déborde
      if ((temps * 60 | 0) % 30 === 0) { let pl = 0; for (let x = 0; x < BW; x += 4) pl += top[x]; niveauB = pl / (BW / 4) / BH; }
      accVid += dt * 6.8 * debitV * Math.max(0.25, Math.min(1.7, (niveauB - 0.45) / 0.2));
      while (accVid >= 1) {
        accVid -= 1;
        const o = ouvert[0] / (ouvert[0] + ouvert[1] + 1e-6) > rnd() ? 0 : 1;
        const x0 = BASSIN.orifices[o] + ((rnd() * 3) | 0) - 1;
        if (occ[x0] === 1) {
          stats.vidange += BASSIN.vol;
          transit.push([temps + 9 + rnd() * 5, BASSIN.vol, bR[x0], bG[x0], bB[x0]]);
          couleursVortex[(nCV % 64) * 3] = bR[x0]; couleursVortex[(nCV % 64) * 3 + 1] = bG[x0]; couleursVortex[(nCV % 64) * 3 + 2] = bB[x0]; nCV++;
          occ[x0] = 0; moi[x0] = 0;
          remonteVide(x0);
        } else if (occ[x0] === 2) { occ[x0] = 0; moi[x0] = 0; }
      }
    }
    // le vide laissé à l'orifice remonte d'un coup le long d'une marche au hasard (diffusion des vides) :
    // seules les cases de son chemin descendent d'un cran, les couches se déforment sans se brouiller.
    // Sous du sable humide, le vide s'arrête souvent : une cave se forme, que la cohésion tient… un temps.
    function remonteVide(x0) {
      let x = x0;
      for (let y = 0; y < BH - 1; y++) {
        const r = rnd();
        let sx = r < 0.11 ? x - 1 : r < 0.22 ? x + 1 : x;
        if (sx < 0 || sx >= BW || occ[(y + 1) * BW + sx] !== 1) sx = x;
        const j = (y + 1) * BW + sx;
        if (occ[j] !== 1) break;                                     // la surface : le vide en sort, elle s'abaisse
        if (moi[j] > 34 && moi[j] < 232 && rnd() < 0.8) break;       // sous le sable humide : une cave
        const i = y * BW + x;
        occ[i] = 1; bR[i] = bR[j]; bG[i] = bG[j]; bB[i] = bB[j]; moi[i] = moi[j];
        occ[j] = 0; moi[j] = 0;
        x = sx;
      }
    }
    function versAbime(vol, col) {
      stats.perdu += vol;
      transit.push([temps + 7 + rnd() * 4, vol, (col >> 16) & 255, (col >> 8) & 255, col & 255]);
    }

    /* ═════ le tourbillon : le sable vidé remonte autour du mât, puis s'élance en arc vers le filet ═════ */
    let accVortex = 0, fluxVortex = 0;
    const HAUT_V = 7.55;
    function emetVortex(dt) {
      // l'intensité suit ce qui est en transit
      let enTransit = 0; for (let q = 0; q < transit.length; q++) enTransit += transit[q][1];
      fluxVortex += (enTransit - fluxVortex) * dt * 0.5;
      accVortex += dt * (70 + Math.min(230, fluxVortex * 8000));
      while (accVortex >= 1) {
        accVortex -= 1;
        const q = (rnd() * Math.min(64, Math.max(1, nCV))) | 0;
        const col = nCV ? emballe(couleursVortex[q * 3], couleursVortex[q * 3 + 1], couleursVortex[q * 3 + 2]) : emballe(220, 200, 170);
        const i = nait(MAT.x, MER - 0.3, MAT.z, 0, 0, 0, VORTEX, 0.006 + rnd() * 0.006, col, 30);
        if (i < 0) break;
        const u = i * 3;
        gu[u] = ((rnd() * 3) | 0) * 2.094 + (rnd() - 0.5) * 0.35;   // trois bras qui s'enroulent
        gu[u + 1] = 0;                     // avancement le long du chemin (0 → 1 le long de l'hélice, 1 → 2 l'arc)
        gu[u + 2] = 0.92 + rnd() * 0.16;   // vitesse propre
        ga[i] = 0;
      }
    }
    function majVortex(i, dt) {
      const p = i * 3, u = i * 3;
      const v = gu[u + 2];
      let s = gu[u + 1];
      const x0 = gp[p], y0 = gp[p + 1], z0 = gp[p + 2];
      let x, y, z;
      if (s < 1) {
        s += dt * 0.083 * v;
        const yy = MER - 0.3 + (HAUT_V - MER + 0.3) * s;
        const r = 0.24 + 0.08 * Math.sin(yy * 0.9 + temps * 0.35) + 0.03 * (gg[i] - 0.5);
        const ang = gu[u] + temps * 1.3 + yy * 2.8;
        x = MAT.x + Math.cos(ang) * r; z = MAT.z + Math.sin(ang) * r; y = yy;
        ga[i] = lisse(s * 12) * 0.55;
      } else {
        s += dt * 0.7 * v;
        const t = Math.min(1, s - 1), ang = gu[u] + temps * 1.3 + HAUT_V * 2.8;
        const ax = MAT.x + Math.cos(ang) * 0.24 * (1 - t), az = MAT.z + Math.sin(ang) * 0.24 * (1 - t);
        const bx = src.x, by = SOURCE_Y, bz = src.z, cx = (ax + bx) / 2, cy = Math.max(HAUT_V, by) + 0.75, cz = (az + bz) / 2;
        const a1 = (1 - t) * (1 - t), a2 = 2 * t * (1 - t), a3 = t * t;
        x = a1 * ax + a2 * cx + a3 * bx; y = a1 * HAUT_V + a2 * cy + a3 * by; z = a1 * az + a2 * cz + a3 * bz;
        x += (gg[i] - 0.5) * 0.06 * Math.sin(t * 3.14); z += (gg[i] * 7 % 1 - 0.5) * 0.06 * Math.sin(t * 3.14);
        ga[i] = 0.55 * (1 - lisse((t - 0.8) / 0.2));
        if (t >= 1) { meurt(i); return; }
      }
      gu[u + 1] = s;
      gp[p] = x; gp[p + 1] = y; gp[p + 2] = z;
      if (gage[i] > dt * 1.5) { gv[p] = (x - x0) / dt; gv[p + 1] = (y - y0) / dt; gv[p + 2] = (z - z0) / dt; }
    }

    /* ═════ le filet : la réserve remonte, le filet tombe sur le plateau du haut ═════ */
    function emetFilet(dt) {
      for (let q = transit.length - 1; q >= 0; q--) if (transit[q][0] <= temps) { reserve += transit[q][1]; transit.splice(q, 1); }
      const Q = 0.0048 * reserve / (reserve + 0.18) * env * debitMul;
      M.debitFilet = Q;
      if (Q <= 1e-6) return;
      tFilet += dt;
      const grappe = 0.75 + 0.18 * Math.sin(tFilet * 9 + 1.7 * Math.sin(tFilet * 2.1)) + 0.08 * Math.sin(tFilet * 27);
      const n = 950 * Math.min(1.3, Q / 0.0022) * grappe;
      accFilet += n * dt;
      const vol = Q * dt, k = Math.floor(accFilet); accFilet -= k;
      if (k <= 0) { reserve -= 0; return; }
      const mg = vol / k;
      const col = emballe(couleurFilet[0], couleurFilet[1], couleurFilet[2]);
      for (let q = 0; q < k; q++) {
        const a = rnd() * 6.283, rr = (rnd() + rnd() - 1) * 0.012, vy0 = -0.9 - rnd() * 0.9;
        const j = nait(src.x + Math.cos(a) * rr, SOURCE_Y + vy0 * rnd() * dt, src.z + Math.sin(a) * rr, (rnd() - 0.5) * 0.03, vy0, (rnd() - 0.5) * 0.03, AIR, 0.008 + rnd() * 0.005, col, 4);
        if (j < 0) break;
        gm[j] = mg; gfil[j] = 1; reserve -= mg;
      }
    }
    function pilote(dt) {
      // le filet se promène sur le plateau du haut ; parfois il s'approche du bord
      const P0 = PLATEAUX[0];
      if (!tire && auto && temps - derniereMain > 30) {
        tChoix -= dt;
        if (tChoix <= 0) {
          const bord = rnd() < 0.15;
          cible.x = P0.x + (bord ? (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.2) : (rnd() - 0.5) * 1.1);
          cible.z = (rnd() - 0.5) * 0.2;
          tChoix = 12 + rnd() * 26;
        }
      }
      const v = tire ? 2.5 : 0.07, d = Math.hypot(cible.x - src.x, cible.z - src.z);
      if (d > 1e-5) { const s = Math.min(1, (v * dt) / d); src.x += (cible.x - src.x) * s; src.z += (cible.z - src.z) * s; }
      envT -= dt; if (envT <= 0) { envC = 0.55 + rnd() * 0.85; envT = 25 + rnd() * 50; }
      env += (envC - env) * dt * 0.05;
      // la pluie : niveau choisi, ou qui varie seul (accalmies, averses)
      if (nuage.regle === 'auto') {
        nuage.tC -= dt;
        if (nuage.tC <= 0) {
          const r = rnd();
          nuage.cible = r < 0.2 ? 0 : r < 0.42 ? 0.3 : r < 0.72 ? 0.8 : r < 0.9 ? 1.4 : 2.4;
          nuage.tC = 35 + rnd() * 70;
        }
      } else nuage.cible = NIVEAUX[nuage.regle] !== undefined ? NIVEAUX[nuage.regle] : 1;
      if (nuage.giboulee > 0) nuage.giboulee -= dt;
      nuage.niveau += ((nuage.giboulee > 0 ? Math.max(nuage.cible, 2) : nuage.cible) - nuage.niveau) * dt * 0.12;
      // le nuage dérive au-dessus de la pile
      if (temps - nuage.main > 25) {
        nuage.tPos -= dt;
        if (nuage.tPos <= 0) { nuage.cx = -1.1 + rnd() * 2.3; nuage.cz = (rnd() - 0.5) * 0.5; nuage.tPos = 20 + rnd() * 40; }
      }
      const dn = Math.hypot(nuage.cx - nuage.x, nuage.cz - nuage.z), vn = temps - nuage.main < 1 ? 2.5 : 0.09;
      if (dn > 1e-4) { const s = Math.min(1, vn * dt / dn); nuage.x += (nuage.cx - nuage.x) * s; nuage.z += (nuage.cz - nuage.z) * s; }
    }
    function pluie(dt) {
      stats.pluie = nuage.niveau;
      // les gouttes, sous le nuage
      accPluie += dt * 420 * nuage.niveau;
      while (accPluie >= 1) {
        accPluie -= 1;
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.95;
        const x = nuage.x + Math.cos(a) * r * 1.15, z = nuage.z + Math.sin(a) * r * 0.55;
        const j = nait(x, NUAGE_Y - 0.2 - rnd() * 0.2, z, 0.05 + (rnd() - 0.5) * 0.04, -6.5 - rnd() * 1.5, (rnd() - 0.5) * 0.04, GOUTTE, 0.007, 0, 3);
        if (j < 0) break;
        gw[j] = 4e-6;
      }
      // les flocons du nuage
      accNuee += dt * 6;
      while (accNuee >= 1) {
        accNuee -= 1;
        const i = nait(nuage.x + (rnd() - 0.5) * 2.2, NUAGE_Y + (rnd() - 0.3) * 0.4, nuage.z + (rnd() - 0.5) * 1.0, 0, 0, 0, NUEE, 0.32 + rnd() * 0.36, 0, 7 + rnd() * 5);
        if (i < 0) break;
        const u = i * 3; gu[u] = (rnd() - 0.5) * 2.4; gu[u + 1] = (rnd() - 0.35) * 0.45 - Math.abs(gu[u]) * 0.08; gu[u + 2] = (rnd() - 0.5) * 1.0; ga[i] = 0;
      }
      // les poussières qui flottent dans la lumière
      accPous += dt * 2.2;
      while (accPous >= 1) {
        accPous -= 1;
        const i = nait(-3 + rnd() * 6, -1.5 + rnd() * 9, -1 + rnd() * 3, (rnd() - 0.5) * 0.06 + 0.02, (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.03, FLOTTE, 0.004 + rnd() * 0.004, 0, 9);
        if (i >= 0) ga[i] = 0;
      }
    }

    /* ═════ le temps lent : teinte de chaque plateau, séchage, traces ═════ */
    function apresPl(dt) {
      const amort = Math.exp(-dt / 40), seche = dt / 80 * M.secheK, tint = 1 - Math.exp(-dt / 7);
      for (let k = 0; k < NP; k++) {
        const s = PL[k], b = k * NC;
        s.phase = k * 0.2 + 0.05 + temps / 1300;
        teinte(s.phase, s.couleur);
        const R = s.couleur[0], G = s.couleur[1], B = s.couleur[2];
        for (let z = 1; z < NZp - 1; z++) for (let x = 1; x < NXp - 1; x++) {
          const i = b + z * NXp + x;
          let f = frais[i] * amort; if (f < 0.003) f = 0; frais[i] = f;
          if (eau[i] > 0) { const e = eau[i] - seche * (w[i] > 0 ? 0.1 : 1); eau[i] = e > 0 ? e : 0; if (e < 0.35 || e > 0.8) eveil[i] = 1; }
          if (sand[i] > 0.0005) { cr[i] += (R - cr[i]) * tint; cg[i] += (G - cg[i]) * tint; cb[i] += (B - cb[i]) * tint; }
        }
      }
    }
    // des grains qui roulent là où le sable bouge (pour l'œil)
    function grainsCoulee() {
      if (nBouge === 0) return;
      const n = Math.min(14, Math.ceil(nBouge * 0.06));
      for (let q = 0; q < n; q++) {
        const i = bouge[(rnd() * nBouge) | 0], k = (i / NC) | 0, s = PL[k];
        const lx = ox[i] + (rnd() - 0.5) * PLATEAUX[k].dx, lz = oz[i] + (rnd() - 0.5) * PLATEAUX[k].dx;
        versMonde(k, lx, h[i] + 0.008, lz, tmp);
        const gx = (h[i + 1] - h[i - 1]) + (ox[i + 1] - ox[i - 1]) * s.tq, gz = h[i + NXp] - h[i - NXp], gl = Math.hypot(gx, gz) + 1e-6;
        const v = 0.25 + rnd() * 0.5, vlx = -gx / gl * v, vlz = -gz / gl * v;
        const j = nait(tmp[0], tmp[1], tmp[2], s.cos * vlx + s.vsx, s.sin * vlx + 0.25 + rnd() * 0.4, vlz, AIR, 0.007 + rnd() * 0.004, emballe(cr[i], cg[i], cb[i]), 1.5);
        if (j >= 0) gb[j] = 1;
      }
    }

    /* ═════ les gestes ═════ */
    let geste = null;
    function geste_(g) {
      if (g.phase === 'haut') { if (g.outil === 'filet') tire = false; if (geste && geste.outil === 'filet') tire = false; geste = null; return; }
      derniereMain = temps;
      geste = g;
      const o = g.outil, k = g.plateau;
      if (o === 'filet') {
        tire = true;
        cible.x = Math.max(-1.7, Math.min(1.8, g.x)); cible.z = Math.max(-0.4, Math.min(0.4, g.z || 0));
        return;
      }
      if (o === 'arroser') {
        nuage.main = temps; nuage.cx = Math.max(-1.8, Math.min(1.9, g.x)); nuage.cz = Math.max(-0.45, Math.min(0.45, g.z || 0));
        if (g.phase === 'bas') { nuage.giboulee = 6; M.evts.push(['pluie', 1, -1]); }
        return;
      }
      if (k === undefined || k < 0 || k >= NP) return;
      const s = PL[k], P = PLATEAUX[k];
      if (o === 'pousser') {
        // pousser : un appui vers le bas là où le doigt touche (oscillation), le geste balance le plateau ;
        // sur un plateau déjà tendu, l'appui le provoque : il bascule
        const lx = g.lx || 0, bout = Math.min(1, Math.abs(lx) / (P.W * 0.5));
        if (g.phase === 'bas') {
          s.om += -Math.sign(lx || 1) * (0.5 + 1.1 * bout);
          if (s.loquet && s.tension > 0.55 && rnd() < 0.35 + s.tension * 0.6) {
            s.loquet = false; s.colle = false; s.tRelache = temps; s.cascade = 1; stats.bascules++; stats.parPlateau[k]++;
            M.evts.push(['bascule', 1, k]); journal.push([+temps.toFixed(2), k, lx > 0 ? -1 : 1, +s.Ms.toFixed(4), 1, 'main']);
          }
          M.evts.push(['pousse', 0.6, k]);
        } else s.om += Math.max(-0.6, Math.min(0.6, (g.vy || 0) * lx * 0.8 * SIM_DT * 6));
        if (s.loquet) { s.colle = false; s.th0 = s.th; }
        s.vsx += Math.max(-0.8, Math.min(0.8, (g.vx || 0) * 0.22)) * (g.phase === 'bas' ? 0.3 : 1);
        s.vsz += Math.max(-0.5, Math.min(0.5, (g.vz || 0) * 0.15));
        s.frisson = Math.min(1.5, s.frisson + 0.4);
        return;
      }
      if (o === 'mouiller') { mouillePl(k, g.lx, g.lz, 0.3, g.phase === 'bas' ? 0.5 : 0.2); if (g.phase === 'bas') M.evts.push(['eau', 0.6, k]); return; }
      if (o === 'souffler') { if (g.phase === 'bouge' && g.v > 0.05) soufflePl(k, g.lx, g.lz, g.dlx || 0, g.dlz || 0, Math.min(1.6, 0.5 + g.v * 0.35)); return; }
      if (o === 'sculpter') {
        if (g.phase === 'bas') { sillonPl(k, g.lx, g.lz, 1, 0, 0.8, 0.22); return; }
        if (g.v > 1.25) { balayePl(k, g.lx, g.lz, g.dlx || 0, g.dlz || 0, g.v, 0.36); M.evts.push(['balai', 0.6, k]); }
        else {
          if (g.chemin && g.chemin.length) {
            // le sillon suit les points intermédiaires reçus du doigt au lieu de couper en ligne droite
            const P = [g.lx - (g.dlx || 0), g.lz - (g.dlz || 0)].concat(g.chemin, [g.lx, g.lz]), seg = [];
            let L = 0; for (let j = 2; j < P.length; j += 2) { const l = Math.hypot(P[j] - P[j - 2], P[j + 1] - P[j - 1]); seg.push(l); L += l; }
            const n = Math.max(1, Math.min(12, Math.ceil(L / 0.035)));
            let i = 0, acc = 0;
            for (let q = 1; q <= n; q++) {
              const d = (L * q) / n;
              while (i < seg.length - 1 && acc + seg[i] < d) { acc += seg[i]; i++; }
              const u = seg[i] > 1e-9 ? Math.min(1, Math.max(0, (d - acc) / seg[i])) : 1;
              sillonPl(k, P[2 * i] + (P[2 * i + 2] - P[2 * i]) * u, P[2 * i + 1] + (P[2 * i + 3] - P[2 * i + 1]) * u, g.dlx || 1, g.dlz || 0, 1, 0.24);
            }
          } else {
            const n = Math.max(1, Math.min(12, Math.ceil(Math.hypot(g.dlx || 0, g.dlz || 0) / 0.035)));
            for (let q = 1; q <= n; q++) sillonPl(k, g.lx - (g.dlx || 0) * (1 - q / n), g.lz - (g.dlz || 0) * (1 - q / n), g.dlx || 1, g.dlz || 0, 1, 0.24);
          }
        }
      }
    }
    function continu(dt) {
      if (!geste) return;
      if (geste.outil === 'mouiller' && geste.plateau >= 0) mouillePl(geste.plateau, geste.lx, geste.lz, 0.3, dt * 2.2);
    }
    function cases(k, lx, lz, rayon, f) {
      const P = PLATEAUX[k], rc = Math.ceil(rayon / P.dx);
      const x0 = Math.round(lx / P.dx + (NXp - 1) / 2), z0 = Math.round(lz / P.dx + (NZp - 1) / 2);
      for (let dz = -rc; dz <= rc; dz++) for (let dx = -rc; dx <= rc; dx++) {
        const x = x0 + dx, z = z0 + dz; if (x < 1 || z < 1 || x > NXp - 2 || z > NZp - 2) continue;
        const d = Math.hypot(dx, dz) * P.dx; if (d >= rayon) continue;
        f(k * NC + z * NXp + x, d / rayon, (x - (NXp - 1) / 2) * P.dx - lx, (z - (NZp - 1) / 2) * P.dx - lz);
      }
    }
    function mouillePl(k, lx, lz, rayon, force) {
      cases(k, lx, lz, rayon, (i, d) => { if (sand[i] > 0.002) { eau[i] = Math.min(1, eau[i] + lisse(1 - d) * force); reveil(i); } });
    }
    function sillonPl(k, lx, lz, dX, dZ, intens, rayon) {
      const L = Math.hypot(dX, dZ) || 1, nx = -dZ / L, nz = dX / L;
      let pris = 0, somme = 0; const berges = [];
      cases(k, lx, lz, rayon, (i, d, px, pz) => {
        const dn = Math.abs(px * nx + pz * nz);
        if (dn < rayon * 0.45) {
          const q = (1 - Math.pow(dn / (rayon * 0.45), 2)) * (1 - d * d), t = Math.min(sand[i], q * intens * 0.05);
          if (t > 0) { sand[i] -= t; h[i] -= t; pris += t; frais[i] = 1; reveil(i); }
        } else { const wgt = Math.sin(Math.PI * (dn - rayon * 0.45) / (rayon * 0.55)) * (1 - d * d); if (wgt > 0.01) { berges.push(i, wgt); somme += wgt; } }
      });
      if (pris > 0 && somme > 0) for (let q = 0; q < berges.length; q += 2) { const i = berges[q]; ajoute(i, pris * berges[q + 1] / somme, cr[i], cg[i], cb[i], eau[i], 1); }
      return pris;
    }
    function balayePl(k, lx, lz, dX, dZ, v, rayon) {
      const L = Math.hypot(dX, dZ) || 1, ux = dX / L, uz = dZ / L, pousse = Math.min(0.24, 0.08 + v * 0.06);
      cases(k, lx, lz, rayon, (i, d, px, pz) => {
        const t = Math.min(sand[i] * 0.45, 0.03 * (1 - d * d) * Math.min(1, v / 1.6) * (1 - 0.8 * Math.min(1, eau[i] * 1.5)));
        if (t <= 0) return;
        sand[i] -= t; h[i] -= t; coule[i] = 1; frais[i] = 1; reveil(i);
        deposePl(k, lx + px + ux * pousse, lz + pz + uz * pousse, t * PLATEAUX[k].dx * PLATEAUX[k].dx, cr[i], cg[i], cb[i], eau[i], 1);
      });
      const s = PL[k];
      for (let q = 0; q < 16; q++) {
        versMonde(k, lx + (rnd() - 0.5) * 0.15, hLocal(k, lx, lz) + 0.02, lz + (rnd() - 0.5) * 0.15, tmp);
        const i = k * NC + Math.round(lz / PLATEAUX[k].dx + (NZp - 1) / 2) * NXp + Math.round(lx / PLATEAUX[k].dx + (NXp - 1) / 2);
        nait(tmp[0], tmp[1], tmp[2], (s.cos * ux) * Math.min(v, 3) * 0.8 + (rnd() - 0.5) * 0.3, 0.4 + rnd() * 0.8, uz * Math.min(v, 3) * 0.8, AIR, 0.007 + rnd() * 0.005, emballe(cr[i] || 200, cg[i] || 180, cb[i] || 150), 3);
      }
    }
    function soufflePl(k, lx, lz, dX, dZ, force) {
      const L = Math.hypot(dX, dZ) || 1, ux = dX / L, uz = dZ / L, s = PL[k], P = PLATEAUX[k];
      cases(k, lx, lz, 0.45, (i, d, px, pz) => {
        if (rnd() > 0.5 || sand[i] < 0.004 || eau[i] > 0.3) return;
        const q = Math.min(sand[i] * 0.3, 0.005 * force);
        sand[i] -= q; h[i] -= q; reveil(i); frais[i] = Math.max(frais[i], 0.4);
        const saut = (0.3 + rnd() * 0.8) * force;
        if (!deposePl(k, lx + px + ux * saut, lz + pz + uz * saut, q * P.dx * P.dx, cr[i], cg[i], cb[i], 0, 0.4, true)) {
          // soufflé par-dessus le bord : il tombe
          versMonde(k, lx + px, h[i] + 0.02, lz + pz, tmp);
          const j = nait(tmp[0], tmp[1], tmp[2], s.cos * ux * 1.2, 0.3, uz * 1.2, AIR, 0.008, emballe(cr[i], cg[i], cb[i]), 6);
          if (j >= 0) gm[j] = q * P.dx * P.dx; else versAbime(q * P.dx * P.dx, emballe(cr[i], cg[i], cb[i]));
        }
        if (rnd() < 0.4) { versMonde(k, lx + px, h[i] + 0.01, lz + pz, tmp); nait(tmp[0], tmp[1], tmp[2], s.cos * ux * (1 + rnd() * 1.5), 0.3 + rnd() * 0.6, uz * (1 + rnd() * 1.5), AIR, 0.007, emballe(cr[i], cg[i], cb[i]), 2); }
      });
      s.vsx += s.cos * ux * 0.03 * force; s.vsz += uz * 0.03 * force;
      versMonde(k, lx, hLocal(k, lx, lz), lz, tmp);
      bouffee(tmp[0], tmp[1], tmp[2], s.cos * ux * 0.8, uz * 0.8, 2, 0.16, emballe(200, 185, 160));
    }
    function action(nom) {
      if (nom !== 'avalanche' && nom !== 'bascule') return;
      derniereMain = temps;
      // le plateau le plus tendu lâche
      let best = 0, bk = 0;
      for (let k = 0; k < NP; k++) if (PL[k].loquet && PL[k].Ms > best) { best = PL[k].Ms; bk = k; }
      const s = PL[bk];
      if (s.loquet) { s.loquet = false; s.colle = false; s.tRelache = temps; const cote = s.A >= 0 ? 1 : -1; s.om += -cote * 0.6; stats.bascules++; stats.parPlateau[bk]++; s.cascade = 1; M.evts.push(['bascule', 1, bk]); journal.push([+temps.toFixed(2), bk, -cote, +s.Ms.toFixed(4), 1, 'main']); }
    }

    /* ═════ un pas ═════ */
    function pas(dt) {
      temps += dt;
      decal = 0.02 * Math.sin((temps * 2 * Math.PI) / 97) + 0.012 * Math.sin((temps * 2 * Math.PI) / 23 + 1.3);
      pilote(dt);
      emetFilet(dt);
      pluie(dt);
      emetVortex(dt);
      for (let k = 0; k < NP; k++) mecanique(k, dt);
      majGrains(dt);
      for (let k = 0; k < NP; k++) { avalanchePl(k, false); eauPlateau(k, dt); debords(k); }
      vidange(dt);
      bassinPas();
      deposeBassin();
      if (M.rafale > 0.05) for (let k = 0; k < NP; k++) if (rnd() < M.rafale * 0.3) soufflePl(k, (rnd() - 0.5) * PLATEAUX[k].W * 0.6, (rnd() - 0.5) * 0.3, 1, 0, 0.6 + M.rafale);
      M.rafale *= Math.exp(-dt * 0.8);
    }
    function apres(n) {
      const dt = n * SIM_DT;
      apresPl(dt); humidite(); profilBassin(); grainsCoulee();
      M.impacts = impactsFrame; M.gouttesF = gouttesFrame; impactsFrame = 0; gouttesFrame = 0;
      // les chocs de cascade (pour le son) : la masse reçue par plateau depuis la dernière image
      for (let k = 0; k < NP; k++) { if (chocPlateau[k] > 0.004) M.evts.push(['choc', Math.min(1, chocPlateau[k] / 0.02), k]); chocPlateau[k] = 0; }
    }
    function marques() { nBouge = 0; }

    /* ── l'état de départ : des plateaux déjà chargés, un bassin déjà riche ── */
    remplirBassin();
    for (let k = 0; k < NP; k++) {
      const P = PLATEAUX[k], s = PL[k];
      teinte(k * 0.2 + 0.05, s.couleur);
      const cx = (rnd() - 0.5) * P.W * 0.3, cz = (rnd() - 0.5) * P.D * 0.3, H = 0.12 + rnd() * 0.12;
      for (let z = 2; z < NZp - 2; z++) for (let x = 2; x < NXp - 2; x++) {
        const i = k * NC + z * NXp + x, d = Math.hypot(ox[i] - cx, oz[i] - cz);
        const s0 = Math.max(0, H - d * 0.62) * (0.9 + 0.2 * rnd());
        sand[i] = s0; h[i] = bed[i] + s0; cr[i] = s.couleur[0]; cg[i] = s.couleur[1]; cb[i] = s.couleur[2];
      }
      pose(k);
    }
    for (let r = 0; r < 60; r++) for (let k = 0; k < NP; k++) avalanchePl(k, true);
    for (let i = 0; i < N; i++) { sp[i] = 0; spR[i] = spG[i] = spB[i] = spE[i] = 0; }
    stats.declenche = 0; stats.aval = 0;
    for (let k = 0; k < NP; k++) couples(k);

    Object.defineProperties(M, Object.getOwnPropertyDescriptors({
      pas, apres, marques, geste: geste_, continu, action,
      get temps() { return temps; }, set temps(v) { temps = v; },
      get vivants() { return vivants; },
      get src() { return src; }, get cible() { return cible; }, get nuage() { return nuage; }, get reserve() { return reserve; }, set reserve(v) { reserve = v; },
      get transit() { return transit; }, get debitMul() { return debitMul; }, get env() { return env; },
      get auto() { return auto; }, set auto(v) { auto = v; },
      reglages(o) {
        if (o.debit !== undefined) debitMul = o.debit; if (o.vent !== undefined) ventMul = o.vent; if (o.auto !== undefined) auto = o.auto;
        if (o.pluie !== undefined) nuage.regle = o.pluie;
      },
      // pour l'image, l'état chaud et les essais
      PL, h, sand, bed, cr, cg, cb, eau, w, sed, frais, coule, eveil, occ, bR, bG, bB, moi, top, vide,
      get orifice() { return orifice; }, set orifice(v) { orifice = v; }, ouvert, get tOrifice() { return tOrifice; }, set tOrifice(v) { tOrifice = v; },
      hLocal, versLocal, versMonde,
      // le bilan exact du sable (m³) : plateaux, eau chargée, débords, bassin, réserve, transit, grains en vol
      bilan() {
        let pl = 0, en = 0, bas = 0, vol = 0;
        for (let k = 0; k < NP; k++) { const b = k * NC, d2 = PLATEAUX[k].dx * PLATEAUX[k].dx; for (let c = 0; c < NC; c++) { const i = b + c; pl += sand[i] * d2; en += sed[i] * d2 + (sp[i] * d2) + wpS[i]; } }
        for (let i = 0; i < BN; i++) if (occ[i] === 1) bas++;
        let ac = 0; for (let x = 0; x < BW; x++) ac += acc[x];
        for (let i = 0; i < MAXG; i++) if (gs[i] !== LIBRE) vol += gm[i];
        let tr = 0; for (let q = 0; q < transit.length; q++) tr += transit[q][1];
        return { plateaux: pl, enEau: en, bassin: (bas + ac) * BASSIN.vol, reserve, transit: tr, vol, total: pl + en + (bas + ac) * BASSIN.vol + reserve + tr + vol };
      },
      grainsPour(out) {
        let n = 0; const max = (out.length / 12) | 0;
        for (let i = 0; i < MAXG && n < max; i++) {
          const st = gs[i]; if (st === LIBRE) continue;
          const p = i * 3, o = n * 12;
          out[o] = gp[p]; out[o + 1] = gp[p + 1]; out[o + 2] = gp[p + 2]; out[o + 3] = gtaille[i];
          out[o + 4] = gv[p]; out[o + 5] = gv[p + 1]; out[o + 6] = gv[p + 2];
          out[o + 7] = ga[i]; out[o + 8] = gcol[i]; out[o + 9] = gg[i]; out[o + 10] = st; out[o + 11] = gfil[i] ? 1 : gm[i] > 0 ? 0.5 : 0;
          n++;
        }
        return n;
      },
      image(prendre, gen, ms, n) {
        const hp = prendre('hp', Float32Array, N), ap = prendre('ap', Uint8Array, N * 4), bp = prendre('bp', Uint8Array, N * 4);
        hp.set(h);
        for (let i = 0, j = 0; i < N; i++, j += 4) {
          ap[j] = cr[i]; ap[j + 1] = cg[i]; ap[j + 2] = cb[i]; ap[j + 3] = Math.min(255, eau[i] * 255);
          bp[j] = Math.min(255, w[i] * 5000); bp[j + 1] = Math.min(255, frais[i] * 255); bp[j + 2] = Math.min(255, coule[i] * 255); bp[j + 3] = Math.min(255, sand[i] * 1200);
        }
        const poses = prendre('poses', Float32Array, NP * 16);
        for (let k = 0; k < NP; k++) {
          const s = PL[k], o = k * 16;
          poses[o] = s.pivot[0]; poses[o + 1] = s.pivot[1]; poses[o + 2] = s.pivot[2]; poses[o + 3] = s.th; poses[o + 4] = s.om;
          poses[o + 5] = s.frisson; poses[o + 6] = s.tension; poses[o + 7] = s.loquet ? 1 : 0; poses[o + 8] = s.sx; poses[o + 9] = s.sz;
          poses[o + 10] = s.Ms; poses[o + 11] = s.secousse; poses[o + 12] = s.couleur[0]; poses[o + 13] = s.couleur[1]; poses[o + 14] = s.couleur[2]; poses[o + 15] = s.yo;
        }
        const bas = prendre('bassin', Uint8Array, BN * 4);
        for (let i = 0, j = 0; i < BN; i++, j += 4) {
          const o = occ[i];
          if (o === 1) { bas[j] = bR[i]; bas[j + 1] = bG[i]; bas[j + 2] = bB[i]; bas[j + 3] = moi[i]; }
          else if (o === 2) { bas[j] = 0; bas[j + 1] = 0; bas[j + 2] = 0; bas[j + 3] = 255; }
          else { bas[j] = 0; bas[j + 1] = 0; bas[j + 2] = 0; bas[j + 3] = 0; }
        }
        const profil = prendre('profil', Float32Array, BW);
        for (let x = 0; x < BW; x++) profil[x] = BASSIN.y0 + top[x] * BC;
        const g = prendre('g', Float32Array, 16000 * 12), ng = this.grainsPour(g);
        let enTransit = 0; for (let q = 0; q < transit.length; q++) enTransit += transit[q][1];
        let surPl = 0; for (let k = 0; k < NP; k++) surPl += PL[k].Ms;
        let plein = 0; for (let i = 0; i < BN; i++) if (occ[i] === 1) plein++;
        const ev = M.evts.splice(0);
        const aval = M.avalFrame; M.avalFrame = 0;
        const msg = {
          kind: 'image', gen, scene: 'archipel', suspendu: true, t: temps, hp, ap, bp, poses, bassin: bas, profil, g, ng,
          filet: [src.x, src.z, SOURCE_Y, hLocal(0, 0, 0), Math.min(1.4, (M.debitFilet || 0) / 0.0022), 0],
          nuage: [nuage.x, NUAGE_Y, nuage.z, nuage.niveau],
          orifices: [ouvert[0], ouvert[1], Math.min(1, fluxVortex * 40)],
          maxH: 6, ms: ms || 0, pas: n || 0,
          son: { aval, impacts: M.impacts || 0, vent: 0.2 + 0.3 * (M.rafale || 0), pluie: nuage.niveau, filet: Math.min(1.4, (M.debitFilet || 0) / 0.0022), vortex: Math.min(1, fluxVortex * 40), evts: ev, tension: PL.map((s) => s.tension) },
          stats: {
            sable: surPl + plein * BASSIN.vol + reserve + enTransit, cible: 0, grains: vivants, declenche: stats.declenche, bascules: stats.bascules, parPlateau: stats.parPlateau.slice(),
            chaineMax: stats.chaineMax, enChaine: stats.enChaine, reserve, transit: enTransit, plateaux: PL.map((s) => +s.Ms.toFixed(4)), angles: PL.map((s) => +(s.th * 57.3).toFixed(1)),
            bassin: plein / BN, recuPl: stats.recuPl.map((v) => +v.toFixed(3)), bassinRecu: +stats.bassinRecu.toFixed(3), perdu: +stats.perdu.toFixed(3), pluie: nuage.niveau, gouttes: stats.gouttes, effondre: stats.effondre, coups: stats.coups, aval: stats.aval,
          },
        };
        return { msg, tr: [hp.buffer, ap.buffer, bp.buffer, poses.buffer, bas.buffer, profil.buffer, g.buffer] };
      },
    }));
    return M;
  }

  /* ═════ l'état chaud : un archipel déjà en marche ═════ */
  const MAGIC = 0x53555331;
  function emballer(m) {
    const N = NP * NC;
    const tete = 256, o = new Uint8Array(tete + N * 6 + BN * 5);
    const dv = new DataView(o.buffer);
    dv.setUint32(0, MAGIC); dv.setFloat32(4, m.temps); dv.setFloat32(8, m.reserve); dv.setFloat32(12, m.src.x); dv.setFloat32(16, m.src.z);
    dv.setFloat32(20, m.nuage.x); dv.setFloat32(24, m.nuage.z); dv.setFloat32(28, m.nuage.niveau); dv.setUint8(32, m.orifice); dv.setFloat32(36, m.tOrifice);
    for (let k = 0; k < NP; k++) { const s = m.PL[k], b = 64 + k * 24; dv.setFloat32(b, s.th); dv.setFloat32(b + 4, s.om); dv.setUint8(b + 8, s.loquet ? 1 : 0); dv.setFloat32(b + 12, s.sx); dv.setFloat32(b + 16, s.frisson); }
    let ps = 0;
    for (let i = 0; i < N; i++) {
      const q = Math.min(65535, Math.round(m.sand[i] / 2e-5)), d = (q - ps) & 65535; ps = q;
      o[tete + i] = d & 255; o[tete + N + i] = d >> 8;
      o[tete + 2 * N + i] = m.cr[i]; o[tete + 3 * N + i] = m.cg[i]; o[tete + 4 * N + i] = m.cb[i]; o[tete + 5 * N + i] = Math.min(255, m.eau[i] * 255);
    }
    const b2 = tete + N * 6;
    for (let i = 0; i < BN; i++) { o[b2 + i] = m.occ[i]; o[b2 + BN + i] = m.bR[i]; o[b2 + 2 * BN + i] = m.bG[i]; o[b2 + 3 * BN + i] = m.bB[i]; o[b2 + 4 * BN + i] = m.moi[i]; }
    return o;
  }
  function deballer(m, o) {
    const N = NP * NC, tete = 256;
    if (!m || !m.suspendu || o.length !== tete + N * 6 + BN * 5) return false;
    const dv = new DataView(o.buffer, o.byteOffset, o.byteLength);
    if (dv.getUint32(0) !== MAGIC) return false;
    m.temps = dv.getFloat32(4); m.reserve = dv.getFloat32(8); m.src.x = m.cible.x = dv.getFloat32(12); m.src.z = m.cible.z = dv.getFloat32(16);
    m.nuage.x = m.nuage.cx = dv.getFloat32(20); m.nuage.z = m.nuage.cz = dv.getFloat32(24); m.nuage.niveau = dv.getFloat32(28); m.orifice = dv.getUint8(32); m.tOrifice = dv.getFloat32(36);
    m.ouvert[m.orifice] = 1; m.ouvert[m.orifice ^ 1] = 0;
    for (let k = 0; k < NP; k++) { const s = m.PL[k], b = 64 + k * 24; s.th = dv.getFloat32(b); s.om = dv.getFloat32(b + 4); s.loquet = dv.getUint8(b + 8) === 1; s.colle = s.loquet; s.sx = dv.getFloat32(b + 12); s.frisson = dv.getFloat32(b + 16); s.thW = 99; }
    let ps = 0;
    for (let i = 0; i < N; i++) {
      ps = (ps + (o[tete + i] | (o[tete + N + i] << 8))) & 65535;
      const s = ps * 2e-5; m.sand[i] = s; m.h[i] = m.bed[i] + s;
      m.cr[i] = o[tete + 2 * N + i]; m.cg[i] = o[tete + 3 * N + i]; m.cb[i] = o[tete + 4 * N + i]; m.eau[i] = o[tete + 5 * N + i] / 255;
      m.w[i] = 0; m.sed[i] = 0; m.frais[i] = 0;
    }
    const b2 = tete + N * 6;
    for (let i = 0; i < BN; i++) { m.occ[i] = o[b2 + i]; m.bR[i] = o[b2 + BN + i]; m.bG[i] = o[b2 + 2 * BN + i]; m.bB[i] = o[b2 + 3 * BN + i]; m.moi[i] = o[b2 + 4 * BN + i]; }
    m.top.fill(0); m.eveil.fill(1);
    m.apres(1);
    return true;
  }

  return { Monde, emballer, deballer, PLATEAUX, BASSIN, NXp, NZp, NC, NP, RIM, RIM_BOUT, ENCOCHE, MAT, SOURCE_Y, NUAGE_Y, MER, PALETTE, SIM_DT };
}
if (typeof module !== 'undefined') module.exports = SABLE_SUSPENDU;
