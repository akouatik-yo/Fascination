/* Voyages — briques/lave · noyau de la simulation (cire en particules 3D)
 *
 * Adapté de @cesarvenzac/lava 1.0.0 (MIT, Copyright (c) 2026 César Venzac,
 * https://github.com/cesarvenzac/lava) : fichiers dist/sim.js, field.js, loop.js et warm.js réunis
 * dans une seule fonction, sans modules ES, pour pouvoir :
 *   - l'ouvrir en file:// (les modules ES y sont refusés) ;
 *   - lancer le même code dans un worker (source = LAVE_NOYAU.toString()) ou dans la page (repli).
 * Licence d'origine conservée : voir LICENCE-lava-MIT.txt. Les commentaires anglais sont ceux de l'amont.
 *
 * Changements [Voyages], tous marqués dans le code :
 *   - deux définitions (fin = amont, leger = adaptation V5) et non plus « busy/calm » ni les cuves « box » ;
 *   - grille du champ fixe (cellOf) ; démarrage depuis l'état chaud passé dans le message « start » ;
 *   - le doigt (remuer, chauffer, refroidir) et la puissance de l'ampoule, appliqués avant chaque pas ;
 *   - trois autres cuves pour les scènes sans lampe (nappe, boule, psyché : voir MOODS), qui ajoutent des
 *     forces et des sources de chaleur sans toucher à celles de la lampe : serpentins qui se promènent,
 *     poussée radiale et cœur chaud, anneaux de courant ; une forme de départ (boule, gouttes teintes) ;
 *   - le champ envoie aussi sa « colonne » (le plus plein le long de la profondeur), pour que le rendu ne
 *     lance pas de rayon là où il n'y a rien, et peut taire les perles de quelques particules ;
 *   - une scène quittée est abandonnée tout de suite (« start » vide la cuve avant de lire l'état chaud) ;
 *   - LAVE_NOYAU(wasm) : findPairs, step et fieldOf peuvent tourner en WebAssembly SIMD (lave-sph.c, portage
 *     des mêmes calculs, pas identique bit à bit ; voir « le cœur en WebAssembly » plus bas et NOTES.md) ;
 *     sans module, sans SIMD ou hors d'un worker, tout reste en JS, inchangé.
 * Rien d'autre n'est changé dans les équations (SPH de Clavet et al. 2005, tension d'Akinci et al. 2013,
 * cols qui cèdent, drainage avant fusion, courants du liquide).
 */
/* exported LAVE_NOYAU */
// eslint-disable-next-line no-unused-vars
function LAVE_NOYAU(wasm) { // [Voyages] wasm : le cœur SPH compilé (base64, lave-wasm.js), ou rien pour le JS seul
  "use strict";
    /* ───── sim.js (amont) ───── */
  /**
   * The lamp's wax as particles in 3D: smoothed particle hydrodynamics, position-based, after Clavet,
   * Beaudoin and Poulin's double density relaxation (2005), with the liquid round it as the medium it
   * moves through rather than particles of its own.
   *
   * Each particle carries a temperature. Wax is a little heavier than the liquid when cool and a little
   * lighter when warm, crossing over at `crossover`, and lifts in proportion to the warmth of the wax
   * round it, up to a limit. Drag holds it back, most at the skin. Its skin has surface tension (Akinci,
   * Akinci and Teschner, 2013), so blobs round off and a stretched neck thins; a neck down to its skin
   * parts within `pinch` seconds, a thread's middle going off as beads. Each particle
   * belongs to a blob: blobs that meet press together and slide past each other, and run into one only
   * after `drain` seconds touching, as the liquid between real blobs takes to drain (sooner into the
   * pool, warm and soft on the coil). Neighbours share
   * velocity and heat. The liquid lies in layers, warmer below and cooler above, takes heat from the
   * wax's skin, and carries the wax on slow currents of its own. A coil under the middle of the floor
   * heats the wax lying on it, steadily, as a bulb does.
   *
   * Pure: no DOM, nothing from the page. Units: the lamp is 1 tall; seconds; degrees Celsius.
   */
  const BASE = {
      width: 0.4,
      depth: 0.4,
      count: 8000,
      crossover: 50,
      spread: 4,
      lift: 0.25,
      most: 1.25,
      settle: 1,
      drag: 2.5,
      skinDrag: 3,
      viscosity: 0.02,
      stiff: 0.35,
      near: 2,
      tension: 0.1,
      drain: 30,
      poolDrain: 4,
      slide: 0.2,
      pinch: 1,
      inside: 24.5,
      currents: 0.03,
      currentsEvery: 40,
      share: 0.15,
      cool: 0.006,
      skinCool: 0.1,
      warm: 46,
      cold: 38,
      coils: [0.2],
      coil: 0.08,
      coilHeight: 0.03,
      heat: 6,
      hottest: 62,
      wet: 0,
      pool: 0.15,
      start: 47.5,
      dt: 1 / 60,
  };
  /**
   * [Voyages] Deux définitions de la même lampe, chacune avec son état chaud :
   * - « fin » : le réglage amont (8 000 particules nominales, « busy »), le plus détaillé ;
   * - « leger » : l'adaptation de la version V5 (2 400 nominales, 2 527 réelles), chauffe et poussée
   *   rééquilibrées pour que la convection tienne à cette densité ; trois fois moins de calcul.
   */
  const MOODS = {
      fin: BASE,
      leger: { ...BASE, count: 2400, crossover: 49.2, lift: 0.32, tension: 0.08, coil: 0.11, coilHeight: 0.05, heat: 7.5 },
  };
  /**
   * [Voyages] Les trois autres scènes, sur la même cire que « leger » (même espacement des particules, même
   * tension, même poussée), dans d'autres cuves et sous d'autres forces. Chacune a son état chaud.
   * - « nappe » : une cuve large et basse, sans verre, dont le fond est une nappe de cire chauffée par des
   *   serpentins qui se promènent lentement sous elle (les panaches partent de partout), un peu moins chauds
   *   par unité de surface que celui de la lampe, sur un fond « mouillé » (l'option amont `wet` : le fond
   *   retient la cire comme le ferait de la cire, la nappe s'y étale au lieu de s'en détacher d'un bloc).
   *   Deux largeurs, pour
   *   un écran en hauteur ou en largeur ; la cuve est vue de face et remplit l'écran.
   * - « boule » : la poussée est radiale. Un cœur chaud au centre de la cuve chauffe la cire qui l'entoure ;
   *   chaude, elle est repoussée vers l'extérieur, refroidie dans le liquide (plus frais loin du cœur), elle
   *   retombe vers lui. Une boule de cire qui lance des lobes et les reprend.
   * - « psyche » : sans chaleur ni poussée. Des gouttes teintes (la température porte ici la teinte, que les
   *   gouttes se partagent en se touchant) entraînées par des anneaux de courant qui tournent en sens
   *   contraires, dont la force suit une ambiance lente de quelques minutes et le geste du doigt.
   */
  const ESPACE = Math.cbrt((MOODS.leger.width * MOODS.leger.depth * MOODS.leger.pool) / MOODS.leger.count);
  const CELLULE = 0.0125;
  const nappeDe = (W, n) => ({
      ...MOODS.leger, forme: "nappe", width: W, depth: 0.3, pool: 0.16, spacing: ESPACE, cell: CELLULE, wet: 1, perleMin: 12,
      count: Math.round((W * 0.3 * 0.16) / ESPACE ** 3), heat: (0.85 * 7.5 * (W * 0.3)) / n / 0.16, coils: Array.from({ length: n }, (_, i) => ((i + 0.5) * W) / n), derive: (0.45 * W) / n,
  });
  MOODS["nappe-etroite"] = nappeDe(0.62, 2);
  MOODS["nappe-large"] = nappeDe(1.5, 5);
  MOODS.boule = {
      ...MOODS.leger, forme: "boule", width: 1, depth: 0.6, spacing: ESPACE, cell: CELLULE, centre: [0.5, 0.5, 0.3], rayon: 0.17,
      coeur: 0.06, heat: 12, cold: 34, froid: 0.32, poolDrain: 3, coquille: 0.42, rappel: 0.1, perleMin: 12,
      dedans: (x, y, z) => (x - 0.5) ** 2 + (y - 0.5) ** 2 + (z - 0.3) ** 2 < 0.17 * 0.17,
  };
  const GOUTTES = (() => {
      const g = [];
      for (let i = 0; i < 13; i++) {
          const ring = i < 4 ? 0.13 : i < 9 ? 0.26 : 0.36, a = i * 2.39996 + 0.4;
          g.push([0.5 + ring * Math.cos(a), 0.5 + ring * Math.sin(a), i < 4 ? 0.095 : i < 9 ? 0.072 : 0.05, (i * 0.6180339) % 1]);
      }
      return g;
  })();
  const goutteDe = (x, y) => {
      let best = 0, bd = Infinity;
      for (let k = 0; k < GOUTTES.length; k++) {
          const [gx, gy, r] = GOUTTES[k], d = Math.hypot(x - gx, y - gy) - r;
          if (d < bd) { bd = d; best = k; }
      }
      return [best, bd];
  };
  MOODS.psyche = {
      ...MOODS.leger, forme: "psyche", width: 1, depth: 0.3, spacing: ESPACE, cell: CELLULE, centre: [0.5, 0.5, 0.15],
      lift: 0, heat: 0, cool: 0, skinCool: 0, share: 0.04, currents: 0.05, drain: 10, poolDrain: 1, perleMin: 12,
      dedans: (x, y, z) => { const [k] = goutteDe(x, y); const [gx, gy, r] = GOUTTES[k]; return (x - gx) ** 2 + (y - gy) ** 2 + (z - 0.15) ** 2 < r * r; },
      teinte: (x, y) => 20 + 50 * GOUTTES[goutteDe(x, y)[0]][3],
  };
  /** [Voyages] Les serpentins de la nappe, qui se promènent chacun à son rythme. */
  function coilsAt(p, time) {
      return p.coils.map((c, i) => Math.min(p.width - p.coil, Math.max(p.coil, c + p.derive * Math.sin((2 * Math.PI * time) / (67 + 23 * i) + 1.7 * i))));
  }
  /** [Voyages] Le liquide de la boule : chaud près du cœur, frais au loin. */
  function liquidRadial(p, x, y, z) {
      const r = Math.hypot(x - p.centre[0], y - p.centre[1], z - p.centre[2]);
      return p.warm + (p.cold - p.warm) * Math.min(1, r / p.froid);
  }
  function generator(seed) {
      let a = seed >>> 0;
      return () => {
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
  }
  /** The particles' spacing at rest, in the lamp's units (it's 1 tall). */
  const spacingOf = (p) => p.spacing || Math.cbrt((p.width * p.depth * p.pool) / p.count); // [Voyages] espacement imposé pour les autres cuves
  /**
   * A lamp: the wax a pool on the floor, on a jittered lattice. Settled, the pool is let rest before
   * anything heats it: the lattice isn't quite how the particles rest together, and let go as it is it
   * would spring apart and throw its top layer up the lamp.
   */
  function lampOf(params, settled = true) {
      const p = params;
      const W = p.width, D = p.depth;
      const spacing = spacingOf(p);
      const random = generator(1);
      const xs = [], ys = [], zs = [];
      const top = p.dedans ? 1 : p.pool; // [Voyages] une forme (boule, gouttes) plutôt qu'un bassin
      for (let k = 0; (k + 0.5) * spacing <= D; k++)
          for (let j = 0; (j + 0.5) * spacing <= top; j++)
              for (let i = 0; (i + 0.5) * spacing <= W; i++) {
                  const X = (i + 0.5) * spacing + (random() - 0.5) * 0.1 * spacing;
                  const Y = (j + 0.5) * spacing + (random() - 0.5) * 0.1 * spacing;
                  const Z = (k + 0.5) * spacing + (random() - 0.5) * 0.1 * spacing;
                  if (p.dedans && !p.dedans(X, Y, Z))
                      continue;
                  xs.push(X);
                  ys.push(Y);
                  zs.push(Z);
              }
      const n = xs.length;
      const lamp = {
          params: p,
          n,
          spacing,
          reach: 2 * spacing,
          rest: 1,
          flat: 1,
          x: Float32Array.from(xs),
          y: Float32Array.from(ys),
          z: Float32Array.from(zs),
          vx: new Float32Array(n),
          vy: new Float32Array(n),
          vz: new Float32Array(n),
          t: new Float32Array(n).fill(p.start),
          full: new Float32Array(n),
          body: new Int32Array(n),
          bodies: 1,
          contact: new Map(),
          necks: new Map(),
          floored: new Uint8Array(n),
          time: 0,
          steps: 0,
      };
      if (WASM)
          enWasm(lamp); // [Voyages] les tableaux de la cuve dans la mémoire du module, s'il est là
      // The rest density: the most a particle in the lattice gathers, a little under.
      const s = scratchOf(lamp);
      pairsOf(lamp, s); // [Voyages] findPairs, en JS ou en wasm
      const rho = new Float32Array(n);
      for (let k = 0; k < s.count; k++) {
          const q2 = s.q[k] * s.q[k];
          rho[s.a[k]] += q2;
          rho[s.b[k]] += q2;
      }
      lamp.rest = Math.max(...rho) * 0.98;
      // A flat skin on the lattice: the neighbours below, each pushing the normal out by its q.
      let flat = 0;
      for (let a = -2; a <= 2; a++)
          for (let b = -2; b < 0; b++)
              for (let c = -2; c <= 2; c++) {
                  const d = Math.hypot(a, b, c);
                  if (d < 2)
                      flat += (1 - d / 2) * (-b / d);
              }
      lamp.flat = flat;
      if (!settled)
          return lamp;
      lamp.params = { ...p, lift: 0, heat: 0, cool: 0, skinCool: 0, share: 0, tension: 0, currents: 0 };
      for (let k = 0; k < 240; k++) {
          step(lamp);
          lamp.vx.fill(0);
          lamp.vy.fill(0);
          lamp.vz.fill(0);
      }
      lamp.params = p;
      lamp.t.fill(p.start);
      if (p.teinte) // [Voyages] psyché : chaque goutte sa teinte
          for (let i = 0; i < lamp.n; i++)
              lamp.t[i] = p.teinte(lamp.x[i], lamp.y[i]);
      lamp.body.fill(0);
      lamp.bodies = 1;
      lamp.contact.clear();
      lamp.necks.clear();
      lamp.floored.fill(0);
      lamp.time = 0;
      lamp.steps = 0;
      return lamp;
  }
  const scratches = new WeakMap();
  function scratchOf(lamp) {
      let s = scratches.get(lamp);
      if (s)
          return s;
      if (lamp.wasm) {
          s = scratchWasm(lamp); // [Voyages]
          scratches.set(lamp, s);
          return s;
      }
      const r = lamp.reach, W = lamp.params.width, D = lamp.params.depth, n = lamp.n;
      const nx = Math.ceil(W / r) + 1, ny = Math.ceil(1 / r) + 1, nz = Math.ceil(D / r) + 1;
      const names = ["rho", "near", "tw", "ts", "heat", "wv", "sx", "sy", "sz", "px", "py", "pz", "mx", "my", "mz", "nX", "nY", "nZ", "fX", "fY", "fZ", "cuX", "cuY", "cuZ"];
      const f = {};
      for (const name of names)
          f[name] = new Float32Array(n);
      s = {
          nx, ny, nz,
          start: new Int32Array(nx * ny * nz + 2),
          order: new Int32Array(n),
          cellOf: new Int32Array(n),
          a: new Int32Array(n * 24),
          b: new Int32Array(n * 24),
          q: new Float32Array(n * 24),
          count: 0,
          parent: new Int32Array(n),
          near2: new Int32Array(n),
          around: new Float32Array(n),
          part: new Int32Array(n),
          owner: new Int32Array(n),
          hops: new Uint8Array(n),
          floor: lamp.params.wet > 0 ? floorOf(lamp.spacing, r) : null,
          f,
      };
      scratches.set(lamp, s);
      return s;
  }
  /** How finely `floorOf`'s tables go from the floor to the reach. */
  const BINS = 64;
  /**
   * A wetted floor: what a particle at each height, from the floor to the reach, gathers from wax
   * mirrored below the floor, a lattice of it at the spacing the wax rests at, averaged over where the
   * lattice lies across: its density (Σq², and Σq³ up close), and how it lies below (Σq·cos and Σq²·cos
   * of the angle from straight down), which a particle's skin normal and the density relaxation take
   * as they would wax.
   */
  function floorOf(spacing, reach) {
      const tables = { rho: new Float32Array(BINS + 2), near: new Float32Array(BINS + 2), up: new Float32Array(BINS + 2), up2: new Float32Array(BINS + 2) };
      const across = 6, side = Math.ceil(reach / spacing) + 1;
      for (let b = 0; b <= BINS; b++) {
          const h = (b / BINS) * reach;
          let rho = 0, near = 0, up = 0, up2 = 0;
          for (let ox = 0; ox < across; ox++)
              for (let oz = 0; oz < across; oz++)
                  for (let m = 0; h + (m + 0.5) * spacing < reach; m++) {
                      const dy = h + (m + 0.5) * spacing;
                      for (let a = -side; a <= side; a++)
                          for (let c = -side; c <= side; c++) {
                              const dx = (a + (ox + 0.5) / across) * spacing, dz = (c + (oz + 0.5) / across) * spacing;
                              const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
                              if (d >= reach)
                                  continue;
                              const w = 1 - d / reach;
                              rho += w * w;
                              near += w * w * w;
                              up += (w * dy) / d;
                              up2 += (w * w * dy) / d;
                          }
                  }
          const k = across * across;
          tables.rho[b] = rho / k;
          tables.near[b] = near / k;
          tables.up[b] = up / k;
          tables.up2[b] = up2 / k;
      }
      return { ...tables, bin: BINS / reach };
  }
  /**
   * A table of `floorOf`'s at height `y`, between its bins; at the floor's own for a particle past it,
   * as one moved but not yet held to the walls is (read below it, the table gave NaN, and the lamp
   * went with it).
   */
  function floorAt(table, bin, y) {
      const at = Math.max(0, y) * bin;
      if (at >= BINS)
          return 0;
      const k = Math.floor(at), f = at - k;
      return table[k] + (table[k + 1] - table[k]) * f;
  }
  /**
   * Every pair within reach, each once: a cell with itself (later particles only) and with the 13 cells
   * ahead of it, which lie in five runs of the grid's order; positions copied into that order first.
   */
  function findPairs(lamp, s) {
      const { x, y, z, n, reach } = lamp;
      const { nx, ny, nz, start, order, cellOf } = s;
      const cells = nx * ny * nz;
      start.fill(0);
      for (let i = 0; i < n; i++) {
          const cx = Math.min(nx - 1, Math.max(0, Math.floor(x[i] / reach)));
          const cy = Math.min(ny - 1, Math.max(0, Math.floor(y[i] / reach)));
          const cz = Math.min(nz - 1, Math.max(0, Math.floor(z[i] / reach)));
          const c = cx + nx * (cy + ny * cz);
          cellOf[i] = c;
          start[c + 1]++;
      }
      for (let c = 0; c < cells; c++)
          start[c + 1] += start[c];
      start[cells + 1] = start[cells];
      const fill = start.slice(0, cells);
      for (let i = 0; i < n; i++)
          order[fill[cellOf[i]]++] = i;
      const ox = s.f.mx, oy = s.f.my, oz = s.f.mz;
      for (let k = 0; k < n; k++) {
          const i = order[k];
          ox[k] = x[i];
          oy[k] = y[i];
          oz[k] = z[i];
      }
      let { a, b, q } = s;
      let count = 0;
      const r2 = reach * reach;
      const runs = new Int32Array(10);
      for (let cz = 0; cz < nz; cz++)
          for (let cy = 0; cy < ny; cy++)
              for (let cx = 0; cx < nx; cx++) {
                  const c = cx + nx * (cy + ny * cz);
                  const from = start[c], to = start[c + 1];
                  if (from === to)
                      continue;
                  let m = 0;
                  const x0 = cx > 0 ? cx - 1 : 0, x1 = cx < nx - 1 ? cx + 1 : nx - 1;
                  if (cx < nx - 1) {
                      runs[m++] = start[c + 1];
                      runs[m++] = start[c + 2];
                  }
                  if (cy < ny - 1) {
                      const row = nx * (cy + 1 + ny * cz);
                      runs[m++] = start[row + x0];
                      runs[m++] = start[row + x1 + 1];
                  }
                  if (cz < nz - 1)
                      for (let ky = cy > 0 ? cy - 1 : 0; ky <= (cy < ny - 1 ? cy + 1 : ny - 1); ky++) {
                          const row = nx * (ky + ny * (cz + 1));
                          runs[m++] = start[row + x0];
                          runs[m++] = start[row + x1 + 1];
                      }
                  for (let k = from; k < to; k++) {
                      if (count + (to - k) + 512 > a.length) {
                          const grow = (o) => { const r = new Int32Array(o.length * 2); r.set(o); return r; };
                          a = grow(a);
                          b = grow(b);
                          const r = new Float32Array(q.length * 2);
                          r.set(q);
                          q = r;
                      }
                      const xi = ox[k], yi = oy[k], zi = oz[k], i = order[k];
                      for (let k2 = k + 1; k2 < to; k2++) {
                          const dx = ox[k2] - xi, dy = oy[k2] - yi, dz = oz[k2] - zi;
                          const d2 = dx * dx + dy * dy + dz * dz;
                          if (d2 >= r2)
                              continue;
                          a[count] = i;
                          b[count] = order[k2];
                          q[count] = 1 - Math.sqrt(d2) / reach;
                          count++;
                      }
                      for (let r = 0; r < m; r += 2)
                          for (let k2 = runs[r], e = runs[r + 1]; k2 < e; k2++) {
                              const dx = ox[k2] - xi, dy = oy[k2] - yi, dz = oz[k2] - zi;
                              const d2 = dx * dx + dy * dy + dz * dz;
                              if (d2 >= r2)
                                  continue;
                              a[count] = i;
                              b[count] = order[k2];
                              q[count] = 1 - Math.sqrt(d2) / reach;
                              count++;
                          }
                  }
              }
      s.a = a;
      s.b = b;
      s.q = q;
      s.count = count;
  }
  /**
   * Keeps the blobs' labels: a blob whose neck broke becomes two (the larger part keeps its label), and
   * two that have touched for `drain` seconds become one (the smaller takes the larger's). Joined, within
   * a blob, is closer than 1.4 spacings; touching, between blobs, three pairs of particles or more closer
   * than 1.8, since nothing pulls pressed blobs together and they rest a little apart. Parted, their time
   * resets.
   */
  function relabel(lamp, interval) {
      const s = scratchOf(lamp);
      const { n, body } = lamp;
      const { a, b, q, count, parent } = s;
      for (let i = 0; i < n; i++)
          parent[i] = i;
      const find = (i) => {
          while (parent[i] !== i)
              i = parent[i] = parent[parent[i]];
          return i;
      };
      for (let k = 0; k < count; k++) {
          if (q[k] < 0.3)
              continue;
          const i = a[k], j = b[k];
          if (body[i] !== body[j])
              continue;
          const ri = find(i), rj = find(j);
          if (ri !== rj)
              parent[ri] = rj;
      }
      // Each label's parts: the largest keeps it, every other part gets a new one.
      const size = new Map();
      for (let i = 0; i < n; i++) {
          const r = find(i);
          size.set(r, (size.get(r) ?? 0) + 1);
      }
      const biggest = new Map();
      for (const [r, c] of size) {
          const best = biggest.get(body[r]);
          if (best === undefined || c > (size.get(best) ?? 0))
              biggest.set(body[r], r);
      }
      const fresh = new Map();
      for (let i = 0; i < n; i++) {
          const r = find(i);
          if (biggest.get(body[i]) === r)
              continue;
          let label = fresh.get(r);
          if (label === undefined)
              fresh.set(r, (label = lamp.bodies++));
          body[i] = label;
      }
      // Touching blobs: how long each pair has touched; past `drain`, the smaller joins the larger.
      const touching = new Map();
      for (let k = 0; k < count; k++) {
          if (q[k] < 0.1)
              continue;
          const bi = body[a[k]], bj = body[b[k]];
          if (bi === bj)
              continue;
          const key = bi < bj ? `${bi},${bj}` : `${bj},${bi}`;
          touching.set(key, (touching.get(key) ?? 0) + 1);
      }
      const held = new Map();
      const joins = [];
      // The pool, the largest blob, and the blobs lying on the floor: what touches the pool runs into it
      // sooner, and so do blobs on the floor into each other, so the floor's wax is one pool again.
      let pool = -1;
      const floored = new Set();
      if (lamp.params.poolDrain !== 1 && touching.size) {
          const sizes = new Map();
          let most = 0;
          const floor = FLOOR * lamp.spacing;
          for (let i = 0; i < n; i++) {
              const c = (sizes.get(body[i]) ?? 0) + 1;
              sizes.set(body[i], c);
              if (c > most)
                  [most, pool] = [c, body[i]];
              if (lamp.y[i] < floor)
                  floored.add(body[i]);
          }
      }
      for (const [key, pairs] of touching) {
          if (pairs < 3)
              continue;
          const [u, v] = key.split(",").map(Number);
          const soon = u === pool || v === pool || (floored.has(u) && floored.has(v));
          const time = (lamp.contact.get(key) ?? 0) + interval * (soon ? lamp.params.poolDrain : 1);
          if (time >= lamp.params.drain)
              joins.push([u, v]);
          else
              held.set(key, time);
      }
      lamp.contact = held;
      if (lamp.params.pinch > 0)
          pinchNecks(lamp, s, interval);
      if (lamp.params.settle !== 1)
          flooredOf(lamp);
      if (!joins.length)
          return;
      const counts = new Map();
      for (let i = 0; i < n; i++)
          counts.set(body[i], (counts.get(body[i]) ?? 0) + 1);
      const into = new Map();
      const root = (l) => {
          while (into.has(l))
              l = into.get(l);
          return l;
      };
      for (const [u, v] of joins) {
          const ru = root(u), rv = root(v);
          if (ru === rv)
              continue;
          const [small, large] = (counts.get(ru) ?? 0) < (counts.get(rv) ?? 0) ? [ru, rv] : [rv, ru];
          into.set(small, large);
          counts.set(large, (counts.get(large) ?? 0) + (counts.get(small) ?? 0));
      }
      for (let i = 0; i < n; i++)
          if (into.has(body[i]))
              body[i] = root(body[i]);
  }
  /** Marks the particles of every blob lying on the floor (any of it within `FLOOR` spacings of it). */
  function flooredOf(lamp) {
      const { n, y, body, floored } = lamp;
      const floor = FLOOR * lamp.spacing, on = new Set();
      for (let i = 0; i < n; i++)
          if (y[i] < floor)
              on.add(body[i]);
      for (let i = 0; i < n; i++)
          floored[i] = on.has(body[i]) ? 1 : 0;
  }
  /** How near the floor, in spacings, a blob lies on it. */
  const FLOOR = 2;
  /** Particles inside wax a part needs to count as one. */
  const PART = 8;
  /** The fewest particles a thread's piece needs to go off as a bead; fewer stay with their blob. */
  const BEAD = 4;
  /** How many links from a part the particles of a neck go with it; a thread's middle, further, parts on its own. */
  const HOLD = 3;
  /**
   * Necks parting: what the skin alone does too slowly at this resolution, a thread a particle or two
   * across never thinning further. A blob whose insides (particles with neighbours all round) fall into
   * two parts or more joined only by skin, or whose skin trails a thread further than `HOLD` links from
   * its insides, has a neck; held that long for `pinch` seconds, it parts. Each particle goes with the
   * part it's fewest links from, a thread's middle making blobs of its own (beads, once the skin rounds
   * them); the largest keeps the label.
   */
  function pinchNecks(lamp, s, interval) {
      const { n, body } = lamp;
      const { a, b, q, count, near2, around, part, owner, hops } = s;
      const { inside } = lamp.params;
      near2.fill(0);
      for (let k = 0; k < count; k++) {
          const i = a[k], j = b[k];
          if (body[i] !== body[j])
              continue;
          near2[i]++;
          near2[j]++;
      }
      // Averaged over each particle and its neighbours: one particle's count is too noisy to tell
      // deep wax from skin by.
      for (let i = 0; i < n; i++)
          around[i] = near2[i];
      for (let k = 0; k < count; k++) {
          const i = a[k], j = b[k];
          if (body[i] !== body[j])
              continue;
          around[i] += near2[j];
          around[j] += near2[i];
      }
      for (let i = 0; i < n; i++)
          around[i] /= 1 + near2[i];
      // The insides' parts: particles inside wax, linked as a blob's are.
      for (let i = 0; i < n; i++)
          part[i] = i;
      const find = (i) => {
          while (part[i] !== i)
              i = part[i] = part[part[i]];
          return i;
      };
      for (let k = 0; k < count; k++) {
          if (q[k] < 0.3)
              continue;
          const i = a[k], j = b[k];
          if (body[i] !== body[j] || around[i] < inside || around[j] < inside)
              continue;
          const ri = find(i), rj = find(j);
          if (ri !== rj)
              part[ri] = rj;
      }
      const size = new Map();
      for (let i = 0; i < n; i++)
          if (around[i] >= inside)
              size.set(find(i), (size.get(find(i)) ?? 0) + 1);
      // Which part each particle is fewest links from, out to `HOLD` links.
      const FAR = 255;
      for (let i = 0; i < n; i++) {
          const deep = around[i] >= inside && (size.get(find(i)) ?? 0) >= PART;
          owner[i] = deep ? find(i) : -1;
          hops[i] = deep ? 0 : FAR;
      }
      for (let round = 0; round < HOLD; round++)
          for (let k = 0; k < count; k++) {
              if (q[k] < 0.3)
                  continue;
              const i = a[k], j = b[k];
              if (body[i] !== body[j])
                  continue;
              if (hops[i] === round && hops[j] > round + 1) {
                  hops[j] = round + 1;
                  owner[j] = owner[i];
              }
              else if (hops[j] === round && hops[i] > round + 1) {
                  hops[i] = round + 1;
                  owner[i] = owner[j];
              }
          }
      // Each blob's necks: two parts or more, or a thread trailing past `HOLD`.
      const firstPart = new Map();
      const necked = new Set();
      const trailing = new Set();
      for (let i = 0; i < n; i++) {
          if (owner[i] < 0)
              continue;
          const seen = firstPart.get(body[i]);
          if (seen === undefined)
              firstPart.set(body[i], owner[i]);
          else if (seen !== owner[i])
              necked.add(body[i]);
      }
      for (let i = 0; i < n; i++)
          if (owner[i] < 0 && firstPart.has(body[i]))
              trailing.add(body[i]);
      const thin = new Set([...necked, ...trailing]);
      const held = new Map();
      const parting = [];
      for (const label of thin) {
          const time = (lamp.necks.get(label) ?? 0) + interval;
          if (time >= lamp.params.pinch)
              parting.push(label);
          else
              held.set(label, time);
      }
      lamp.necks = held;
      if (!parting.length)
          return;
      const parts = new Set(parting);
      // A thread's middle: its particles linked among themselves, a blob each.
      for (let i = 0; i < n; i++)
          if (parts.has(body[i]) && owner[i] < 0)
              part[i] = i;
      for (let k = 0; k < count; k++) {
          if (q[k] < 0.3)
              continue;
          const i = a[k], j = b[k];
          if (body[i] !== body[j] || !parts.has(body[i]) || owner[i] >= 0 || owner[j] >= 0)
              continue;
          const ri = find(i), rj = find(j);
          if (ri !== rj)
              part[ri] = rj;
      }
      // The pieces, keyed by the part or thread each particle goes with; the largest keeps its label.
      const pieceOf = (i) => (owner[i] >= 0 ? owner[i] : n + find(i));
      const pieces = new Map();
      for (let i = 0; i < n; i++) {
          if (!parts.has(body[i]))
              continue;
          let of = pieces.get(body[i]);
          if (!of)
              pieces.set(body[i], (of = new Map()));
          const key = pieceOf(i);
          of.set(key, (of.get(key) ?? 0) + 1);
      }
      const labels = new Map();
      for (const [label, of] of pieces) {
          let largest = -1, most = 0;
          for (const [key, c] of of)
              if (c > most)
                  [largest, most] = [key, c];
          // A piece of thread too small to be a bead stays with the blob, which draws it back in.
          for (const [key, c] of of)
              labels.set(key, key === largest || (key >= n && c < BEAD) ? label : lamp.bodies++);
      }
      for (let i = 0; i < n; i++)
          if (parts.has(body[i]))
              body[i] = labels.get(pieceOf(i));
  }
  /** The liquid's warmth at a height. */
  function liquidAt(p, y) {
      return p.warm + (p.cold - p.warm) * Math.min(1, Math.max(0, y));
  }
  /**
   * The liquid's currents: eight waves of flow, each along a direction square to its own wavevector (so
   * none piles liquid up or empties it anywhere), a third to two thirds of the height long, each phase
   * drifting on a clock of its own. Seeded: every lamp's currents are the same.
   */
  const WAVES = (() => {
      const random = generator(12345);
      const waves = [];
      for (let w = 0; w < 8; w++) {
          const length = 0.33 + 0.33 * random();
          const u = 2 * random() - 1, a = 2 * Math.PI * random();
          const d = [Math.sqrt(1 - u * u) * Math.cos(a), u, Math.sqrt(1 - u * u) * Math.sin(a)];
          const k = d.map((c) => (c * 2 * Math.PI) / length);
          const helper = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
          const e1 = [d[1] * helper[2] - d[2] * helper[1], d[2] * helper[0] - d[0] * helper[2], d[0] * helper[1] - d[1] * helper[0]];
          const n1 = Math.hypot(e1[0], e1[1], e1[2]);
          const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
          const b = 2 * Math.PI * random();
          const e = [0, 1, 2].map((c) => (Math.cos(b) * e1[c]) / n1 + (Math.sin(b) * e2[c]) / n1);
          waves.push({ k, e, rate: 0.6 + 0.8 * random(), phase: 2 * Math.PI * random() });
      }
      return waves;
  })();
  function currentsAt(p, x, y, z, time, amb) {
      let ux = 0, uy = 0, uz = 0;
      const clock = (2 * Math.PI * time) / p.currentsEvery;
      for (const w of WAVES) {
          const c = Math.cos(w.k[0] * x + w.k[1] * y + w.k[2] * z + w.phase + w.rate * clock);
          ux += w.e[0] * c;
          uy += w.e[1] * c;
          uz += w.e[2] * c;
      }
      // Eight waves of unit strength add to about the square root of four: scaled to `currents`.
      const s = p.currents / 2;
      if (p.forme === "psyche" && amb) {
          // [Voyages] psyché : anneaux de courant qui tournent en sens contraires autour du centre (leur
          // vitesse suit l'ambiance et le doigt), une couronne qui respire et ramène la cire vers le centre.
          const dx = x - p.centre[0], dy = y - p.centre[1], r = Math.sqrt(dx * dx + dy * dy) + 1e-6;
          const om = (0.16 + 0.34 * amb.I) * Math.sin((2 * Math.PI * r) / 0.3 + amb.phase) + amb.spin * Math.exp((-r * r) / 0.06);
          const R0 = 0.3 + 0.08 * amb.I, pull = r > R0 ? -0.5 * (r - R0) : 0;
          return [ux * s - dy * om + (pull * dx) / r, uy * s + dx * om + (pull * dy) / r, uz * s - 0.4 * (z - p.centre[2])];
      }
      return [ux * s, uy * s, uz * s];
  }
  /**
   * The most Akinci's correction strengthens tension, as where two particles have a tenth of the wax's
   * density each: well past a thread a particle across (about five), so only strays are held to it.
   */
  const THINNEST = 10;
  /** Moves the lamp on a step. */
  function step(lamp) {
      if (lamp.wasm)
          return stepWasm(lamp); // [Voyages] le même pas, en wasm
      const p = lamp.params;
      const { n, x, y, z, vx, vy, vz, t, full, reach, rest, body } = lamp;
      const dt = p.dt, W = p.width, D = p.depth, sp = lamp.spacing;
      const s = scratchOf(lamp);
      findPairs(lamp, s);
      const { a, b, q, count } = s;
      const { rho, near, tw, ts, heat, wv, sx, sy, sz, px, py, pz, mx, my, mz, nX, nY, nZ, fX, fY, fZ, cuX, cuY, cuZ } = s.f;
      if (lamp.steps % 6 === 0)
          relabel(lamp, 6 * dt);
      // How full each one's surroundings are; the warmth of the wax round it; heat and velocity shared
      // (blobs not yet run together sharing a little of it, so they slide past each other).
      for (let i = 0; i < n; i++) {
          rho[i] = 0;
          tw[i] = 1;
          ts[i] = t[i];
          heat[i] = 0;
          wv[i] = 0;
          sx[i] = 0;
          sy[i] = 0;
          sz[i] = 0;
      }
      for (let k = 0; k < count; k++) {
          const i = a[k], j = b[k], w = q[k], w2 = w * w;
          rho[i] += w2;
          rho[j] += w2;
          tw[i] += w2;
          tw[j] += w2;
          ts[i] += w2 * t[j];
          ts[j] += w2 * t[i];
          const dT = w * (t[j] - t[i]);
          heat[i] += dT;
          heat[j] -= dT;
          wv[i] += w;
          wv[j] += w;
          const v = body[i] !== body[j] ? w * p.slide : w;
          const ux = v * (vx[j] - vx[i]), uy = v * (vy[j] - vy[i]), uz = v * (vz[j] - vz[i]);
          sx[i] += ux;
          sy[i] += uy;
          sz[i] += uz;
          sx[j] -= ux;
          sy[j] -= uy;
          sz[j] -= uz;
      }
      // A floor and sides that hold wax as wax would: full against them, and no skin there.
      const floor = s.floor;
      if (floor)
          for (let i = 0; i < n; i++) {
              if (y[i] * floor.bin < BINS)
                  rho[i] += floorAt(floor.rho, floor.bin, y[i]);
              if (x[i] * floor.bin < BINS)
                  rho[i] += floorAt(floor.rho, floor.bin, x[i]);
              if ((W - x[i]) * floor.bin < BINS)
                  rho[i] += floorAt(floor.rho, floor.bin, W - x[i]);
          }
      // Surface tension, within each blob: each skin's normal, into the wax; a cohesion between
      // neighbours (pushing apart up close, pulling together further out) and a pull toward the normals
      // of the skin round it, so a bulge is drawn in and a neck drawn thinner.
      const tense = p.tension > 0;
      if (tense) {
          nX.fill(0);
          nY.fill(0);
          nZ.fill(0);
          fX.fill(0);
          fY.fill(0);
          fZ.fill(0);
          for (let k = 0; k < count; k++) {
              const i = a[k], j = b[k], w = q[k];
              if (body[i] !== body[j])
                  continue;
              const d = (1 - w) * reach;
              if (d < 1e-9)
                  continue;
              const ux = (x[i] - x[j]) / d, uy = (y[i] - y[j]) / d, uz = (z[i] - z[j]) / d;
              nX[i] -= w * ux;
              nY[i] -= w * uy;
              nZ[i] -= w * uz;
              nX[j] += w * ux;
              nY[j] += w * uy;
              nZ[j] += w * uz;
          }
          if (floor)
              for (let i = 0; i < n; i++) {
                  if (y[i] * floor.bin < BINS)
                      nY[i] -= floorAt(floor.up, floor.bin, y[i]);
                  if (x[i] * floor.bin < BINS)
                      nX[i] -= floorAt(floor.up, floor.bin, x[i]);
                  if ((W - x[i]) * floor.bin < BINS)
                      nX[i] += floorAt(floor.up, floor.bin, W - x[i]);
              }
          const f = 1 / lamp.flat;
          for (let i = 0; i < n; i++) {
              nX[i] *= f;
              nY[i] *= f;
              nZ[i] *= f;
          }
          const g = p.tension;
          for (let k = 0; k < count; k++) {
              const i = a[k], j = b[k], w = q[k];
              if (body[i] !== body[j])
                  continue;
              const r = 1 - w, d = r * reach;
              if (d < 1e-9)
                  continue;
              // Akinci's correction, stronger where the skin is thin; held to `THINNEST`, or two particles of a
              // blob nearly alone (a thread's last link) had none round them to divide by and flew apart.
              const K = Math.min(THINNEST, (2 * rest) / (rho[i] + rho[j] + 1e-9));
              // Akinci's cohesion spline, scaled to 1 at its peak: -1 at no distance, 1 at half the reach.
              const r3 = r * r * r, o3 = w * w * w;
              const c = r > 0.5 ? 64 * o3 * r3 : 128 * o3 * r3 - 1;
              const ux = (x[i] - x[j]) / d, uy = (y[i] - y[j]) / d, uz = (z[i] - z[j]) / d;
              const ex = -g * K * (c * ux + (nX[i] - nX[j]));
              const ey = -g * K * (c * uy + (nY[i] - nY[j]));
              const ez = -g * K * (c * uz + (nZ[i] - nZ[j]));
              fX[i] += ex;
              fY[i] += ey;
              fZ[i] += ez;
              fX[j] -= ex;
              fY[j] -= ey;
              fZ[j] -= ez;
          }
      }
      // Heat, lift, viscosity, drag; then where each would go.
      const cz = D / 2, coils = p.derive ? coilsAt(p, lamp.time) : p.coils, reachOf = p.coil * p.coil;
      const flow = p.currents > 0, fresh = lamp.steps % 4 === 0;
      const boule = p.forme === "boule", C = p.centre, coeur2 = boule ? p.coeur * p.coeur : 0; // [Voyages]
      for (let i = 0; i < n; i++) {
          full[i] = Math.min(1, rho[i] / rest);
          const skin = 1 - full[i];
          // Heat: what neighbours share, what the liquid takes (most at the skin), what the coil gives.
          let rate = (p.share * heat[i]) / (1 + wv[i]) + (p.cool + p.skinCool * skin * skin) * ((boule ? liquidRadial(p, x[i], y[i], z[i]) : liquidAt(p, y[i])) - t[i]);
          if (boule) {
              // [Voyages] le cœur chaud de la boule ; au loin, une coquille froide qui refroidit toute la cire
              // (pas seulement sa peau) : rien ne reste collé aux parois de la cuve
              const d2 = (x[i] - C[0]) ** 2 + (y[i] - C[1]) ** 2 + (z[i] - C[2]) ** 2, r2 = d2 / coeur2;
              if (r2 < 1 && t[i] < p.hottest)
                  rate += p.heat * (1 - r2);
              if (d2 > p.coquille * p.coquille)
                  rate += 0.25 * (p.cold - t[i]) * Math.min(1, (Math.sqrt(d2) - p.coquille) / 0.08);
          }
          else if (y[i] < p.coilHeight && t[i] < p.hottest) {
              const dz = z[i] - cz;
              for (let c = 0; c < coils.length; c++) {
                  const dx = x[i] - coils[c];
                  const r2 = (dx * dx + dz * dz) / reachOf;
                  if (r2 < 1)
                      rate += p.heat * (1 - r2);
              }
          }
          t[i] += rate * dt;
          // Lift by the warmth of the wax round it, in proportion, up to `most`.
          const warmth = (ts[i] / tw[i] - p.crossover) / p.spread;
          const lift = Math.max(-p.most, Math.min(p.most, warmth));
          if (boule) {
              // [Voyages] la poussée de la boule : vers l'extérieur pour la cire chaude, vers le cœur pour la froide
              const dx = x[i] - C[0], dy = y[i] - C[1], dz = z[i] - C[2], r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
              // au-delà de la coquille, la cire est ramenée vers le cœur quelle que soit sa chaleur
              // et un rappel doux (la boule se tient autour de son cœur) que seule la cire chaude surmonte
              const g = ((p.lift * lift * Math.min(1, r / 0.05) - p.rappel * r - 2 * Math.max(0, r - p.coquille)) * dt) / r;
              vx[i] += g * dx;
              vy[i] += g * dy;
              vz[i] += g * dz;
          }
          else
              vy[i] += p.lift * (lift < 0 && lamp.floored[i] ? p.settle : 1) * lift * dt;
          if (tense) {
              vx[i] += fX[i] * dt;
              vy[i] += fY[i] * dt;
              vz[i] += fZ[i] * dt;
          }
          if (wv[i] > 0) {
              const v = p.viscosity / wv[i];
              vx[i] += v * sx[i];
              vy[i] += v * sy[i];
              vz[i] += v * sz[i];
          }
          // Drag toward the liquid's own currents, worked out every fourth step: they change slowly.
          if (flow && fresh)
              [cuX[i], cuY[i], cuZ[i]] = currentsAt(p, x[i], y[i], z[i], lamp.time, lamp.amb);
          const fx = flow ? cuX[i] : 0, fy = flow ? cuY[i] : 0, fz = flow ? cuZ[i] : 0;
          const drag = 1 / (1 + (p.drag + p.skinDrag * skin) * dt);
          vx[i] = fx + (vx[i] - fx) * drag;
          vy[i] = fy + (vy[i] - fy) * drag;
          vz[i] = fz + (vz[i] - fz) * drag;
          px[i] = x[i];
          py[i] = y[i];
          pz[i] = z[i];
          x[i] += vx[i] * dt;
          y[i] += vy[i] * dt;
          z[i] += vz[i] * dt;
      }
      // Double density relaxation: pairs pushed apart where it's crowded and drawn together where it's
      // thin, kept from piling up close; blobs not yet run together only ever pushed apart.
      for (let i = 0; i < n; i++) {
          rho[i] = 0;
          near[i] = 0;
          mx[i] = 0;
          my[i] = 0;
          mz[i] = 0;
      }
      for (let k = 0; k < count; k++) {
          const i = a[k], j = b[k];
          const dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const w = d < reach ? 1 - d / reach : 0;
          q[k] = w;
          const w2 = w * w;
          rho[i] += w2;
          rho[j] += w2;
          near[i] += w2 * w;
          near[j] += w2 * w;
      }
      if (floor) {
          const by = (i, h) => {
              if (h * floor.bin >= BINS)
                  return;
              rho[i] += floorAt(floor.rho, floor.bin, h);
              near[i] += floorAt(floor.near, floor.bin, h);
          };
          for (let i = 0; i < n; i++) {
              by(i, y[i]);
              by(i, x[i]);
              by(i, W - x[i]);
          }
      }
      for (let i = 0; i < n; i++) {
          rho[i] = (p.stiff * (rho[i] - rest)) / rest;
          near[i] = (p.stiff * p.near * near[i]) / rest;
      }
      // The floor's and sides' wax, at rest itself, pressing on those by it where they crowd it, as wax
      // does; never holding them to it (that left a film of lone particles behind wherever the pool drew
      // back).
      if (floor)
          for (let i = 0; i < n; i++) {
              const push = (h) => (h * floor.bin >= BINS ? 0 : 0.5 * sp * (Math.max(0, rho[i]) * floorAt(floor.up, floor.bin, h) + 2 * near[i] * floorAt(floor.up2, floor.bin, h)));
              my[i] += push(y[i]);
              mx[i] += push(x[i]) - push(W - x[i]);
          }
      for (let k = 0; k < count; k++) {
          const w = q[k];
          if (w <= 0)
              continue;
          const i = a[k], j = b[k];
          const dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < 1e-9)
              continue;
          const P = body[i] !== body[j] ? Math.max(0, rho[i] + rho[j]) : rho[i] + rho[j];
          const D = (0.5 * sp * (P * w + (near[i] + near[j]) * w * w)) / d;
          mx[j] += D * dx;
          my[j] += D * dy;
          mz[j] += D * dz;
          mx[i] -= D * dx;
          my[i] -= D * dy;
          mz[i] -= D * dz;
      }
      // The lamp's walls, and velocities from where everything moved.
      const pad = 0.5 * sp;
      for (let i = 0; i < n; i++) {
          const xi = Math.min(W - pad, Math.max(pad, x[i] + mx[i]));
          const yi = Math.min(1 - pad, Math.max(pad, y[i] + my[i]));
          const zi = Math.min(D - pad, Math.max(pad, z[i] + mz[i]));
          x[i] = xi;
          y[i] = yi;
          z[i] = zi;
          vx[i] = (xi - px[i]) / dt;
          vy[i] = (yi - py[i]) / dt;
          vz[i] = (zi - pz[i]) / dt;
      }
      lamp.time += dt;
      lamp.steps++;
  }

    /* ───── field.js (amont) ───── */
  /**
   * The wax as a field on a grid, for the renderer: each particle splatted as a soft ball, each blob on
   * its own and the thickest kept where blobs overlap, so where two press together a crease shows rather
   * than one joined shape; how full each cell is, saturated a little short of the wax's mean so the
   * lattice the particles rest as never shows; and their warmth, smoothed over a few cells (neighbours
   * differ by degrees, and drawn raw a stem glowed speckled, the speckles streaming up as it fed). Both
   * as bytes, ready for 3D textures: the share filled 0 to 255, the warmth 20 to 70 degrees as 0 to 255.
   *
   * Pure: no DOM.
   */

  /** The field's grid over the lamp: cells a hundredth of its height. */
  const FIELD = [40, 100, 40];
  /**
   * The field's grid over a tank of any shape: cells a hundredth of the lamp's height (`FIELD`), or in
   * a tank whose particles lie further apart, as much larger as they are, so each particle's ball spans
   * as many cells as in the lamp and the field costs as much a particle to make and to draw.
   */
  function dimsOf(p) {
      const cell = cellOf(p);
      return [Math.max(2, Math.round(p.width / cell)), Math.max(2, Math.round(1 / cell)), Math.max(2, Math.round(p.depth / cell))];
  }
  /**
   * A section's grid: one layer of cells across the middle of the tank's depth, so `fieldOf` on it is a
   * clean cut through the wax there (each particle within reach of the middle counted by its distance
   * to it, blobs apart, the warmth smoothed as it is in 3D).
   */
  function sectionDimsOf(p) {
      const [gx, gy] = dimsOf(p);
      return [gx, gy, 1];
  }
  const cellOf = (p) => p.cell || 0.01; // [Voyages] la lampe : grille 40 × 100 × 40 quelle que soit la définition ; les autres cuves, la leur
  const works = new WeakMap();
  /** How far each particle's ball reaches, in spacings. */
  const RADIUS = 2.2;
  function fieldOf(lamp, dims = FIELD) {
      if (lamp.wasm)
          return fieldWasm(lamp, dims); // [Voyages] le même champ, en wasm
      const [gx, gy, gz] = dims;
      const W = lamp.params.width, D = lamp.params.depth;
      const size = gx * gy * gz;
      const cell = [W / gx, 1 / gy, D / gz];
      const r = RADIUS * lamp.spacing;
      const rx = r / cell[0], ry = r / cell[1], rz = r / cell[2];
      let w = works.get(lamp);
      if (!w || w.dens.length !== size || w.order.length !== lamp.n) {
          w = {
              dens: new Float32Array(size),
              hot: new Float32Array(size),
              best: new Float32Array(size),
              bestHot: new Float32Array(size),
              seen: new Uint8Array(size),
              touched: new Int32Array(size),
              warm: new Float32Array(size),
              weight: new Float32Array(size),
              order: new Int32Array(lamp.n),
              deep: deepOf(lamp, cell, rx, ry, rz),
          };
          works.set(lamp, w);
      }
      const { dens, hot, best, bestHot, seen, touched, warm, weight, order } = w;
      best.fill(0);
      bestHot.fill(0);
      const { n, x, y, z, t, body } = lamp;
      for (let i = 0; i < n; i++)
          order[i] = i;
      order.sort((u, v) => body[u] - body[v]);
      // [Voyages] sans verre ni loupe, plein écran, une perle de quelques particules se dessine en petit
      // losange : les scènes sans lampe ne montrent que les gouttes d'au moins `perleMin` particules
      const perleMin = lamp.params.perleMin || 0;
      const taille = perleMin ? new Map() : null;
      if (taille)
          for (let i = 0; i < n; i++)
              taille.set(body[i], (taille.get(body[i]) ?? 0) + 1);
      let touchedCount = 0;
      const flush = () => {
          for (let c = 0; c < touchedCount; c++) {
              const at = touched[c];
              if (dens[at] > best[at]) {
                  best[at] = dens[at];
                  bestHot[at] = hot[at] / dens[at];
              }
              dens[at] = 0;
              hot[at] = 0;
              seen[at] = 0;
          }
          touchedCount = 0;
      };
      for (let o = 0; o < n; o++) {
          const i = order[o];
          if (o > 0 && body[i] !== body[order[o - 1]])
              flush();
          if (taille && taille.get(body[i]) < perleMin)
              continue;
          const X = x[i] / cell[0] - 0.5, Y = y[i] / cell[1] - 0.5, Z = z[i] / cell[2] - 0.5;
          const k0 = Math.max(0, Math.ceil(Z - rz)), k1 = Math.min(gz - 1, Math.floor(Z + rz));
          const j0 = Math.max(0, Math.ceil(Y - ry)), j1 = Math.min(gy - 1, Math.floor(Y + ry));
          const i0 = Math.max(0, Math.ceil(X - rx)), i1 = Math.min(gx - 1, Math.floor(X + rx));
          for (let k = k0; k <= k1; k++) {
              const dz = (k - Z) / rz;
              for (let j = j0; j <= j1; j++) {
                  const dy = (j - Y) / ry;
                  for (let ii = i0; ii <= i1; ii++) {
                      const dx = (ii - X) / rx;
                      const r2 = dx * dx + dy * dy + dz * dz;
                      if (r2 >= 1)
                          continue;
                      const f = (1 - r2) * (1 - r2) * (1 - r2);
                      const at = ii + gx * (j + gy * k);
                      if (!seen[at]) {
                          seen[at] = 1;
                          touched[touchedCount++] = at;
                      }
                      dens[at] += f;
                      hot[at] += f * t[i];
                  }
              }
          }
      }
      flush();
      const wax = new Uint8Array(size), heat = new Uint8Array(size);
      const full = 0.75 * w.deep;
      warm.fill(0);
      weight.fill(0);
      for (let a = 0; a < size; a++) {
          const share = Math.min(1, best[a] / full);
          wax[a] = Math.round(share * 255);
          if (best[a] > 1e-4) {
              warm[a] = bestHot[a] * share;
              weight[a] = share;
          }
      }
      blur(warm, dims, 2);
      blur(weight, dims, 2);
      for (let a = 0; a < size; a++) {
          const T = best[a] > 1e-4 && weight[a] > 1e-6 ? warm[a] / weight[a] : liquidAt(lamp.params, (Math.floor(a / gx) % gy + 0.5) / gy);
          heat[a] = Math.max(0, Math.min(255, Math.round(((T - 20) / 50) * 255)));
      }
      // [Voyages] la colonne : le plus plein le long de la profondeur, élargi d'une cellule de chaque côté ;
      // le rendu ne lance pas de rayon là où elle est vide (la plupart de l'écran dans les scènes sans verre).
      const plan = gx * gy, haut = new Uint8Array(plan), colonne = new Uint8Array(plan);
      for (let a = 0; a < size; a++) {
          const c = a % plan;
          if (wax[a] > haut[c])
              haut[c] = wax[a];
      }
      for (let j = 0; j < gy; j++)
          for (let i = 0; i < gx; i++) {
              let m = 0;
              for (let v = Math.max(0, j - 1); v <= Math.min(gy - 1, j + 1); v++)
                  for (let u = Math.max(0, i - 1); u <= Math.min(gx - 1, i + 1); u++)
                      m = Math.max(m, haut[u + gx * v]);
              colonne[i + gx * j] = m;
          }
      return { wax, heat, dims, colonne };
  }
  /** What a cell deep in wax gathers: a ball's weights over the lattice the wax rests as. */
  function deepOf(lamp, cell, rx, ry, rz) {
      const sp = lamp.spacing, cells = (sp * sp * sp) / (cell[0] * cell[1] * cell[2]);
      let sum = 0;
      const steps = 24;
      for (let a = 0; a < steps; a++)
          for (let b = 0; b < steps; b++)
              for (let c = 0; c < steps; c++) {
                  const dx = (2 * (a + 0.5)) / steps - 1, dy = (2 * (b + 0.5)) / steps - 1, dz = (2 * (c + 0.5)) / steps - 1;
                  const r2 = dx * dx + dy * dy + dz * dz;
                  if (r2 < 1)
                      sum += (1 - r2) ** 3;
              }
      // The ball's integral over its volume, in cells, divided by the cells a particle holds.
      return ((sum / (steps * steps * steps)) * 8 * rx * ry * rz) / cells;
  }
  /** A box blur of `r` cells each way along each axis in turn, in place. */
  function blur(field, [gx, gy, gz], r) {
      const line = new Float32Array(Math.max(gx, gy, gz));
      const pass = (count, stride, starts) => {
          for (const s0 of starts) {
              for (let k = 0; k < count; k++)
                  line[k] = field[s0 + k * stride];
              let sum = 0;
              for (let k = 0; k < Math.min(r, count); k++)
                  sum += line[k];
              for (let k = 0; k < count; k++) {
                  if (k + r < count)
                      sum += line[k + r];
                  if (k - r - 1 >= 0)
                      sum -= line[k - r - 1];
                  field[s0 + k * stride] = sum / (2 * r + 1);
              }
          }
      };
      const xs = [], ys = [], zs = [];
      for (let k = 0; k < gz; k++)
          for (let j = 0; j < gy; j++)
              xs.push(gx * (j + gy * k));
      for (let k = 0; k < gz; k++)
          for (let i = 0; i < gx; i++)
              ys.push(i + gx * gy * k);
      for (let j = 0; j < gy; j++)
          for (let i = 0; i < gx; i++)
              zs.push(i + gx * j);
      pass(gx, 1, xs);
      pass(gy, gx, ys);
      pass(gz, gx * gy, zs);
  }

    /* ───── loop.js (amont) ───── */
  /**
   * The lamp kept running: steps taken as real time passes (times `speed`), never more than a few at
   * once, so a slow machine runs the lamp slower rather than stutter; and every `EVERY` seconds of the
   * lamp's own time, what's drawn of it (its wax as a field, a cut through its middle, or its particles
   * as they are), handed on
   * with the lamp's time and how many of its seconds passed in each real one lately. Run in a worker
   * (worker.ts), or in the page where workers are refused (runner.ts).
   */



  /** How often what's drawn is sent, in the lamp's seconds. */
  const EVERY = 1 / 20;
  /** How many colours the blobs are drawn in: the pool's, then one for each blob in turn. */
  const BLOB_COLOURS = 48;
  /** What a view is sent as. */
  const kindOf = (view) => (view === "wax" ? "field" : view === "section" ? "section" : "particles");
  /** A tank's params. */
  const paramsOf = (mood) => MOODS[mood] || MOODS.leger;
  /** The particles of a lamp, to be drawn. */
  function particlesOf(lamp) {
      const { n, x, y, z, t, body } = lamp;
      const positions = new Float32Array(3 * n);
      const colour = new Uint8Array(n);
      const warmth = new Uint8Array(n);
      const counts = new Map();
      let pool = body[0], most = 0;
      for (let i = 0; i < n; i++) {
          const c = (counts.get(body[i]) ?? 0) + 1;
          counts.set(body[i], c);
          if (c > most) {
              most = c;
              pool = body[i];
          }
      }
      for (let i = 0; i < n; i++) {
          positions[3 * i] = x[i];
          positions[3 * i + 1] = y[i];
          positions[3 * i + 2] = z[i];
          colour[i] = body[i] === pool ? 0 : 1 + (body[i] % (BLOB_COLOURS - 1));
          warmth[i] = Math.max(0, Math.min(255, Math.round(((t[i] - 20) / 50) * 255)));
      }
      return { positions, colour, warmth };
  }
  /**
   * A loop: `send` gets each field; `later(fn, ms)` schedules its next turn (setTimeout in a worker);
   * `budget` is the most milliseconds a turn may step for before it lets the page (or the worker's
   * messages) in.
   */
  function loopOf(send, budget = 30) {
      let lamp = null;
      let speed = 1, running = true, stopped = false, scheduled = false;
      let view = "wax";
      let owed = 0, last = 0, next = 0, generation = 0;
      let touch = null, power = 1, mood = "leger", amb = null;
      const powered = () => {
          if (!lamp) return;
          const base = paramsOf(mood);
          lamp.params = power === 1 ? base : { ...base, heat: base.heat * power };
      };
      const recent = [];
      const post = () => {
          if (!lamp)
              return;
          const now = performance.now();
          recent.push([now, lamp.time]);
          while (recent.length > 2 && now - recent[0][0] > 3000)
              recent.shift();
          const [t0, s0] = recent[0];
          const said = { time: lamp.time, rate: now > t0 ? ((lamp.time - s0) * 1000) / (now - t0) : speed, mood, amb: amb ? [amb.I, amb.miroir, amb.chroma, amb.torsion] : null, coeur: lamp.wasm ? "wasm" : "js" };
          const kind = kindOf(view);
          if (kind === "particles")
              send({ kind, ...particlesOf(lamp), ...said });
          else if (kind === "section")
              send({ kind, ...fieldOf(lamp, sectionDimsOf(lamp.params)), ...said });
          else
              send({ kind, ...fieldOf(lamp, dimsOf(lamp.params)), ...said });
      };
      const turn = () => {
          scheduled = false;
          if (!lamp || stopped || !running)
              return;
          const now = performance.now();
          const dt = lamp.params.dt;
          owed += Math.min(0.25, ((now - last) / 1000) * speed);
          last = now;
          const start = performance.now();
          while (owed >= dt && performance.now() - start < budget) {
              if (touch) touchOn(lamp, touch, dt);
              if (amb) ambiance(amb, dt, touch, lamp.params);
              step(lamp);
              owed -= dt;
              if (lamp.time >= next) {
                  post();
                  next = lamp.time + EVERY;
              }
          }
          if (owed > 4 * dt)
              owed = 4 * dt;
          schedule(owed >= dt ? 0 : 4);
      };
      const schedule = (ms) => {
          if (scheduled || stopped)
              return;
          scheduled = true;
          setTimeout(turn, ms);
      };
      return {
          handle(message) {
              if (message.type === "start") {
                  const made = ++generation;
                  lamp = null; // [Voyages] la scène quittée s'arrête tout de suite
                  speed = message.speed;
                  running = message.running;
                  view = message.view;
                  mood = message.mood;
                  if (message.power !== undefined) power = Math.max(0, message.power);
                  const params = paramsOf(mood);
                  const fromWarm = (bytes) => unpackLamp(params, bytes);
                  const begin = (made2) => {
                      if (made !== generation || stopped)
                          return;
                      lamp = made2;
                      powered();
                      amb = lamp.params.forme === "psyche" ? ambianceOf(lamp.time) : null;
                      lamp.amb = amb;
                      recent.length = 0;
                      owed = 0;
                      last = performance.now();
                      next = lamp.time + EVERY;
                      post();
                      if (running)
                          schedule(0);
                  };
                  // A warm start, or (where it can't be read) a cold pool, which takes some minutes to warm.
                  if (message.warm)
                      unzip(message.warm).then((bytes) => begin(fromWarm(bytes)), () => begin(lampOf(params)));
                  else
                      begin(lampOf(params));
                  return;
              }
              if (message.speed !== undefined)
                  speed = Math.max(0, message.speed);
              if (message.power !== undefined) {
                  power = Math.max(0, message.power);
                  powered();
              }
              if (message.touch !== undefined)
                  touch = message.touch;
              if (message.view !== undefined && message.view !== view) {
                  // Drawn another way: what's drawn now, at once, whether it's running or not.
                  view = message.view;
                  post();
              }
              if (message.running !== undefined && message.running !== running) {
                  running = message.running;
                  last = performance.now();
                  recent.length = 0;
                  if (running)
                      schedule(0);
              }
          },
          stop() {
              stopped = true;
          },
      };
  }

    /* ───── warm.js (amont) ───── */
  /**
   * A lamp kept mid-run, for a page to start from rather than a cold pool that takes minutes to warm:
   * its particles' positions and warmth as 16-bit numbers and their blobs' labels, velocities left out
   * (the lamp starts still and is moving again within a second). About ten bytes a particle before it's
   * gzipped.
   *
   * Pure: no DOM (`unpack` needs a DecompressionStream, which browsers and Node both have).
   */

  const HEADER = 12;
  const HOTTEST = 80;
  const COOLEST = 20;
  /** A lamp as bytes. */
  function pack(lamp) {
      const { n } = lamp;
      const bytes = new Uint8Array(HEADER + n * 10);
      const view = new DataView(bytes.buffer);
      // The blobs' labels, made small: the first seen is 0, the next 1, and so on.
      const labels = new Map();
      for (let i = 0; i < n; i++)
          if (!labels.has(lamp.body[i]))
              labels.set(lamp.body[i], labels.size);
      view.setUint32(0, n, true);
      view.setFloat32(4, lamp.time, true);
      view.setUint32(8, labels.size, true);
      const W = lamp.params.width, D = lamp.params.depth;
      const u16 = (v) => Math.max(0, Math.min(65535, Math.round(v * 65535)));
      for (let i = 0; i < n; i++) {
          const at = HEADER + i * 10;
          view.setUint16(at, u16(lamp.x[i] / W), true);
          view.setUint16(at + 2, u16(lamp.y[i]), true);
          view.setUint16(at + 4, u16(lamp.z[i] / D), true);
          view.setUint16(at + 6, u16((lamp.t[i] - COOLEST) / (HOTTEST - COOLEST)), true);
          view.setUint16(at + 8, labels.get(lamp.body[i]), true);
      }
      return bytes;
  }
  /** A lamp from bytes `pack` wrote, run on these params. */
  function unpackLamp(params, bytes) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const n = view.getUint32(0, true);
      const lamp = lampOf(params, false);
      if (lamp.n !== n)
          throw new Error(`lava: a warm start of ${n} particles for a lamp of ${lamp.n}`);
      lamp.time = view.getFloat32(4, true);
      lamp.bodies = view.getUint32(8, true);
      const W = params.width, D = params.depth;
      for (let i = 0; i < n; i++) {
          const at = HEADER + i * 10;
          lamp.x[i] = (view.getUint16(at, true) / 65535) * W;
          lamp.y[i] = view.getUint16(at + 2, true) / 65535;
          lamp.z[i] = (view.getUint16(at + 4, true) / 65535) * D;
          lamp.t[i] = COOLEST + (view.getUint16(at + 6, true) / 65535) * (HOTTEST - COOLEST);
          lamp.body[i] = view.getUint16(at + 8, true);
      }
      return lamp;
  }
  async function unzip(base64) {
      const binary = atob(base64);
      const zipped = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++)
          zipped[i] = binary.charCodeAt(i);
      const stream = new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* ───── [Voyages] le cœur en WebAssembly ───── */
  /**
   * findPairs, step (sans relabel ni currentsAt, gardés ici) et fieldOf, portés en C (lave-sph.c) et
   * compilés en WebAssembly avec SIMD 128 bits. Mêmes calculs dans le même ordre, en double précision,
   * chaque écriture arrondie en simple comme dans un Float32Array : le résultat est celui du JS.
   * Chaque cuve a sa mémoire et son instance du module ; ses tableaux (x, y, z, vitesses, températures,
   * gouttes, paires, tampons du pas et du champ) sont des vues sur cette mémoire, que relabel, touchOn,
   * pack et particlesOf lisent et écrivent comme avant. Sans WebAssembly, sans SIMD, ou si le module
   * refuse de se compiler (ou de se compiler en synchrone, dans la page), tout reste en JS, inchangé.
   */
  /** Les entiers, puis les pointeurs, de la structure `Lamp` de lave-sph.c, dans son ordre. */
  const LAMP_HEAD = ["n", "count", "cap", "nx", "ny", "nz", "cells", "ncoils", "steps", "floorOn", "pad0", "pad1"];
  const SCRATCH = ["rho", "near", "tw", "ts", "heat", "wv", "sx", "sy", "sz", "px", "py", "pz", "mx", "my", "mz", "nX", "nY", "nZ", "fX", "fY", "fZ", "cuX", "cuY", "cuZ"];
  const LAMP_PTRS = [
      ...["x", "y", "z", "vx", "vy", "vz", "t", "full"].map((k) => [k, Float32Array, "n"]),
      ["body", Int32Array, "n"], ["floored", Uint8Array, "n"],
      ["start", Int32Array, "cells2"], ["order", Int32Array, "n"], ["cellOf", Int32Array, "n"], ["fill", Int32Array, "cells"],
      ["a", Int32Array, "cap"], ["b", Int32Array, "cap"], ["q", Float32Array, "cap"],
      ...SCRATCH.map((k) => [k, Float32Array, "n4"]),
      ...["flRho", "flNear", "flUp", "flUp2"].map((k) => [k, Float32Array, "bins"]),
      ["coils", Float64Array, "coils"],
      ...["dens", "hot", "best", "bestHot", "warm", "weight"].map((k) => [k, Float32Array, "size4"]),
      ["line", Float32Array, "size4"],
      ["wax", Uint8Array, "size"], ["heatB", Uint8Array, "size"], ["haut", Uint8Array, "plan"], ["colonne", Uint8Array, "plan"],
      ["ford", Int32Array, "n"], ["ftmp", Int32Array, "n"],
  ];
  const LAMP_INTS = LAMP_HEAD.length + LAMP_PTRS.length;
  /** Les paramètres du pas, dans l'ordre de la structure `Params` de lave-sph.c. */
  const PARAMS = 38;
  const WASM = (() => {
      try {
          if (!wasm || typeof WebAssembly !== "object" || typeof atob !== "function")
              return null;
          // le plus petit module SIMD : une fonction qui rend v128.const 0
          const simd = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 22, 1, 20, 0, 253, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11]);
          if (!WebAssembly.validate(simd))
              return null;
          const binary = atob(wasm), bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++)
              bytes[i] = binary.charCodeAt(i);
          const module = new WebAssembly.Module(bytes);
          const memory = new WebAssembly.Memory({ initial: 2 });
          const probe = new WebAssembly.Instance(module, { env: { memory } }).exports;
          if (probe.tailles() !== LAMP_INTS * 4 * 1000 + PARAMS * 8)
              return null; // le module et ce fichier ne décrivent pas la même cuve
          return module;
      }
      catch (e) {
          return null;
      }
  })();
  /** Les tableaux d'une cuve dans une mémoire neuve : les paires en dernier, seules à pouvoir grandir. */
  function enWasm(lamp) {
      const p = lamp.params, r = lamp.reach, n = lamp.n;
      const nx = Math.ceil(p.width / r) + 1, ny = Math.ceil(1 / r) + 1, nz = Math.ceil(p.depth / r) + 1;
      const [gx, gy, gz] = dimsOf(p);
      const lengths = { n, n4: n + 4, cells: nx * ny * nz, cells2: nx * ny * nz + 2, cap: n * 32, bins: BINS + 2, coils: 16, size: gx * gy * gz, size4: gx * gy * gz + 4, plan: gx * gy };
      const memory = new WebAssembly.Memory({ initial: 2 });
      const exports = new WebAssembly.Instance(WASM, { env: { memory } }).exports;
      const up = (v) => (v + 15) & ~15;
      let at = up(exports.__heap_base.value);
      const lampPtr = at;
      at = up(at + LAMP_INTS * 4);
      const paramsPtr = at;
      at = up(at + PARAMS * 8);
      const offsets = {};
      for (const [k, T, len] of LAMP_PTRS)
          if (k !== "a" && k !== "b" && k !== "q") {
              offsets[k] = at;
              at = up(at + lengths[len] * T.BYTES_PER_ELEMENT);
          }
      const w = { exports, memory, lampPtr, paramsPtr, offsets, lengths, pairsAt: at, gx, gy, gz, deeps: new Map(), views: {} };
      w.size = (cap) => w.pairsAt + 3 * up(cap * 4);
      memory.grow(Math.ceil(w.size(lengths.cap) / 65536) - memory.buffer.byteLength / 65536);
      const keep = { x: lamp.x, y: lamp.y, z: lamp.z, t: lamp.t };
      lamp.wasm = w;
      bindWasm(lamp);
      for (const k in keep)
          lamp[k].set(keep[k]);
      const I = new Int32Array(memory.buffer, lampPtr, LAMP_HEAD.length);
      I.set([n, 0, lengths.cap, nx, ny, nz, lengths.cells, 0, 0, p.wet > 0 ? 1 : 0, 0, 0]);
  }
  /** Les vues sur la mémoire (à refaire quand elle grandit) et les pointeurs de la structure. */
  function bindWasm(lamp) {
      const w = lamp.wasm, buf = w.memory.buffer, L = w.lengths, up = (v) => (v + 15) & ~15;
      w.offsets.a = w.pairsAt;
      w.offsets.b = w.pairsAt + up(L.cap * 4);
      w.offsets.q = w.pairsAt + 2 * up(L.cap * 4);
      const ptrs = new Int32Array(buf, w.lampPtr + LAMP_HEAD.length * 4, LAMP_PTRS.length);
      LAMP_PTRS.forEach(([k, T, len], i) => {
          w.views[k] = new T(buf, w.offsets[k], L[len]);
          ptrs[i] = w.offsets[k];
      });
      new Int32Array(buf, w.lampPtr, LAMP_HEAD.length)[2] = L.cap;
      w.P = new Float64Array(buf, w.paramsPtr, PARAMS);
      w.I = new Int32Array(buf, w.lampPtr, LAMP_HEAD.length);
      const v = w.views;
      for (const k of ["x", "y", "z", "vx", "vy", "vz", "t", "full", "body", "floored"])
          lamp[k] = v[k];
      const s = scratches.get(lamp);
      if (s) {
          for (const k of ["start", "order", "cellOf", "a", "b", "q"])
              s[k] = v[k];
          for (const k of SCRATCH)
              s.f[k] = v[k];
      }
  }
  /** Le brouillon d'une cuve en wasm : celui du JS, ses tableaux du pas pris dans la mémoire du module. */
  function scratchWasm(lamp) {
      const w = lamp.wasm, v = w.views, n = lamp.n;
      const f = {};
      for (const k of SCRATCH)
          f[k] = v[k];
      const s = {
          nx: w.I[3], ny: w.I[4], nz: w.I[5],
          start: v.start, order: v.order, cellOf: v.cellOf, a: v.a, b: v.b, q: v.q,
          count: 0,
          parent: new Int32Array(n),
          near2: new Int32Array(n),
          around: new Float32Array(n),
          part: new Int32Array(n),
          owner: new Int32Array(n),
          hops: new Uint8Array(n),
          floor: lamp.params.wet > 0 ? floorOf(lamp.spacing, lamp.reach) : null,
          f,
      };
      if (s.floor) {
          v.flRho.set(s.floor.rho);
          v.flNear.set(s.floor.near);
          v.flUp.set(s.floor.up);
          v.flUp2.set(s.floor.up2);
      }
      return s;
  }
  /** findPairs, en JS ou en wasm ; en wasm, la mémoire grandit si les paires débordent. */
  function pairsOf(lamp, s) {
      if (!lamp.wasm)
          return findPairs(lamp, s);
      const w = lamp.wasm;
      let count = w.exports.paires(w.lampPtr, lamp.reach);
      if (count > w.lengths.cap) {
          const cap = Math.ceil(count * 1.5);
          const need = Math.ceil(w.size(cap) / 65536) - w.memory.buffer.byteLength / 65536;
          if (need > 0)
              w.memory.grow(need);
          w.lengths.cap = cap;
          bindWasm(lamp);
          count = w.exports.paires(w.lampPtr, lamp.reach);
      }
      s.count = count;
  }
  /** step, en wasm : les paires, relabel et les courants ici, le reste dans le module. */
  function stepWasm(lamp) {
      const p = lamp.params, w = lamp.wasm, s = scratchOf(lamp);
      pairsOf(lamp, s);
      if (lamp.steps % 6 === 0)
          relabel(lamp, 6 * p.dt);
      const flow = p.currents > 0;
      if (flow && lamp.steps % 4 === 0) {
          const { n, x, y, z } = lamp, { cuX, cuY, cuZ } = s.f;
          for (let i = 0; i < n; i++) {
              const u = currentsAt(p, x[i], y[i], z[i], lamp.time, lamp.amb);
              cuX[i] = u[0];
              cuY[i] = u[1];
              cuZ[i] = u[2];
          }
      }
      const coils = p.derive ? coilsAt(p, lamp.time) : p.coils || [];
      w.views.coils.set(coils.slice(0, 16));
      w.I[7] = Math.min(16, coils.length);
      const boule = p.forme === "boule", C = p.centre || [0, 0, 0];
      w.P.set([lamp.reach, lamp.rest, lamp.flat, lamp.spacing, p.dt, p.width, p.depth, p.slide, p.tension, p.share, p.cool, p.skinCool, p.warm, p.cold, p.heat, p.hottest,
          p.coilHeight, p.coil, p.crossover, p.spread, p.most, p.lift, p.settle, p.drag, p.skinDrag, p.viscosity, p.stiff, p.near, s.floor ? s.floor.bin : 0,
          boule ? 1 : 0, C[0], C[1], C[2], p.coeur || 0, p.coquille || 0, p.rappel || 0, p.froid || 1, flow ? 1 : 0]);
      w.exports.pas(w.lampPtr, w.paramsPtr);
      lamp.time += p.dt;
      lamp.steps++;
  }
  /** fieldOf, en wasm : les mêmes octets ; deepOf reste ici. */
  function fieldWasm(lamp, dims) {
      const [gx, gy, gz] = dims, w = lamp.wasm, p = lamp.params;
      if (gx * gy * gz > w.lengths.size || gx * gy > w.lengths.plan)
          throw new Error("lava: a field larger than the tank's");
      const r = RADIUS * lamp.spacing, cell = [p.width / gx, 1 / gy, p.depth / gz];
      const key = dims.join(",");
      if (!w.deeps.has(key))
          w.deeps.set(key, deepOf(lamp, cell, r / cell[0], r / cell[1], r / cell[2]));
      w.exports.champ(w.lampPtr, gx, gy, gz, p.width, p.depth, r, w.deeps.get(key), p.perleMin || 0, p.warm, p.cold);
      const size = gx * gy * gz, v = w.views;
      return { wax: v.wax.slice(0, size), heat: v.heatB.slice(0, size), dims, colonne: v.colonne.slice(0, gx * gy) };
  }

  /* ───── [Voyages] le doigt ───── */
  /**
   * Le doigt posé sur le verre agit sur la cire qu'il couvre, sur toute la profondeur mais surtout
   * devant : « remuer » entraîne la cire vers la vitesse du doigt (un brassage visqueux, amorti par la
   * traînée du liquide) ; « chauffer » et « refroidir » changent sa température de quelques degrés par
   * seconde, ce qui la rend plus légère ou plus lourde que le liquide. Unités de la cuve (hauteur 1).
   */
  function touchOn(lamp, touch, dt) {
      const { n, x, y, z, vx, vy, t } = lamp;
      const D = lamp.params.depth, r2 = touch.r * touch.r;
      // [Voyages] le doigt peut porter les points intermédiaires reçus depuis la dernière image (touch.chemin : x, y, x, y…) :
      // l'effet se répartit le long du tracé, à force totale égale, au lieu de sauter d'un bout à l'autre quand le doigt va vite
      const ch = touch.chemin, np = ch && ch.length ? ch.length / 2 + 1 : 1, w = 1 / np;
      const k = Math.min(1, touch.k * dt) * w;
      for (let q = 0; q < np; q++) {
          const tx = q < np - 1 ? ch[2 * q] : touch.x, ty = q < np - 1 ? ch[2 * q + 1] : touch.y;
          for (let i = 0; i < n; i++) {
              const dx = x[i] - tx, dy = y[i] - ty;
              const d2 = dx * dx + dy * dy;
              if (d2 >= r2)
                  continue;
              const f = (1 - d2 / r2) * (0.45 + 0.55 * z[i] / D);
              if (touch.mode === "remuer") {
                  vx[i] += (touch.vx - vx[i]) * k * f;
                  vy[i] += (touch.vy - vy[i]) * k * f;
                  // [Voyages] scènes sans verre : la cire touchée est aussi tirée vers le doigt (un ressort amorti),
                  // elle le suit et étire un col derrière elle
                  if (touch.tire) {
                      vx[i] -= dx * touch.tire * f * dt * w;
                      vy[i] -= dy * touch.tire * f * dt * w;
                  }
              }
              else if (touch.mode === "chauffer")
                  t[i] = Math.min(lamp.params.hottest + 6, t[i] + 14 * f * dt * w);
              else if (touch.mode === "refroidir")
                  t[i] = Math.max(22, t[i] - 14 * f * dt * w);
          }
      }
  }

  /* ───── [Voyages] l'ambiance de la scène psyché ───── */
  /**
   * Un voyage lent : calme, montée, pleine lumière, retour (une respiration d'environ 200 s, et deux plus
   * courtes qui ne retombent jamais en même temps). I : intensité ; miroir : reflets en trois (au plus fort) ;
   * chroma : la teinte qui dérive sans jamais revenir en arrière ; torsion : la spirale du fond. Le doigt
   * ajoute de l'élan (plus intense) et du tournoiement (dans le sens du geste), qui s'éteignent en douceur.
   */
  function ambianceOf(time) {
      const a = { t: time - 30, I: 0.3, miroir: 0, chroma: 0.12, torsion: 0, phase: 0, spin: 0, elan: 0 };
      ambiance(a, 0, null, null);
      return a;
  }
  function ambiance(a, dt, touch, p) {
      a.t += dt;
      const t = a.t, tau = 2 * Math.PI;
      a.spin *= Math.exp(-dt * 0.35);
      a.elan *= Math.exp(-dt * 0.18);
      if (touch && p) {
          const dx = touch.x - p.centre[0], dy = touch.y - p.centre[1];
          a.spin = Math.max(-0.9, Math.min(0.9, a.spin + (dx * touch.vy - dy * touch.vx) * 6 * dt));
          a.elan = Math.min(0.5, a.elan + Math.hypot(touch.vx, touch.vy) * 0.5 * dt);
      }
      const long = 0.5 - 0.5 * Math.cos((tau * t) / 200), mid = 0.5 + 0.5 * Math.sin((tau * t) / 87 + 0.8);
      const souffle = 0.5 + 0.5 * Math.sin((tau * t) / 141 + 2.1) * Math.sin((tau * t) / 53);
      a.I = Math.max(0.05, Math.min(1, 0.08 + 0.55 * long + 0.2 * mid + 0.15 * souffle + a.elan));
      const m = Math.max(0, Math.min(1, (long - 0.5) / 0.4));
      a.miroir = Math.max(0, Math.min(1, m * m * (3 - 2 * m) * (0.6 + 0.4 * mid) + 0.5 * a.elan));
      a.chroma += dt * (0.007 + 0.018 * a.I);
      a.torsion = Math.sin(t * 0.095) * (0.3 + 0.7 * a.I) + 0.55 * a.spin;
      a.phase += dt * 0.05 * (0.5 + a.I);
  }

  return { MOODS, EVERY, kindOf, paramsOf, loopOf, spacingOf, liquidAt, lampOf, step, pack, fieldOf, dimsOf }; // [Voyages] lampOf, step, pack, fieldOf : pour fabriquer les états chauds
}
