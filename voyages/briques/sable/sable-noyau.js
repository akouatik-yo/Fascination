/* Voyages — briques/sable · le noyau : la simulation du sable, sans DOM.
   Une seule fonction, SABLE_NOYAU, lancée dans un worker (depuis sa source) ou dans la page (repli).

   Le sable est un champ de hauteur (320 × 200 cases de 4 cm du monde) posé sur un socle, et des grains
   individuels là où leur présence change l'image (filet qui tombe, rebonds, éjectas, coulées, saltation,
   poussière). Réécrit pour Voyages d'après les quatre versions « Dune vivante » (arena.ai, sans licence :
   idées, formules et nombres réexprimés, voir CREDITS.md), avec ces méthodes publiées :
   - hystérésis de l'angle de talus (Bagnold ; Forterre et Pouliquen) : une pente tient jusqu'à ~37° (angle
     critique, avec un désordre gelé de ±4° qui « respire » lentement, cf. Pelletier et al. 2015) et la
     coulée ne s'arrête qu'à ~31° ; l'escarpement remonte dans la zone bistable ;
   - transfert de matière à seuil vers les voisins plus bas (érosion « thermique », Musgrave, Kolb, Mace 1989) ;
   - transport éolien par paquets de Werner (1995) : prélèvement, sauts sous le vent, dépôt probabiliste,
     zones d'ombre à 15° ; corniche sous la crête ;
   - impacts grain-lit (Mitha et al. 1986, Anderson et Haff, Chen et al. 2019) : restitution tirée au
     hasard, éjectas lents à ~60° ; filet en grappes (Royer et al. 2009).
   Ajouts de cette fusion : sable mouillé (cohésion, séchage, effondrement), souffle local et rafales,
   poussière en suspension, sillon, digue, balayage et brèche réunis dans un même monde, état chaud. */
function SABLE_NOYAU() {
  'use strict';
  const NX = 320, NZ = 200, DX = 0.04, WX = NX * DX, WZ = NZ * DX, N = NX * NZ;
  const TAN_DYN = 0.6;      // ~31° : la coulée s'arrête
  const TAN_START = 0.75;   // ~37° : la pente lâche (moyenne)
  const TAN_OMBRE = 0.268;  // tan 15° : zone d'ombre de Werner
  const PEAU = 0.025;       // épaisseur de la couche de surface qui porte la couleur
  const PEAU_EAU = 0.05;    // épaisseur qui porte l'humidité
  const COHESION = 1.45;    // supplément de tangente d'un sable gorgé d'eau (tient à ~65°)
  const SIM_DT = 1 / 60;
  const HAUT_FILET = 7.2;
  const S2 = Math.SQRT2;
  const DIST = [1, 1, 1, 1, S2, S2, S2, S2];
  const OFF = [1, -1, NX, -NX, NX + 1, NX - 1, -NX + 1, -NX - 1];

  /* terrasses de l'Archipel : plateaux superelliptiques à hauteurs décroissantes, chacun sa teinte */
  const TERRASSES = [
    { x: -3.4, z: -1.4, rx: 1.55, rz: 1.05, h: 2.5, pal: 0.06 },
    { x: -0.9, z: -0.5, rx: 1.45, rz: 1.0, h: 1.95, pal: 0.28 },
    { x: 1.5, z: -1.1, rx: 1.35, rz: 0.95, h: 1.45, pal: 0.5 },
    { x: 3.7, z: -0.2, rx: 1.25, rz: 0.9, h: 1.0, pal: 0.72 },
    { x: -2.2, z: 1.5, rx: 1.35, rz: 0.95, h: 1.3, pal: 0.92 },
    { x: 0.4, z: 1.9, rx: 1.25, rz: 0.9, h: 0.85, pal: 0.4 },
    { x: 2.9, z: 2.5, rx: 1.35, rz: 0.95, h: 0.45, pal: 0.15 },
    { x: -4.3, z: -3.0, rx: 1.2, rz: 0.85, h: 1.7, pal: 0.6 },
    { x: 4.6, z: -2.6, rx: 1.1, rz: 0.8, h: 0.6, pal: 0.85 },
  ];
  const ECHANCRURE = { x: -2.0, z: -0.97, y: 2.9, ax: -1.8, az: -0.9 };
  const FOND_ABIME = -6;

  const SCENES = {
    dunes: { vent: 1, debit: 1500, volume: 0.07, source: [-1.4, -0.7], spots: null, filet2: null, poussiere: 0.6, sousPas: 2 },
    archipel: { vent: 0.35, debit: 1500, volume: 0.075, source: [TERRASSES[0].x, TERRASSES[0].z], spots: TERRASSES.map((t) => [t.x, t.z]),
      filet2: { x: ECHANCRURE.x, z: ECHANCRURE.z, y: ECHANCRURE.y }, poussiere: 1, sousPas: 1 },
  };

  /* ───────── hasard reproductible et bruit de gradient (écrits ici) ───────── */
  function hasard(graine) {
    let s = (graine >>> 0) || 0x9e3779b9;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function bruit2(r) {
    const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
    const p = []; for (let i = 0; i < 256; i++) p.push(i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
    for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const g = (ix, iy, dx, dy) => { const h = P[P[ix] + iy]; return GX[h] * dx + GY[h] * dy; };
      const a = g(X, Y, xf, yf), b = g(X + 1, Y, xf - 1, yf), c = g(X, Y + 1, xf, yf - 1), d = g(X + 1, Y + 1, xf - 1, yf - 1);
      const u = f(xf), v = f(yf);
      return 1.4 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
    };
  }
  const lisse = (t) => t * t * (3 - 2 * t);
  const oct = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

  /* ═══════════════════ le monde : champ, grains, filet ═══════════════════ */
  function Monde(scene, graine) {
    const cfg = SCENES[scene] || SCENES.dunes;
    const rnd = hasard(graine || 1);
    const bed = new Float32Array(N), sand = new Float32Array(N), h = new Float32Array(N);
    const pal = new Float32Array(N), ride = new Float32Array(N), frais = new Float32Array(N), eau = new Float32Array(N);
    const coule = new Float32Array(N), tanS = new Float32Array(N), eveil = new Uint8Array(N), falaise = new Uint8Array(N);
    const abri = new Uint8Array(N), bouge = new Float32Array(N);
    const avList = new Int32Array(8192); let avN = 0;
    const ex = new Float32Array(8);
    let sens = 0, passe = 0, temps = 0, decal = 0, volCache = 0, volCible = 0, maxH = 1;
    const stats = { aval: 0, declenche: 0, declencheBas: 0, vent: 0, perdu: 0, apport: 0, impacts: 0 };
    const breches = [];
    const M = {
      scene, cfg, bed, sand, h, pal, ride, frais, eau, coule, abri, stats,
      vent: cfg.vent, palIn: 0.2, avalFrame: 0, volBas: 0, rafale: 0, secheK: 1,
    };

    /* ── le socle et le sable de départ ── */
    const n1 = bruit2(rnd), n2 = bruit2(rnd), n3 = bruit2(rnd);
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const i = z * NX + x, wx = (x + 0.5) * DX - WX / 2, wz = (z + 0.5) * DX - WZ / 2;
      tanS[i] = TAN_START + 0.05 * n2(wx * 0.9 + 40, wz * 0.9) + 0.03 * n3(wx * 3.1, wz * 3.1 - 20) + 0.025 * n1(wx * 8.3 - 13, wz * 8.3);
      if (scene === 'archipel') {
        // des colonnes de roche qui montent de la brume : sommet presque plat, falaise litée jusqu'au fond
        let b = FOND_ABIME + 0.35 * n1(wx * 0.3, wz * 0.3), p = 0.5, s = 0;
        const qx = wx + 0.45 * n2(wx * 0.5, wz * 0.5 + 3) + 0.14 * n1(wx * 1.7, wz * 1.7), qz = wz + 0.45 * n3(wx * 0.5 - 7, wz * 0.5) + 0.14 * n2(wx * 1.7 + 5, wz * 1.7);
        const colonne = (cx, cz, rx, rz, haut, t, pw) => {
          const dx = Math.abs(qx - cx) / rx, dz = Math.abs(qz - cz) / rz, d = Math.pow(dx, pw) + Math.pow(dz, pw);
          if (d > 1.4) return -1e9;
          if (d < 0.62) return haut + 0.03 * n1(wx * 2.2, wz * 2.2) - 0.05 * (1 - d / 0.62);
          const u = Math.min(1, (d - 0.62) / 0.75), v = Math.pow(u, 0.7), e = v * v * (3 - 2 * v);   // rebord arrondi, paroi raide, pied évasé
          return haut + (FOND_ABIME - haut) * e + 0.2 * Math.sin(u * 17 + t * 1.7) * u * (1 - u) * 4;   // corniches de la falaise
        };
        for (let t = 0; t < TERRASSES.length; t++) {
          const T = TERRASSES[t];
          // la colonne et son épaulement, plus bas, d'un côté : il recueille ce qui tombe du sommet
          const a = t * 2.4 + 0.6, ox = Math.cos(a) * T.rx * 0.75, oz = Math.sin(a) * T.rz * 0.75;
          const c1 = colonne(T.x, T.z, T.rx, T.rz, T.h, t, 2.2);
          const c2 = colonne(T.x + ox, T.z + oz, T.rx * 0.55, T.rz * 0.55, T.h - 1.1 - 0.3 * (t % 3), t + 5, 2.2);
          const c = Math.max(c1, c2);
          if (c > b) { b = c; p = c1 >= c2 ? T.pal : T.pal + 0.15; }
          const dx = Math.abs(qx - T.x) / T.rx, dz = Math.abs(qz - T.z) / T.rz, d = Math.pow(dx, 2.2) + Math.pow(dz, 2.2);
          if (d < 0.5) {
            s += 0.015 + 0.02 * (0.5 + 0.5 * n2(wx * 1.7 + t * 9, wz * 1.7));
            if (t === 0) s += Math.max(0, 0.9 - 0.55 * Math.hypot(wx - T.x, wz - T.z));        // cône presque critique : le premier débordement vient vite
            if (t === 1) s += Math.max(0, 0.3 - 0.6 * Math.hypot(wx - ECHANCRURE.ax, wz - ECHANCRURE.az));
          }
        }
        const ndx = wx - ECHANCRURE.x, ndz = wz - ECHANCRURE.z; b -= 0.45 * Math.exp(-(ndx * ndx + ndz * ndz) / 0.03);
        const ldx = wx - ECHANCRURE.ax, ldz = wz - ECHANCRURE.az; b -= 0.35 * Math.exp(-(ldx * ldx + ldz * ldz) / 0.08) * (b > 0 ? 1 : 0);
        const bordA = Math.min(x, NX - 1 - x, z, NZ - 1 - z) * DX;      // près des bords, tout redescend dans l'abîme
        if (bordA < 1.2) b = FOND_ABIME + (b - FOND_ABIME) * lisse(Math.max(0, (bordA - 0.15) / 1.05));
        bed[i] = b; sand[i] = b > 0 ? s : 0; h[i] = b + sand[i];
        pal[i] = p + 0.12 * n3(wx * 0.8 + 5, wz * 0.8);
        ride[i] = 0.4 + 0.4 * rnd();
      } else {
        const ex_ = Math.min(x, NX - 1 - x) / 14, ez = Math.min(z, NZ - 1 - z) / 14;
        const bord = lisse(Math.min(1, Math.min(ex_, ez)));
        bed[i] = Math.max(0, (0.12 + 0.1 * n1(wx * 0.18, wz * 0.22) + 0.05 * n2(wx * 0.5, wz * 0.4)) * bord);
        const gauchi = 0.9 * n3(wx * 0.15, wz * 0.25);
        const crete = 1 - Math.abs(n1(wx * 0.32 + gauchi, wz * 0.12 + 7.3));
        const tache = 0.5 + 0.5 * n2(wx * 0.12 + 3.1, wz * 0.2 - 1.7);
        const s = (0.08 + Math.pow(crete, 3) * 0.55 * tache) * bord;
        sand[i] = s; h[i] = bed[i] + s;
        pal[i] = 0.55 + 0.35 * n3(wx * 0.1 + 11, wz * 0.1);
        ride[i] = 0.75 + 0.25 * rnd();
      }
    }
    for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
      const i = z * NX + x;
      if (Math.hypot(bed[i + 1] - bed[i - 1], bed[i + NX] - bed[i - NX]) / (2 * DX) > 1.5) falaise[i] = 1;
    }
    eveil.fill(1);

    function totalSable() { let t = 0; for (let i = 0; i < N; i++) t += sand[i]; return t * DX * DX; }
    function reveil(i) {
      eveil[i] = 1; eveil[i + 1] = 1; eveil[i - 1] = 1; eveil[i + NX] = 1; eveil[i - NX] = 1;
      eveil[i + NX + 1] = 1; eveil[i + NX - 1] = 1; eveil[i - NX + 1] = 1; eveil[i - NX - 1] = 1;
    }
    function ajoute(i, dm, pSrc, fr) {
      const s = sand[i], couche = s < PEAU ? s : PEAU, ce = s < PEAU_EAU ? s : PEAU_EAU;
      pal[i] = (pal[i] * couche + pSrc * dm) / (couche + dm);
      eau[i] = (eau[i] * ce) / (ce + dm);
      sand[i] = s + dm; h[i] += dm;
      if (fr > frais[i]) frais[i] = fr;
      reveil(i);
    }
    const cellX = (wx) => Math.round((wx + WX / 2) / DX - 0.5);
    const cellZ = (wz) => Math.round((wz + WZ / 2) / DX - 0.5);

    /* dépôt d'un volume (unités du monde³) sur un noyau 3 × 3 */
    function depose(wx, wz, vol, pSrc, fr) {
      const x0 = cellX(wx), z0 = cellZ(wz);
      if (x0 < 2 || z0 < 2 || x0 > NX - 3 || z0 > NZ - 3) return;
      const hpc = vol / (DX * DX);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const i = (z0 + dz) * NX + x0 + dx, w = (dx === 0 ? 2 : 1) * (dz === 0 ? 2 : 1);
        ajoute(i, (hpc * w) / 16, pSrc, fr === undefined ? 1 : fr);
        ride[i] *= 0.92;
      }
    }

    /* ── les gestes sur le sable ── */
    function dansChamp(cx, cz, r) { return cx >= r + 1 && cz >= r + 1 && cx < NX - r - 1 && cz < NZ - r - 1; }

    // sillon : le doigt lent creuse, le sable retiré monte en deux digues latérales (masse conservée)
    function sillon(wx, wz, dirX, dirZ, intens, rayon) {
      const L = Math.hypot(dirX, dirZ), nx = L > 1e-4 ? -dirZ / L : 1, nz = L > 1e-4 ? dirX / L : 0;
      const rc = Math.ceil(rayon / DX), cx0 = cellX(wx), cz0 = cellZ(wz);
      if (!dansChamp(cx0, cz0, rc)) return 0;
      let pris = 0, eauPrise = 0, somme = 0; const berges = [];
      for (let dz = -rc; dz <= rc; dz++) {
        const cz = cz0 + dz, pz = (cz + 0.5) * DX - WZ / 2;
        for (let dx = -rc; dx <= rc; dx++) {
          const cx = cx0 + dx, px = (cx + 0.5) * DX - WX / 2, d = Math.hypot(px - wx, pz - wz);
          if (d >= rayon) continue;
          const dn = Math.abs((px - wx) * nx + (pz - wz) * nz), i = cz * NX + cx;
          if (dn < rayon * 0.45) {
            const k = (1 - Math.pow(dn / (rayon * 0.45), 2)) * (1 - Math.pow(d / rayon, 2));
            const cible = k * intens * 0.055, s = sand[i], t = s < cible ? s : cible;
            if (t > 0) { sand[i] -= t; h[i] -= t; pris += t; eauPrise += t * eau[i]; frais[i] = 1; ride[i] *= 0.15; reveil(i); }
          } else {
            const w = Math.sin((Math.PI * (dn - rayon * 0.45)) / (rayon * 0.55)) * (1 - Math.pow(d / rayon, 2));
            if (w > 0.01) { berges.push(i, w); somme += w; }
          }
        }
      }
      if (pris > 0 && somme > 1e-5) {
        const we = eauPrise / pris;
        for (let k = 0; k < berges.length; k += 2) {
          const i = berges[k], a = (pris * berges[k + 1]) / somme;
          eau[i] = (eau[i] * sand[i] + we * a) / Math.max(1e-6, sand[i] + a);
          sand[i] += a; h[i] += a; frais[i] = 1; ride[i] *= 0.35; reveil(i);
        }
      }
      return pris;
    }
    // digue : un bourrelet compact qui retient le sable d'amont jusqu'à ce que sa pente lâche
    function digue(wx, wz, intens, rayon) {
      const rc = Math.ceil(rayon / DX), cx0 = cellX(wx), cz0 = cellZ(wz);
      if (!dansChamp(cx0, cz0, rc)) return;
      for (let dz = -rc; dz <= rc; dz++) {
        const cz = cz0 + dz, pz = (cz + 0.5) * DX - WZ / 2;
        for (let dx = -rc; dx <= rc; dx++) {
          const cx = cx0 + dx, px = (cx + 0.5) * DX - WX / 2, d = Math.hypot(px - wx, pz - wz);
          if (d >= rayon) continue;
          const i = cz * NX + cx, k = Math.pow(Math.cos((d / rayon) * Math.PI * 0.5), 2);
          ajoute(i, k * intens * 0.042, pal[i], 1); ride[i] *= 0.25;
        }
      }
    }
    // balayage : un geste vif rase la surface, la projette vers l'aval, lance une gerbe et une coulée
    function balaye(wx, wz, vx, vz, rayon) {
      const v = Math.hypot(vx, vz); if (v < 0.2) return;
      const dX = vx / v, dZ = vz / v, rc = Math.ceil(rayon / DX), cx0 = cellX(wx), cz0 = cellZ(wz);
      if (!dansChamp(cx0, cz0, rc)) return;
      const y = hauteur(wx, wz), p = palette(wx, wz);
      gerbe(wx, wz, y, dX * Math.min(v, 3.2), dZ * Math.min(v, 3.2), Math.min(40, Math.max(12, Math.floor(v * 14))), p);
      bouffee(wx, wz, y, dX * 0.5, dZ * 0.5, 5, 0.25, p);
      const pousse = Math.min(0.24, 0.08 + v * 0.06);
      for (let dz = -rc; dz <= rc; dz++) {
        const cz = cz0 + dz, pz = (cz + 0.5) * DX - WZ / 2;
        for (let dx = -rc; dx <= rc; dx++) {
          const cx = cx0 + dx, px = (cx + 0.5) * DX - WX / 2, d = Math.hypot(px - wx, pz - wz);
          if (d >= rayon) continue;
          const i = cz * NX + cx, k = (1 - Math.pow(d / rayon, 2)) * Math.min(1, v / 1.6) * (1 - 0.8 * eau[i]);
          const s = sand[i], t = Math.min(s * 0.45, 0.032 * k);
          if (t > 0) { sand[i] -= t; h[i] -= t; depose(px + dX * pousse, pz + dZ * pousse, t * DX * DX, pal[i], 1); }
          coule[i] = 1; frais[i] = 1; ride[i] *= 0.1; reveil(i);
        }
      }
    }
    // mouiller : l'eau lie les grains (ponts capillaires) ; le sable sombre tient debout, puis sèche et cède
    function mouille(wx, wz, rayon, force) {
      const rc = Math.ceil(rayon / DX), cx0 = cellX(wx), cz0 = cellZ(wz);
      if (!dansChamp(cx0, cz0, rc)) return;
      for (let dz = -rc; dz <= rc; dz++) for (let dx = -rc; dx <= rc; dx++) {
        const d = Math.hypot(dx, dz) * DX; if (d >= rayon) continue;
        const i = (cz0 + dz) * NX + cx0 + dx, k = lisse(1 - d / rayon) * force;
        if (sand[i] > 0.002) { eau[i] = Math.min(1, eau[i] + k); ride[i] *= 1 - 0.5 * k; reveil(i); }
      }
    }
    // souffler : un coup de vent local soulève la surface sèche et la redépose plus loin, en nuage
    function souffle(wx, wz, dX, dZ, force) {
      const L = Math.hypot(dX, dZ) || 1; dX /= L; dZ /= L;
      const rayon = 0.55, rc = Math.ceil(rayon / DX), cx0 = cellX(wx), cz0 = cellZ(wz);
      if (!dansChamp(cx0, cz0, rc)) return;
      let pris = 0;
      for (let k = 0; k < 70 * force; k++) {
        const ax = (rnd() - 0.5) * 2 * rc, az = (rnd() - 0.5) * 2 * rc;
        if (ax * ax + az * az > rc * rc) continue;
        const cx = Math.round(cx0 + ax), cz = Math.round(cz0 + az), i = cz * NX + cx;
        if (sand[i] < 0.004 || eau[i] > 0.3) continue;
        const q = Math.min(sand[i] * 0.3, 0.006 * force);
        sand[i] -= q; h[i] -= q; reveil(i); pris += q;
        ride[i] = Math.min(1, ride[i] + 0.04);
        const saut = (0.35 + rnd() * 0.9) * force, px = (cx + 0.5) * DX - WX / 2 + dX * saut + (rnd() - 0.5) * 0.12, pz = (cz + 0.5) * DX - WZ / 2 + dZ * saut + (rnd() - 0.5) * 0.12;
        depose(px, pz, q * DX * DX, pal[i], 0.4);
        if (rnd() < 0.5) grains.saute((cx + 0.5) * DX - WX / 2, h[i] + 0.006, (cz + 0.5) * DX - WZ / 2, dX * (1.2 + rnd() * 1.4), 0.4 + rnd() * 0.7, dZ * (1.2 + rnd() * 1.4), pal[i]);
      }
      if (pris > 0) bouffee(wx, wz, hauteur(wx, wz), dX * 0.9, dZ * 0.9, 2 + Math.floor(3 * force), 0.18, palette(wx, wz));
    }
    // brèche (Archipel) : entaille la corniche d'une terrasse, rideau dans le vide, impacts en chaîne plus bas
    function breche(wx, wz, rayon) {
      let tb = 0, dmin = 1e9;
      for (let t = 0; t < TERRASSES.length; t++) { const d = Math.hypot(wx - TERRASSES[t].x, wz - TERRASSES[t].z); if (d < dmin) { dmin = d; tb = t; } }
      const T = TERRASSES[tb], ox = scene === 'archipel' && dmin < 2.5 ? T.x : wx, oz = scene === 'archipel' && dmin < 2.5 ? T.z : wz;
      const pS = palette(ox, oz), rc = Math.ceil(rayon / DX), cx0 = cellX(ox), cz0 = cellZ(oz);
      let lache = 0;
      for (let dz = -rc; dz <= rc; dz++) {
        const cz = cz0 + dz; if (cz < 2 || cz >= NZ - 2) continue;
        for (let dx = -rc; dx <= rc; dx++) {
          const cx = cx0 + dx; if (cx < 2 || cx >= NX - 2) continue;
          if (dx * dx + dz * dz > rc * rc) continue;
          const i = cz * NX + cx, s = sand[i]; if (s <= 0.001) continue;
          const t = Math.min(s * 0.65, 0.06) * (1 - 0.7 * eau[i]);
          sand[i] -= t; h[i] -= t; lache += t; coule[i] = 1; frais[i] = 1; ride[i] *= 0.05; reveil(i);
        }
      }
      const y = hauteur(ox, oz);
      rideau(ox, oz, y, Math.min(130, Math.max(50, Math.floor(lache * 300))), pS, 0.7, 0.35);
      bouffee(ox, oz, y, 0.4, 0.2, 10, 0.35, pS);
      M.evts.push('breche');
      if (scene === 'archipel') chaine(tb, pS, 1);
      else for (let k = 0; k < 6; k++) depose(ox + 0.5 + rnd() * 0.4, oz + (rnd() - 0.5) * 0.5, lache * DX * DX / 6, pS, 1);
    }
    function chaine(depuis, pS, etape) {
      if (etape > 3) return;
      const C = TERRASSES[depuis]; let suiv = -1, best = 1e9;
      for (let t = 0; t < TERRASSES.length; t++) {
        if (t === depuis) continue;
        const c = TERRASSES[t]; if (c.h >= C.h - 0.1) continue;
        const d = Math.hypot(c.x - C.x, c.z - C.z); if (d < 0.6 || d > 4.5) continue;
        const avant = (c.x - C.x) * 0.6 + (c.z - C.z) * 0.4; if (avant < -0.2) continue;
        const sc = d - avant * 0.5 + (C.h - c.h) * 0.2;
        if (sc < best) { best = sc; suiv = t; }
      }
      if (suiv < 0) return;
      const T = TERRASSES[suiv], dh = Math.max(0.3, C.h - T.h);
      breches.push({ x: T.x, z: T.z, t: Math.sqrt((2 * dh) / 7) + 0.12, r: 0.65, k: Math.max(0.4, 1 - etape * 0.2), pal: pS, etape, de: depuis });
    }
    function impact(b) {
      depose(b.x, b.z, 0.055 * b.k, b.pal, 1);
      const rc = Math.ceil(b.r / DX), cx0 = cellX(b.x), cz0 = cellZ(b.z);
      for (let dz = -rc; dz <= rc; dz++) for (let dx = -rc; dx <= rc; dx++) {
        const cz = cz0 + dz, cx = cx0 + dx; if (cz < 2 || cz >= NZ - 2 || cx < 2 || cx >= NX - 2) continue;
        const i = cz * NX + cx; coule[i] = 1; frais[i] = 1; ride[i] *= 0.1; reveil(i);
      }
      const y = hauteur(b.x, b.z);
      // le rideau qui tombe de la terrasse d'au-dessus, puis la gerbe à l'arrivée
      const D = TERRASSES[b.de];
      rideau(b.x + (D.x - b.x) * 0.25, b.z + (D.z - b.z) * 0.25, y + 0.25, Math.floor(30 * b.k), b.pal, 0, 0);
      gerbe(b.x, b.z, y, (rnd() - 0.3) * 1.5, (rnd() - 0.3) * 1.5, Math.floor(25 * b.k), b.pal);
      bouffee(b.x, b.z, y, 0.3, 0.1, 8, 0.4, b.pal);
      M.evts.push('impact');
      let cur = 0, dm = 1e9;
      for (let t = 0; t < TERRASSES.length; t++) { const d = Math.hypot(b.x - TERRASSES[t].x, b.z - TERRASSES[t].z); if (d < dm) { dm = d; cur = t; } }
      if (b.etape < 3) chaine(cur, b.pal, b.etape + 1);
    }

    /* ── une passe d'avalanche (Gauss-Seidel, sens alterné) ── */
    function avalanche(init) {
      sens = (sens + 1) & 3; passe++;
      const revX = (sens & 1) === 1, revZ = (sens & 2) === 2;
      let masse = 0;
      for (let zz = 1; zz < NZ - 1; zz++) {
        const z = revZ ? NZ - 1 - zz : zz, row = z * NX;
        for (let xx = 1; xx < NX - 1; xx++) {
          const x = revX ? NX - 1 - xx : xx, i = row + x;
          if (eveil[i] === 0) continue;
          if (!init && falaise[i] === 1 && ((x + z + passe) & 1) === 1) continue; // falaises : une passe sur deux
          const s = sand[i], hi = h[i];
          let mx = 0;
          for (let k = 0; k < 8; k++) { const sl = (hi - h[i + OFF[k]]) / (DIST[k] * DX); if (sl > mx) mx = sl; }
          const cgx = h[i + 1] - h[i - 1], cgz = h[i + NX] - h[i - NX];
          const G = Math.sqrt(cgx * cgx + cgz * cgz) / (2 * DX);
          const pente = G > 0.9 * mx ? G : 0.9 * mx;            // pente isotrope : pas de tas octogonaux
          const fl = coule[i], actif = fl > 0.15, coh = eau[i] * COHESION;
          const seuil = (init || actif ? TAN_DYN : tanS[i] + decal) + coh;
          if ((pente - seuil) * DX <= 1.2e-4 || s <= 1e-6) {
            const nf = fl * 0.88; coule[i] = nf < 0.02 ? 0 : nf;
            if (nf < 0.02 && eau[i] < 0.02) eveil[i] = 0;
            continue;
          }
          if (!actif && !init) { stats.declenche++; if (bed[i] < 1) stats.declencheBas++; }
          let somme = 0;
          for (let k = 0; k < 8; k++) { const d = hi - h[i + OFF[k]]; if (d > 0) { const e = (d * d) / DIST[k]; ex[k] = e; somme += e; } else ex[k] = 0; }
          if (somme <= 0) continue;
          const exces = (pente - TAN_DYN - coh) * DX;
          if (exces <= 0) continue;
          let q = (init ? 0.45 : 0.32 + 0.24 * rnd()) * exces;
          if (q > s) q = s;
          const pi = pal[i], ei = eau[i];
          for (let k = 0; k < 8; k++) {
            const n = i + OFF[k];
            if (ex[k] > 0) {
              const dm = (q * ex[k]) / somme, sn = sand[n], c = sn < PEAU ? sn : PEAU, ce = sn < PEAU_EAU ? sn : PEAU_EAU;
              pal[n] = (pal[n] * c + pi * dm) / (c + dm);
              eau[n] = (eau[n] * ce + ei * dm * 0.7) / (ce + dm);
              sand[n] = sn + dm; h[n] += dm;
              if (coule[n] < 0.9) coule[n] = 0.9;
              if (!init) { frais[n] = 1; ride[n] *= 0.7; }
            } else if (!init && rnd() < 0.45) {
              if (coule[n] < 0.5) coule[n] = 0.5;                  // l'escarpement remonte dans la zone bistable
            }
            eveil[n] = 1; eveil[n + 1] = 1; eveil[n - 1] = 1; eveil[n + NX] = 1; eveil[n - NX] = 1;
          }
          sand[i] = s - q; h[i] = hi - q; coule[i] = 1;
          if (!init) {
            frais[i] = 1; ride[i] *= 0.7;
            if (bouge[i] === 0 && avN < avList.length) avList[avN++] = i;
            bouge[i] += q;
          }
          masse += q;
        }
      }
      // le sable sort par les bords
      let perdu = 0;
      for (let x = 0; x < NX; x++) { const a = x, b = (NZ - 1) * NX + x; perdu += sand[a] + sand[b]; sand[a] = 0; h[a] = bed[a]; sand[b] = 0; h[b] = bed[b]; }
      for (let z = 0; z < NZ; z++) { const a = z * NX, b = z * NX + NX - 1; perdu += sand[a] + sand[b]; sand[a] = 0; h[a] = bed[a]; sand[b] = 0; h[b] = bed[b]; }
      stats.perdu += perdu * DX * DX;
      stats.aval += masse * DX * DX;
      M.avalFrame += masse * DX * DX;
    }

    /* ── le vent : paquets de Werner, vent dans le sens +x ── */
    function ombres() {
      const chute = TAN_OMBRE * DX;
      for (let z = 0; z < NZ; z++) {
        const row = z * NX; let ligne = -1e9;
        for (let x = 0; x < NX; x++) { const i = row + x; ligne -= chute; const hi = h[i]; abri[i] = hi < ligne - 0.003 ? 1 : 0; if (hi > ligne) ligne = hi; }
      }
    }
    function preleve(i, q) {
      let pris = 0;
      const t = (j, a) => { const v = sand[j] < a ? sand[j] : a; sand[j] -= v; h[j] -= v; pris += v; };
      t(i, q * 0.4); t(i + 1, q * 0.15); t(i - 1, q * 0.15); t(i + NX, q * 0.15); t(i - NX, q * 0.15);
      reveil(i); ride[i] = Math.min(1, ride[i] + 0.002);
      return pris;
    }
    function pose(i, q, pS) {
      const m = (j, a) => { const c = sand[j] < PEAU ? sand[j] : PEAU; pal[j] = (pal[j] * c + pS * a) / (c + a); sand[j] += a; h[j] += a; };
      m(i, q * 0.4); m(i + 1, q * 0.15); m(i - 1, q * 0.15); m(i + NX, q * 0.15); m(i - NX, q * 0.15);
      reveil(i);
    }
    function saut(x, z, q, pS, L) {
      for (let k = 0; k < 40; k++) {
        x += L; const r = rnd(); if (r < 0.15) z += 1; else if (r < 0.3) z -= 1;
        if (x >= NX - 2 || z < 2 || z >= NZ - 2) { stats.perdu += q * DX * DX; return; }
        const j = z * NX + x;
        if (abri[j] === 1 || eau[j] > 0.4) { pose(j, q, pS); return; }
        if (rnd() < (sand[j] > 0.004 ? 0.6 : 0.4)) { pose(j, q, pS); return; }
      }
    }
    function vent(dt) {
      const v = M.vent * (1 + 2.5 * M.rafale);
      if (v <= 0.001) return;
      ombres();
      const picks = Math.round(v * (scene === 'dunes' ? 210 : 150) * dt * 60), q = 0.0016;
      for (let p = 0; p < picks; p++) {
        const x = 2 + Math.floor(rnd() * (NX - 4)), z = 2 + Math.floor(rnd() * (NZ - 4)), i = z * NX + x;
        if (sand[i] < q || abri[i] === 1 || coule[i] > 0.3 || eau[i] > 0.15) continue;
        const pS = pal[i], got = preleve(i, q);
        if (got <= 0) continue;
        stats.vent++; saut(x, z, got, pS, 4);
      }
      // apport d'amont, gouverné par le volume total : une rivière de sable qui vient au vent
      const bas = volCible * 0.85;
      if (scene === 'dunes' && volCache < bas) {
        const inj = Math.round(picks * 0.35 * Math.min(1, (bas - volCache) / (0.2 * bas)));
        for (let p = 0; p < inj; p++) { stats.apport += q * DX * DX; saut(1, 3 + Math.floor(rnd() * (NZ - 6)), q, 0.85, 4); }
      }
    }

    /* ── requêtes ── */
    function hauteur(wx, wz) {
      let gx = (wx + WX / 2) / DX - 0.5, gz = (wz + WZ / 2) / DX - 0.5;
      if (gx < 0 || gz < 0 || gx > NX - 1.001 || gz > NZ - 1.001) return scene === 'archipel' ? FOND_ABIME : 0;
      const x0 = gx | 0, z0 = gz | 0; gx -= x0; gz -= z0;
      const i = z0 * NX + x0, a = h[i] + (h[i + 1] - h[i]) * gx, b = h[i + NX] + (h[i + NX + 1] - h[i + NX]) * gx;
      return a + (b - a) * gz;
    }
    function pente(wx, wz, out) {
      out[0] = (hauteur(wx + DX, wz) - hauteur(wx - DX, wz)) / (2 * DX);
      out[1] = (hauteur(wx, wz + DX) - hauteur(wx, wz - DX)) / (2 * DX);
    }
    function palette(wx, wz) {
      const x = Math.max(0, Math.min(NX - 1, cellX(wx))), z = Math.max(0, Math.min(NZ - 1, cellZ(wz)));
      return pal[z * NX + x];
    }

    /* ═════ les grains ═════ */
    const MAXG = 16000, LIBRE = 0, AIR = 1, GLISSE = 2, FOND = 3, FLOTTE = 4, NUAGE = 5;
    const gp = new Float32Array(MAXG * 3), gv = new Float32Array(MAXG * 3), gs = new Uint8Array(MAXG), gb = new Uint8Array(MAXG), gmb = new Uint8Array(MAXG);
    const gage = new Float32Array(MAXG), grep = new Float32Array(MAXG), gm = new Float32Array(MAXG), gmu = new Float32Array(MAXG);
    const gtaille = new Float32Array(MAXG), gt = new Float32Array(MAXG), ga = new Float32Array(MAXG), gg = new Float32Array(MAXG), gfil = new Uint8Array(MAXG), gvie = new Float32Array(MAXG);
    const libres = new Int32Array(MAXG); let nLibres = 0, vivants = 0, nNuages = 0;
    for (let i = MAXG - 1; i >= 0; i--) libres[nLibres++] = i;
    const gr = new Float32Array(2);
    let acc = 0, tFilet = 0, accPoussiere = 0, accNuage = 0;
    function nait(x, y, z, vx, vy, vz, st, taille, teinte, masse, maxB, mu, fil) {
      if (nLibres === 0) return -1;
      if (st === NUAGE && nNuages > 700) return -1;
      const i = libres[--nLibres]; vivants++; if (st === NUAGE) nNuages++;
      const p = i * 3;
      gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
      gs[i] = st; gb[i] = 0; gmb[i] = maxB; gage[i] = 0; grep[i] = 0; gm[i] = masse; gmu[i] = mu;
      gtaille[i] = taille; gt[i] = teinte; ga[i] = 1; gg[i] = rnd(); gfil[i] = fil ? 1 : 0; gvie[i] = 9;
      return i;
    }
    function meurt(i) { if (gs[i] === NUAGE) nNuages--; gs[i] = LIBRE; libres[nLibres++] = i; vivants--; }
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.414;
    function gerbe(wx, wz, y, vx, vz, n, p) {
      const v = Math.hypot(vx, vz);
      for (let k = 0; k < n; k++) {
        nait(wx + (rnd() - 0.5) * 0.18, y + 0.02 + rnd() * 0.03, wz + (rnd() - 0.5) * 0.18,
          (vx + (rnd() - 0.5) * 0.4) * 0.9, 0.35 + rnd() * 0.75 + v * 0.2, (vz + (rnd() - 0.5) * 0.4) * 0.9,
          AIR, 0.007 + rnd() * 0.005, p + (rnd() - 0.5) * 0.07, 0, 2 + ((rnd() * 2) | 0), 0.55, 0);
      }
    }
    function rideau(wx, wz, y, n, p, dX, dZ) {
      for (let k = 0; k < n; k++) {
        const a = rnd() * Math.PI * 2, r = rnd() * 0.35, v = 0.3 + rnd() * 0.8;
        nait(wx + Math.cos(a) * r, y + rnd() * 0.1, wz + Math.sin(a) * r, dX * v + (rnd() - 0.5) * 0.25, 0.1 + rnd() * 0.3, dZ * v + (rnd() - 0.5) * 0.25,
          AIR, 0.008 + rnd() * 0.006, p + (rnd() - 0.5) * 0.08, 0, 1 + ((rnd() * 2) | 0), 0.58, 0);
      }
    }
    // poussière : des bouffées molles qui gonflent, dérivent avec le vent et s'éteignent
    function bouffee(wx, wz, y, vx, vz, n, taille, p) {
      for (let k = 0; k < n; k++) {
        const i = nait(wx + (rnd() - 0.5) * 0.2, y + 0.03 + rnd() * 0.08, wz + (rnd() - 0.5) * 0.2,
          vx * (0.5 + rnd()) + (rnd() - 0.5) * 0.2, 0.05 + rnd() * 0.15, vz * (0.5 + rnd()) + (rnd() - 0.5) * 0.2,
          NUAGE, taille * (0.6 + rnd() * 0.8), p, 0, 0, 0, 0);
        if (i >= 0) { gvie[i] = 2.5 + rnd() * 4; ga[i] = 0; }
      }
    }
    const grains = {
      saute(x, y, z, vx, vy, vz, p) { nait(x, y, z, vx, vy, vz, AIR, 0.007 + rnd() * 0.005, p, 0, 1 + ((rnd() * 3) | 0), 0.6, 0); },
    };
    function emetFilet(dt, sx, sz, top, debit, volS, p, rayon) {
      tFilet += dt; const t = tFilet;
      const grappe = 0.72 + 0.2 * Math.sin(t * 9 + 1.7 * Math.sin(t * 2.1)) + 0.1 * Math.sin(t * 27 + 0.7); // grappes (Royer et al. 2009)
      const r = debit * Math.max(0.15, grappe);
      acc += r * dt;
      const m = volS / debit;
      while (acc >= 1) {
        acc -= 1;
        const a = rnd() * Math.PI * 2, rr = gauss() * (rayon || 0.014), vy0 = -1.2 - rnd() * 1.4;
        nait(sx + Math.cos(a) * rr, top + vy0 * rnd() * dt * 1.5, sz + Math.sin(a) * rr, (rnd() - 0.5) * 0.035, vy0, (rnd() - 0.5) * 0.035,
          AIR, 0.008 + rnd() * 0.005, p + (rnd() - 0.5) * 0.08, m, 1 + ((rnd() * 3) | 0), 0.5 + rnd() * 0.2, 1);
      }
    }
    function grainsAvalanche(budget) {
      if (avN === 0) return;
      const n = Math.min(budget, Math.ceil(avN * 0.08));
      for (let k = 0; k < n; k++) {
        const i = avList[(rnd() * avN) | 0];
        if (bouge[i] < 0.0015 && rnd() > 0.3) continue;
        const x = (i % NX + 0.5) * DX - WX / 2 + (rnd() - 0.5) * DX, z = (((i / NX) | 0) + 0.5) * DX - WZ / 2 + (rnd() - 0.5) * DX;
        pente(x, z, gr);
        const gx = gr[0], gz = gr[1], gl = Math.hypot(gx, gz) + 1e-6, v = 0.25 + rnd() * 0.7, y = hauteur(x, z) + 0.008;
        if (gl > 1.1) nait(x, y, z, (-gx / gl) * (0.15 + rnd() * 0.3), -(0.4 + rnd() * 1.6), (-gz / gl) * (0.15 + rnd() * 0.3), AIR, 0.007 + rnd() * 0.005, pal[i] + (rnd() - 0.5) * 0.06, 0, 1, 0.6, 0);
        else {
          const hop = rnd() < 0.25;
          nait(x, y, z, (-gx / gl) * v, hop ? 0.2 + rnd() * 0.5 : -gl * v, (-gz / gl) * v, hop ? AIR : GLISSE, 0.008 + rnd() * 0.005, pal[i] + (rnd() - 0.5) * 0.06, 0, 2, 0.62 + rnd() * 0.2, 0);
        }
      }
      // la poussière fine des grandes coulées
      if (avN > 40 && rnd() < Math.min(0.9, avN / 600)) {
        const i = avList[(rnd() * avN) | 0], x = (i % NX + 0.5) * DX - WX / 2, z = (((i / NX) | 0) + 0.5) * DX - WZ / 2;
        pente(x, z, gr); const gl = Math.hypot(gr[0], gr[1]) + 1e-6;
        bouffee(x, z, hauteur(x, z), -gr[0] / gl * 0.25, -gr[1] / gl * 0.25, 1, 0.16, pal[i]);
      }
    }
    function saltation(dt) {
      const v = M.vent * (1 + 3 * M.rafale);
      if (v <= 0) return;
      let n = v * 20 * dt;
      while (n > 0) {
        if (n < 1 && rnd() > n) break; n -= 1;
        const x = (rnd() - 0.5) * (WX - 1.2), z = (rnd() - 0.5) * (WZ - 1.2);
        const i = Math.floor((z + WZ / 2) / DX) * NX + Math.floor((x + WX / 2) / DX);
        if (abri[i] === 1 || sand[i] < 0.01 || eau[i] > 0.2) continue;
        nait(x, hauteur(x, z) + 0.006, z, 0.9 + rnd() * 1.1 * v, 0.45 + rnd() * 0.6, (rnd() - 0.5) * 0.3, AIR, 0.007 + rnd() * 0.005, pal[i], 0, 1 + ((rnd() * 3) | 0), 0.6, 0);
      }
      // rafale : la surface fume
      if (M.rafale > 0.05) {
        accNuage += M.rafale * 6 * dt;
        while (accNuage >= 1) {
          accNuage -= 1;
          const x = (rnd() - 0.5) * (WX - 2), z = (rnd() - 0.5) * (WZ - 2);
          bouffee(x, z, hauteur(x, z), 0.8 + M.rafale, (rnd() - 0.5) * 0.2, 1, 0.22, palette(x, z));
        }
      }
    }
    // poussières en suspension, qui traversent la lumière devant l'objectif
    function poussiere(dt, k) {
      accPoussiere += 3.2 * k * dt;
      while (accPoussiere >= 1) {
        accPoussiere -= 1;
        const i = nait(-4 + rnd() * 8, (scene === 'archipel' ? -2.5 : 0.6) + rnd() * (scene === 'archipel' ? 5.5 : 3.2), -1 + rnd() * 7.5, (rnd() - 0.5) * 0.09 + 0.04 * M.vent, (rnd() - 0.5) * 0.04, -0.03 - rnd() * 0.05,
          FLOTTE, 0.004 + rnd() * 0.004, 0.5 + (rnd() - 0.5) * 0.3, 0, 0, 0.6, 0);
        if (i >= 0) { ga[i] = 0; gvie[i] = 9; }
      }
    }
    function majGrains(dt) {
      const g = 7, vx_ = M.vent * 0.9 * (1 + 2 * M.rafale);
      for (let i = 0; i < MAXG; i++) {
        const st = gs[i]; if (st === LIBRE) continue;
        const p = i * 3; gage[i] += dt;
        if (gage[i] > gvie[i]) { meurt(i); continue; }
        let x = gp[p], y = gp[p + 1], z = gp[p + 2], vx = gv[p], vy = gv[p + 1], vz = gv[p + 2];
        const r = gtaille[i] * 0.5;
        if (st === AIR) {
          vy -= g * dt;
          if (gfil[i] === 0 || gb[i] > 0) vx += vx_ * dt;      // vent : seulement dans la couche de saltation
          x += vx * dt; y += vy * dt; z += vz * dt;
          const gh = hauteur(x, z);
          if (y <= gh + r) {
            pente(x, z, gr);
            let nx = -gr[0], ny = 1, nz = -gr[1]; const nl = 1 / Math.sqrt(nx * nx + 1 + nz * nz); nx *= nl; ny *= nl; nz *= nl;
            const vn = vx * nx + vy * ny + vz * nz;
            if (vn < 0) {
              const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
              const mouille = eau[Math.max(0, Math.min(N - 1, cellZ(z) * NX + cellX(x)))] > 0.3;
              if (-vn > 0.45 && gb[i] < gmb[i] && !mouille) {
                const e = (gfil[i] ? 0.07 + rnd() * 0.18 : 0.12 + rnd() * 0.33), ft = 0.4 + rnd() * 0.35, sc = -vn * (gfil[i] ? 0.12 : 0.22), a = rnd() * Math.PI * 2;
                vx = tx * ft - vn * e * nx + Math.cos(a) * sc; vy = ty * ft - vn * e * ny; vz = tz * ft - vn * e * nz + Math.sin(a) * sc;
                if (gb[i] === 0 && gfil[i] === 1) {
                  stats.impacts++;
                  if (gm[i] > 0) { depose(x, z, gm[i] * 0.75, gt[i], 1); gm[i] *= 0.25; }
                  if (rnd() < 0.3) {   // éjecta lent, ~60° au-dessus de l'horizon
                    const sp = -vn * (0.05 + rnd() * 0.1), b = rnd() * Math.PI * 2;
                    nait(x, gh + 0.008, z, Math.cos(b) * sp * 0.5, sp * 0.87, Math.sin(b) * sp * 0.5, AIR, 0.008 + rnd() * 0.006, palette(x, z), 0, 1, 0.6, 0);
                  }
                }
                gb[i]++;
              } else {
                vx = tx; vy = ty; vz = tz; gs[i] = GLISSE;
                if (mouille) { vx *= 0.2; vy *= 0.2; vz *= 0.2; }
                if (gb[i] === 0 && gm[i] > 0 && gfil[i] === 1) { depose(x, z, gm[i] * 0.75, gt[i], 1); gm[i] *= 0.25; gb[i] = 1; stats.impacts++; }
              }
            }
            y = gh + r;
          }
        } else if (st === GLISSE) {
          pente(x, z, gr);
          let nx = -gr[0], ny = 1, nz = -gr[1]; const nl = 1 / Math.sqrt(nx * nx + 1 + nz * nz); nx *= nl; ny *= nl; nz *= nl;
          vx += g * ny * nx * dt; vy += (-g + g * ny * ny) * dt; vz += g * ny * nz * dt;
          const sp = Math.sqrt(vx * vx + vy * vy + vz * vz), fr = gmu[i] * g * ny * dt;
          if (sp <= fr) vx = vy = vz = 0; else { const k = 1 - fr / sp; vx *= k; vy *= k; vz *= k; }
          const ny2 = y + vy * dt; x += vx * dt; z += vz * dt;
          const gh = hauteur(x, z);
          if (ny2 > gh + r + 0.006 && sp > 0.4) { y = ny2; gs[i] = AIR; gb[i] = Math.max(gb[i], gmb[i] - 1); }
          else { y = gh + r; const vn = vx * nx + vy * ny + vz * nz; if (vn < 0) { vx -= vn * nx; vy -= vn * ny; vz -= vn * nz; } }
          if (sp < 0.05) {
            grep[i] += dt;
            if (grep[i] > 0.25) { gs[i] = FOND; grep[i] = 0; if (gm[i] > 0) { depose(x, z, gm[i], gt[i], 0.6); gm[i] = 0; } }
          } else grep[i] = 0;
        } else if (st === FLOTTE) {
          x += vx * dt; y += vy * dt; z += vz * dt;
          ga[i] = Math.sin(Math.min(gage[i] / gvie[i], 1) * Math.PI) * 0.75;
          if (y < hauteur(x, z) + 0.01) { meurt(i); continue; }
        } else if (st === NUAGE) {
          const k = gage[i] / gvie[i];
          vx += (vx_ * 0.35 - vx) * dt * 0.6; vz += (-vz) * dt * 0.6; vy += (0.04 - vy) * dt * 0.8;
          x += vx * dt; y += vy * dt; z += vz * dt;
          const gh = hauteur(x, z); if (y < gh + 0.02) { y = gh + 0.02; vy = Math.abs(vy); }
          ga[i] = Math.min(1, k * 8) * (1 - k) * (1 - k);
          gtaille[i] *= 1 + dt * 0.35;
        } else if (st === FOND) {
          grep[i] += dt;
          const k = 1 - grep[i] / 0.7;
          if (k <= 0) { meurt(i); continue; }
          ga[i] = k; y = hauteur(x, z) + r * k;
        }
        if (x < -WX / 2 - 0.5 || x > WX / 2 + 0.5 || z < -WZ / 2 - 0.5 || z > WZ / 2 + 0.5 || y < FOND_ABIME - 1) { meurt(i); continue; }
        gp[p] = x; gp[p + 1] = y; gp[p + 2] = z; gv[p] = vx; gv[p + 1] = vy; gv[p + 2] = vz;
      }
    }
    // les grains pour l'affichage : 12 nombres par grain (position, taille, vitesse, opacité, teinte, graine, sorte, rayon)
    function grainsPour(out) {
      let n = 0; const max = (out.length / 12) | 0;
      for (let i = 0; i < MAXG && n < max; i++) {
        const st = gs[i]; if (st === LIBRE) continue;
        const p = i * 3, o = n * 12;
        out[o] = gp[p]; out[o + 1] = gp[p + 1]; out[o + 2] = gp[p + 2]; out[o + 3] = st === FOND ? gtaille[i] * (0.5 + 0.5 * ga[i]) : gtaille[i];
        const mobile = st === AIR || st === NUAGE || st === FLOTTE;
        out[o + 4] = mobile || st === GLISSE ? gv[p] : 0; out[o + 5] = st === AIR ? gv[p + 1] : st === GLISSE || mobile ? gv[p + 1] : 0; out[o + 6] = mobile || st === GLISSE ? gv[p + 2] : 0;
        out[o + 7] = ga[i]; out[o + 8] = gt[i]; out[o + 9] = gg[i]; out[o + 10] = st; out[o + 11] = gfil[i] && gb[i] === 0 ? 1 : 0;
        n++;
      }
      return n;
    }

    /* ═════ le filet et le pilote automatique ═════ */
    const src = { x: cfg.source[0], z: cfg.source[1] }, cible = { x: src.x, z: src.z };
    let tire = false, derniereMain = -1e9, auto = true, mode = 'reste', jusqua = 45, glisse = 0.35, phase = rnd() * 10;
    let palT = 40, env = 1, envCible = 1, envT = 20;
    function borne(v) { v.x = Math.max(-WX / 2 + 1.2, Math.min(WX / 2 - 1.4, v.x)); v.z = Math.max(-WZ / 2 + 1.0, Math.min(WZ / 2 - 1.3, v.z)); }
    function choisit() {
      let best = null, bs = 1e9;
      for (let k = 0; k < 8; k++) {
        const c = cfg.spots ? cfg.spots[(rnd() * cfg.spots.length) | 0] : [-3.3 + rnd() * 5.8, -2.6 + rnd() * 3.2];
        const d = Math.hypot(c[0] - src.x, c[1] - src.z); if (d < 1.6 || d > 6.5) continue;
        const sc = hauteur(c[0], c[1]) * 2 + rnd() * 0.8;
        if (sc < bs) { bs = sc; best = c; }
      }
      if (best) { cible.x = best[0]; cible.z = best[1]; mode = 'glisse'; glisse = rnd() < 0.4 ? 0.12 : 0.32; } else jusqua = temps + 5;
    }
    function pilote(dt) {
      if (!tire && auto && temps - derniereMain > 40) {
        if (mode === 'reste') {
          phase += dt * 0.05;
          if (temps > jusqua || hauteur(src.x, src.z) > 1.3) choisit();
          else { cible.x += Math.cos(phase * 1.3) * 0.008 * dt; cible.z += Math.sin(phase) * 0.008 * dt; borne(cible); }
        } else if (Math.hypot(src.x - cible.x, src.z - cible.z) < 0.02) { mode = 'reste'; jusqua = temps + 22 + rnd() * 30; }
      }
      const v = tire ? 3 : mode === 'glisse' ? glisse : 1.2, d = Math.hypot(cible.x - src.x, cible.z - src.z);
      if (d > 1e-5) { const s = Math.min(1, (v * dt) / d); src.x += (cible.x - src.x) * s; src.z += (cible.z - src.z) * s; }
    }

    let debitMul = 1, ventMul = 1;
    function pas(dt) {
      temps += dt; palT += dt;
      decal = 0.022 * Math.sin((temps * 2 * Math.PI) / 97) + 0.012 * Math.sin((temps * 2 * Math.PI) / 23 + 1.3); // l'angle critique respire
      pilote(dt);
      envT -= dt;
      if (envT <= 0) { envCible = 0.25 + rnd() * 1.1; envT = 25 + rnd() * 55; }
      env += (envCible - env) * dt * 0.06;
      M.palIn = 0.08 + 0.8 * (0.5 - 0.5 * Math.cos((palT * 2 * Math.PI) / 420)); // la couleur du filet tourne en 7 min : des couches
      M.vent = cfg.vent * ventMul;
      M.rafale *= Math.exp(-dt * 0.8);
      const debit = cfg.debit * Math.sqrt(debitMul) * env;
      if (debitMul > 0) emetFilet(dt, src.x, src.z, HAUT_FILET, debit, cfg.volume * debitMul * env, M.palIn);
      if (cfg.filet2) emetFilet(dt, cfg.filet2.x, cfg.filet2.z, cfg.filet2.y, 200, 0.01, 0.3, 0.01);
      poussiere(dt, cfg.poussiere);
      majGrains(dt);
      // impacts différés des cascades
      for (let k = breches.length - 1; k >= 0; k--) { const b = breches[k]; b.t -= dt; if (b.t <= 0) { breches.splice(k, 1); impact(b); } }
      avalanche(false);
      vent(dt);
      if (cfg.sousPas > 1) avalanche(false);
      // la poussière soulevée par l'impact du filet
      if (debitMul > 0 && rnd() < dt * 5 * env * debitMul) bouffee(src.x, src.z, hauteur(src.x, src.z), 0.15 * M.vent, 0, 1, 0.12, M.palIn);
    }
    // après un ou deux pas : grains des coulées, saltation, évolution lente (rides, traces, séchage, déflation)
    function apres(n) {
      const dt = n * SIM_DT;
      grainsAvalanche(9); saltation(dt);
      const amort = Math.exp(-dt / 75), pousse = dt * 0.012 * (0.3 + M.vent), seche = dt / 85 * M.secheK;
      const ratio = volCache / Math.max(1e-6, volCible);
      // gouvernée par le volume : elle ne prend que le sable au-dessus de la nappe, donc elle doit mordre fort quand le volume dépasse la cible
      const defl = dt * 0.0026 * (0.35 + 0.65 * M.vent) * Math.min(8, Math.max(0, (ratio - 0.85) / 0.12));
      const gouffre = scene === 'archipel' ? Math.max(defl * 4, dt * 0.01) : 0;   // l'abîme avale ce qui y tombe
      const nappe = scene === 'dunes' ? 0.05 : 0.012;   // la déflation laisse une nappe : partout du sable sous le doigt
      let tot = 0, bas = 0, mh = -1e9;
      for (let z = 0; z < NZ; z++) {
        const zm = z > 0 ? z - 1 : 0, zp = z < NZ - 1 ? z + 1 : NZ - 1;
        for (let x = 0; x < NX; x++) {
          const i = z * NX + x;
          // déflation gouvernée : le vent emporte la fraction fine des surfaces exposées (le paysage ne se remplit pas)
          if (gouffre > 0 && bed[i] < -2.5) { const s0 = sand[i]; if (s0 > 0) { const a = s0 < gouffre ? s0 : gouffre; sand[i] = s0 - a; h[i] -= a; } }
          else if (defl > 0 && abri[i] === 0 && coule[i] === 0 && eau[i] < 0.1) { const s0 = sand[i] - nappe; if (s0 > 0) { const a = s0 < defl ? s0 : defl; sand[i] -= a; h[i] -= a; } }
          let f = frais[i] * amort; if (f < 0.003) f = 0; frais[i] = f;
          if (eau[i] > 0) { const e = eau[i] - seche; eau[i] = e > 0 ? e : 0; if (e < 0.5) eveil[i] = 1; }
          if (abri[i] === 0 && sand[i] > 0.003 && eau[i] < 0.2) {
            const xm = x > 0 ? x - 1 : 0, xp = x < NX - 1 ? x + 1 : NX - 1;
            const gx = (h[z * NX + xp] - h[z * NX + xm]) / (2 * DX), gz = (h[zp * NX + x] - h[zm * NX + x]) / (2 * DX);
            if (gx * gx + gz * gz < 0.2) { const r = ride[i] + pousse * (1 - f); ride[i] = r > 1 ? 1 : r; }
          }
          const s = sand[i]; tot += s; if (bed[i] < 1) bas += s;
          if (h[i] > mh) mh = h[i];
        }
      }
      maxH = mh; volCache = tot * DX * DX; M.volBas = bas * DX * DX;
      // reptation : les grains qui roulent sous la saltation lissent les pentes douces (diffusion conservative)
      // linéaire et faible : une bosse de 2 cases s'efface en quelques secondes, une dune de 60 cases tient une heure (pas de seuil : pas de gradins)
      const kd = 0.0035 * n, lim = DX * 0.6;
      for (let z = 1; z < NZ - 2; z++) {
        const row = z * NX;
        for (let x = 1; x < NX - 2; x++) {
          const i = row + x;
          for (let k = 0; k < 2; k++) {
            const j = k === 0 ? i + 1 : i + NX, d = h[i] - h[j];
            if (d === 0 || d > lim || d < -lim || eau[i] > 0.2 || eau[j] > 0.2) continue;
            let f = kd * d * 0.5;
            if (f > 0) { if (f > sand[i]) f = sand[i]; } else if (-f > sand[j]) f = -sand[j];
            sand[i] -= f; h[i] -= f; sand[j] += f; h[j] += f;
          }
        }
      }
    }
    function marques() { for (let k = 0; k < avN; k++) bouge[avList[k]] = 0; avN = 0; }

    // relaxation initiale : le sable de départ respecte l'angle de repos
    for (let k = 0; k < 120; k++) avalanche(true);
    volCible = totalSable() * 0.9; volCache = totalSable(); frais.fill(0);
    stats.aval = 0;
    if (scene === 'dunes') for (let k = 0; k < 260; k++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.25; depose(src.x + Math.cos(a) * r, src.z + Math.sin(a) * r, 0.004, 0.25, 0); }

    Object.defineProperties(M, Object.getOwnPropertyDescriptors({
      grainsPour, avalanche, hauteur, palette, totalSable, marques, apres, pas,
      sillon, digue, balaye, mouille, souffle, breche,
      get src() { return src; }, get cible() { return cible; }, get temps() { return temps; }, set temps(v) { temps = v; },
      get maxH() { return maxH; }, get vivants() { return vivants; }, get avN() { return avN; },
      get volCible() { return volCible; }, set volCible(v) { volCible = v; }, get volume() { return volCache; },
      get palT() { return palT; }, set palT(v) { palT = v; },
      get auto() { return auto; }, set auto(v) { auto = v; },
      get tire() { return tire; }, set tire(v) { tire = v; if (!v) { mode = 'reste'; jusqua = temps + 45 + rnd() * 25; } },
      main() { derniereMain = temps; },
      vise(x, z) { cible.x = x; cible.z = z; borne(cible); derniereMain = temps; },
      reglages(o) { if (o.debit !== undefined) debitMul = o.debit; if (o.vent !== undefined) ventMul = o.vent; if (o.auto !== undefined) auto = o.auto; },
      get debitMul() { return debitMul; }, get env() { return env; },
      evts: [],
      // pour l'état chaud
      _sable: sand, _eau: eau, _tanS: tanS, _eveil: eveil,
    }));
    return M;
  }

  /* ═══════════════════ l'état chaud : un paysage déjà formé ═══════════════════ */
  // sable (16 bits, pas de 5e-5), couleur, rides, traces, humidité (8 bits) ; le socle se refait depuis la graine
  function emballer(m) {
    const o = new Uint8Array(N * 6 + 64);
    const dv = new DataView(o.buffer);
    dv.setUint32(0, 0x53424c33); dv.setFloat32(4, m.temps); dv.setFloat32(8, m.palT); dv.setFloat32(12, m.src.x); dv.setFloat32(16, m.src.z); dv.setFloat32(20, m.volCible);
    // différences le long des lignes : le gzip y gagne beaucoup
    let ps = 0, pp = 0;
    const b = 64 + N * 2;
    for (let i = 0; i < N; i++) {
      const sq = Math.min(65535, Math.round(m.sand[i] / 1.5e-4)), dq = (sq - ps) & 65535; ps = sq;
      o[64 + i] = dq & 255; o[64 + N + i] = dq >> 8;
      const pq = oct(m.pal[i] * 255); o[b + i] = (pq - pp) & 255; pp = pq;
      o[b + N + i] = oct(Math.round(m.ride[i] * 15) * 17); o[b + 2 * N + i] = oct(Math.round(m.frais[i] * 15) * 17); o[b + 3 * N + i] = oct(Math.round(m.eau[i] * 15) * 17);
    }
    return o;
  }
  function deballer(m, o) {
    const dv = new DataView(o.buffer, o.byteOffset, o.byteLength);
    if (o.length !== N * 6 + 64 || dv.getUint32(0) !== 0x53424c33) return false;
    m.temps = dv.getFloat32(4); m.palT = dv.getFloat32(8); m.src.x = m.cible.x = dv.getFloat32(12); m.src.z = m.cible.z = dv.getFloat32(16); m.volCible = dv.getFloat32(20);
    const b = 64 + N * 2;
    let ps = 0, pp = 0;
    for (let i = 0; i < N; i++) {
      ps = (ps + (o[64 + i] | (o[64 + N + i] << 8))) & 65535; pp = (pp + o[b + i]) & 255;
      const s = ps * 1.5e-4;
      m.sand[i] = s; m.h[i] = m.bed[i] + s;
      m.pal[i] = pp / 255; m.ride[i] = o[b + N + i] / 255; m.frais[i] = o[b + 2 * N + i] / 255; m.eau[i] = o[b + 3 * N + i] / 255;
    }
    m._eveil.fill(1);
    m.apres(1);
    return true;
  }
  async function dezip(b64) {
    const bin = atob(b64), z = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
    const flux = new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(flux).arrayBuffer());
  }

  /* ═══════════════════ la boucle : un pas toutes les 1/60 s de temps réel, une image tous les deux pas ═══════════════════ */
  // envoyer(message, transferts) ; tranche : ms de calcul par appel quand on tourne dans la page (repli)
  function boucle(envoyer, tranche) {
    let m = null, gen = 0, pause = true, horloge = 0, accu = 0, minuteur = 0, vitesse = 1, enAttente = 0, calcul = 0, enVol = 0;
    const pool = {};
    const prendre = (k, C, n) => { const l = pool[k] || (pool[k] = []); while (l.length) { const x = l.pop(); if (x.length === n) return x; } return new C(n); };
    let geste = null, souffleMicro = 0, sonAval = 0, sonImp = 0;
    function demarrer(msg) {
      gen = msg.gen || gen + 1; enVol = 0;
      const graine = (msg.graine >>> 0) || ((Math.random() * 4294967296) >>> 0);
      // l'Archipel suspendu a son propre monde (sable-suspendu.js), lancé dans le même worker
      const SU = msg.scene === 'archipel' && typeof SABLE_SUSPENDU === 'function' ? SABLE_SUSPENDU() : null;
      m = SU ? SU.Monde(msg.chaud ? (msg.graineChaud || 11) : graine) : Monde(msg.scene, msg.chaud ? (msg.graineChaud || 7) : graine);
      if (msg.reglages) m.reglages(msg.reglages);
      const fin = () => { horloge = maintenant(); accu = 0; pause = !!msg.pause; poster(); planifier(); };
      if (msg.chaud && typeof DecompressionStream !== 'undefined') {
        const g = gen, mm = m;
        dezip(msg.chaud).then((o) => { if (g === gen && mm === m) { if (SU) SU.deballer(m, o); else deballer(m, o); fin(); } }, () => { if (g === gen) fin(); });
      } else fin();
    }
    const maintenant = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    function planifier() { clearTimeout(minuteur); if (!pause && m) minuteur = setTimeout(tic, tranche ? 0 : 4); }
    function tic() {
      if (!m || pause) return;
      const t = maintenant();
      accu += Math.min(0.25, (t - horloge) / 1000) * vitesse; horloge = t;
      let n = 0;
      const t0 = maintenant();
      while (accu >= SIM_DT && n < 3) {
        if (enAttente === 0) m.marques();
        if (geste) appliquer(geste, SIM_DT);
        m.rafale = Math.max(m.rafale, souffleMicro);
        m.pas(SIM_DT); accu -= SIM_DT; n++; enAttente++;
        if (tranche && maintenant() - t0 > tranche) break;
      }
      if (accu > SIM_DT * 4) accu = SIM_DT * 4;   // un appareil lent : le sable ralentit au lieu de sauter
      calcul += maintenant() - t0;
      // une image tous les deux pas (30 par seconde de sable) : l'affichage glisse de l'une à l'autre
      if (enAttente >= 2) { const t1 = maintenant(); m.apres(enAttente); calcul += maintenant() - t1; poster(calcul, enAttente); enAttente = 0; calcul = 0; }
      planifier();
    }
    function appliquer(g, dt) {
      // le doigt posé et immobile continue d'agir (mouiller, souffler) ; les traits sont appliqués à la réception
      if (m.continu) { m.continu(dt); return; }
      if (g.outil === 'mouiller') m.mouille(g.x, g.z, 0.36, dt * 2.2);
    }
    function poster(ms, n) {
      if (enVol >= 3) return;          // la page n'a pas encore rendu les images précédentes : on ne l'inonde pas
      enVol++;
      if (m.image) { const r = m.image(prendre, gen, ms, n); envoyer(r.msg, r.tr); return; }
      const N4 = N * 4;
      const h = prendre('h', Float32Array, N), a = prendre('a', Uint8Array, N4), b = prendre('b', Uint8Array, N * 2);
      h.set(m.h);
      const P = m.pal, R = m.ride, F = m.frais, E = m.eau, S = m.sand, C = m.coule;
      for (let i = 0, j = 0; i < N; i++, j += 4) {
        a[j] = oct(P[i] * 255); a[j + 1] = oct(R[i] * 255); a[j + 2] = oct(F[i] * 255); a[j + 3] = oct(E[i] * 255);
        b[i * 2] = oct(S[i] * 3200); b[i * 2 + 1] = oct(C[i] * 255);
      }
      const g = prendre('g', Float32Array, 16000 * 12), ng = m.grainsPour(g);
      sonAval = m.avalFrame; m.avalFrame = 0; sonImp = m.stats.impacts;
      const s = m.src, c = m.cfg;
      const msg = {
        kind: 'image', gen, scene: m.scene, t: m.temps, h, a, b, g, ng,
        filet: [s.x, s.z, HAUT_FILET, m.hauteur(s.x, s.z), m.debitMul > 0 ? Math.min(1.4, m.env * Math.sqrt(m.debitMul)) : 0, m.palIn],
        filet2: c.filet2 ? [c.filet2.x, c.filet2.z, c.filet2.y, m.hauteur(c.filet2.x, c.filet2.z) - 0.02, 0.35, 0.3] : null,
        maxH: m.maxH, ms: ms || 0, pas: n || 0,
        son: { aval: sonAval, impacts: sonImp, vent: m.vent * (1 + 2.5 * m.rafale), evts: m.evts.splice(0) },
        stats: { sable: m.volume, cible: m.volCible, grains: m.vivants, declenche: m.stats.declenche, bas: m.volBas, perdu: m.stats.perdu, apport: m.stats.apport, aval: m.stats.aval },
      };
      envoyer(msg, [h.buffer, a.buffer, b.buffer, g.buffer]);
    }
    function handle(msg) {
      switch (msg.type) {
        case 'start': demarrer(msg); break;
        case 'pause': pause = !!msg.pause; if (!pause) { horloge = maintenant(); planifier(); } else clearTimeout(minuteur); break;
        case 'set': if (m) m.reglages(msg); if (msg.vitesse !== undefined) vitesse = msg.vitesse; if (msg.micro !== undefined) souffleMicro = msg.micro; break;
        case 'rendre': enVol = Math.max(0, enVol - 1); for (const k in msg) if (k !== 'type' && msg[k] && msg[k].buffer) (pool[k] || (pool[k] = [])).push(msg[k]); break;
        case 'geste': if (m) geste_(msg); break;
        case 'action': if (m) action(msg); break;
        case 'avance': if (m) { for (let k = 0; k < msg.pas; k++) { m.marques(); m.pas(SIM_DT); if (k % 2) m.apres(2); } m.apres(1); poster(); } break;
        default: break;
      }
    }
    function geste_(g) {
      if (m.geste) { if (g.phase === 'haut') geste = null; else geste = g; m.geste(g); return; }
      m.main();
      if (g.phase === 'haut') { if (g.outil === 'filet') m.tire = false; geste = null; return; }
      geste = g;
      const o = g.outil;
      if (o === 'filet') { m.tire = true; m.vise(g.x, g.z); return; }
      if (o === 'mouiller') { m.mouille(g.x, g.z, 0.36, g.phase === 'bas' ? 0.5 : 0.18); if (g.phase === 'bas') m.evts.push('eau'); return; }
      if (o === 'souffler') { if (g.phase === 'bouge' && g.v > 0.05) m.souffle(g.x, g.z, g.dx, g.dz, Math.min(1.6, 0.5 + g.v * 0.35)); return; }
      if (o === 'digue') { const pts = trait(g); for (let k = 0; k < pts.length; k += 2) m.digue(pts[k], pts[k + 1], g.phase === 'bas' ? 1.2 : 1, 0.3); return; }
      if (o === 'breche') { const pts = trait(g); for (let k = 0; k < pts.length; k += 2) m.breche(pts[k], pts[k + 1], g.phase === 'bas' ? 0.85 : 0.7); return; }
      // sculpter : lent = sillon et digues latérales, vif = balayage
      if (g.phase === 'bas') { m.sillon(g.x, g.z, 1, 0, 0.8, 0.26); return; }
      if (g.v > 1.25) { m.balaye(g.x, g.z, g.vx, g.vz, 0.44); m.evts.push('balai'); }
      else { const pts = trait(g); for (let k = 0; k < pts.length; k += 2) m.sillon(pts[k], pts[k + 1], g.dx, g.dz, 1, 0.28); }
    }
    // les points d'un trait, tous les 4 cm : pas de pointillés quand le doigt va vite. Si le geste porte les points intermédiaires
    // reçus du doigt (g.chemin), le trait les suit au lieu de couper en ligne droite
    function trait(g) {
      if (g.px === undefined) return [g.x, g.z];
      if (g.chemin && g.chemin.length) {
        const P = [g.px, g.pz].concat(g.chemin, [g.x, g.z]), seg = [];
        let L = 0; for (let k = 2; k < P.length; k += 2) { const l = Math.hypot(P[k] - P[k - 2], P[k + 1] - P[k - 1]); seg.push(l); L += l; }
        const n = Math.max(1, Math.min(12, Math.ceil(L / 0.04))), o = [];
        let i = 0, acc = 0;
        for (let s = 1; s <= n; s++) {
          const d = (L * s) / n;
          while (i < seg.length - 1 && acc + seg[i] < d) { acc += seg[i]; i++; }
          const u = seg[i] > 1e-9 ? Math.min(1, Math.max(0, (d - acc) / seg[i])) : 1;
          o.push(P[2 * i] + (P[2 * i + 2] - P[2 * i]) * u, P[2 * i + 1] + (P[2 * i + 3] - P[2 * i + 1]) * u);
        }
        return o;
      }
      const L = Math.hypot(g.x - g.px, g.z - g.pz), n = Math.max(1, Math.min(12, Math.ceil(L / 0.04))), o = [];
      for (let s = 1; s <= n; s++) o.push(g.px + ((g.x - g.px) * s) / n, g.pz + ((g.z - g.pz) * s) / n);
      return o;
    }
    function action(a) {
      if (m.action) { m.action(a.nom); return; }
      if (a.nom === 'avalanche') {
        m.main();
        if (m.scene === 'archipel') m.breche(TERRASSES[0].x, TERRASSES[0].z, 0.9);
        else m.breche(m.src.x, m.src.z, 0.8);
      }
    }
    return { handle, stop() { pause = true; clearTimeout(minuteur); m = null; } };
  }

  return { NX, NZ, DX, WX, WZ, N, SCENES, TERRASSES, FOND_ABIME, Monde, boucle, emballer, deballer, dezip, SIM_DT };
}
if (typeof module !== 'undefined') module.exports = SABLE_NOYAU;
