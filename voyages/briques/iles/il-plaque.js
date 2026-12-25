/* Les Îles de la casserole · la plaque qui passe sur un point chaud (modèle simplifié, sans DOM ni dessin).
   Le point chaud est fixe au point (0, 0) du monde ; la plaque se déplace. Tout ce qui est déposé est gardé dans le repère
   de la PLAQUE : le transport est donc exact, sans étalement. Unités : km pour les positions, m pour les hauteurs,
   Ma (millions d'années) pour le temps. Ce que le modèle fait :
   - la source fournit un volume de lave ; un volcan reste alimenté tant qu'il n'est pas trop loin de la source
     (puis son conduit se rompt et un autre s'ouvre à l'aplomb) ;
   - l'édifice se construit en bouclier (bras de rift compris), à volume exactement compté ;
   - son poids l'enfonce peu à peu ; le plancher est bombé autour du point chaud et redescend en s'éloignant ;
   - au-dessus de l'eau, l'érosion retire de la matière (une part se redépose au large, le reste est compté comme perdu) ;
   - en mer chaude, le corail monte vers la surface sur les hauts-fonds : franges, barrières puis atolls.
   Ce n'est pas un calcul du manteau ni de la tectonique. Tout est rejouable : mêmes consignes, même archipel. */
(typeof window !== 'undefined' ? window.IL : globalThis.IL).module('plaque', function (IL) {
  'use strict';
  const N = IL.noyau;
  const C = 1.5;                 // km par cellule
  const P = 768;                 // grille de la plaque
  const DT = 0.02;               // Ma par pas
  const FOND = -4800, BOMBE = 1200, L_BOMBE = 170;
  const Q0 = 44000;              // km³ par Ma, débit ordinaire de la source
  const PENTE = 0.155, HMAX = 11.2, PROFIL = 1.45;   // hauteur / rayon ; épaisseur maximale (km) ; volume = PROFIL R² H
  const TAU_ENF = 0.8, PART_ENF = 0.43;      // enfoncement sous le poids
  const AFF_AGE = 520, AFF_MAX = 2900;       // la plaque qui refroidit continue de s'affaisser (m par Ma, puis borne)
  const TAU_ERO = 2.4;                        // érosion diffuse au-dessus de l'eau
  const K_RIV = 0.085;                        // incision des rivières (loi en puissance du débit)
  const PLUIE = 9, PLUIE_BAS = 600, PLUIE_HAUT = 1800;   // usure accrue des hauts sommets éteints
  const CRETE = 3600;                         // au-delà (m), la plaque plie davantage sous le poids
  const CORAIL = 1400;                        // m par Ma

  const TABLES = {};              // cuites une fois par graine
  function creer(o) {
    o = o || {};
    const graine = o.graine || 7;
    const br = N.bruit(graine), br2 = N.bruit(graine + 11);
    const NB = P * P;
    const roche = new Float32Array(NB), enf = new Float32Array(NB), sable = new Float32Array(NB), recif = new Float32Array(NB), ne = new Float32Array(NB);
    const marque = new Uint8Array(NB), qui = new Uint16Array(NB);
    const zAlt = new Float32Array(NB), aire = new Float32Array(NB), charge = new Float32Array(NB);
    let actives = new Int32Array(4096), nbActives = 0;
    const activer = (k) => { if (marque[k]) return; marque[k] = 1; if (nbActives === actives.length) { const a = new Int32Array(nbActives * 2); a.set(actives); actives = a; } actives[nbActives++] = k; };
    let tampon = new Float32Array(200000), idx = new Int32Array(200000);

    const m = {
      cote: C, dt: DT, graine,
      k: 0,                      // nombre de pas
      dx: 0, dz: 0,              // déplacement cumulé de la plaque (km) ; z vers le sud
      ox: -P * C / 2, oz: -P * C / 2,   // position (repère plaque) de la cellule (0,0)
      vx: 0, vz: 0,              // vitesse de la plaque, km/Ma
      q: 1, variable: 0, chaud: true,    // débit (×), irrégularité de la source, mer chaude (corail)
      volcans: [], actif: null,
      trace: [],                 // positions de la source vues de la plaque : [px, pz, t]
      bilan: { source: 0, erode: 0, redepose: 0, corail: 0 },     // km³
      version: 0
    };
    Object.defineProperty(m, 't', { get: () => m.k * DT });
    let suivant = 0;             // numéro du prochain volcan

    /* houle du plancher cuite en table (pliée en miroir pour paver la plaque sans couture) */
    const T = 512, cuites = TABLES[graine], tables = cuites || (TABLES[graine] = [0, 1, 2, 3].map(() => new Float32Array(T * T))), [houleT, bordT, finT, grainT] = tables;
    if (!cuites) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const px = i * C, pz = j * C;
      houleT[j * T + i] = (br.fbm(px / 38 + 40, pz / 38 + 40, 4) - 0.5) * 700 + (br2.fbm(px / 9, pz / 9, 3) - 0.5) * 160;
      bordT[j * T + i] = br.fbm(px / 20, pz / 20, 4);
      finT[j * T + i] = br2(px / 6, pz / 6);
      grainT[j * T + i] = br2(px / 4.5 + 3, pz / 4.5 + 7);
    }
    const lire = (tab, px, pz) => {
      let u = px / C, v = pz / C; u -= Math.floor(u / 1022) * 1022; v -= Math.floor(v / 1022) * 1022;
      if (u > 511) u = 1022 - u; if (v > 511) v = 1022 - v;
      const i = Math.min(T - 2, u | 0), j = Math.min(T - 2, v | 0), a = u - i, b = v - j, k = j * T + i;
      return (tab[k] * (1 - a) + tab[k + 1] * a) * (1 - b) + (tab[k + T] * (1 - a) + tab[k + T + 1] * a) * b;
    };
    const houle = (px, pz) => lire(houleT, px, pz);
    const bombe = (wx, wz) => BOMBE * Math.exp(-(wx * wx + wz * wz) / (2 * L_BOMBE * L_BOMBE));
    m.plancher = (px, pz, wx, wz) => FOND + houle(px, pz) + bombe(wx, wz);
    const altDe = (k, px, pz) => m.plancher(px, pz, px + m.dx, pz + m.dz) - enf[k] + roche[k] + sable[k] + recif[k];
    m.altitudePlaque = (px, pz) => {
      const i = Math.round((px - m.ox) / C), j = Math.round((pz - m.oz) / C);
      if (i < 0 || j < 0 || i >= P || j >= P) return m.plancher(px, pz, px + m.dx, pz + m.dz);
      return altDe(j * P + i, px, pz);
    };

    function nouveauVolcan(hx, hz) {
      const v2 = Math.hypot(m.vx, m.vz), perp = v2 > 1 ? [-m.vz / v2, m.vx / v2] : [1, 0];
      const id = suivant++, alea = N.alea(graine * 1009 + id * 7919 + 5);
      /* les volcans naissent tantôt d'un côté, tantôt de l'autre de la trace */
      const ecart = v2 > 1 ? (id & 1 ? 1 : -1) * (4 + 8 * alea()) : 0;
      const bras = [alea() * 6.283, 0, 0];
      bras[1] = bras[0] + 1.7 + alea() * 0.9; bras[2] = bras[1] + 1.8 + alea() * 0.9;
      const v = { id, px: hx + perp[0] * ecart, pz: hz + perp[1] * ecart, V: 0, t0: m.t, t1: m.t, sommet: FOND, bras, portee: 112 + alea() * 14, vigueur: 0.88 + alea() * 0.26, forme: alea() * 90 };
      m.volcans.push(v); if (m.volcans.length > 80) m.volcans.shift();
      return v;
    }
    /* rayon (km) et épaisseur (km) du bouclier de volume V (km³) : V ≈ 0,8 R² H */
    function forme(V) { let R = Math.cbrt(V / (PROFIL * PENTE)), H = PENTE * R; if (H > HMAX) { H = HMAX; R = Math.sqrt(V / (PROFIL * H)); } return [R, H]; }

    /* pose un volume exact (km³) dans le disque donné : f(px, pz) donne l'épaisseur relative */
    function poser(v, cx, cz, rmax, dV, f) {
      const n = Math.ceil(rmax / C), ci = Math.round((cx - m.ox) / C), cj = Math.round((cz - m.oz) / C);
      let nb = 0, somme = 0;
      for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
        if (i < 0 || j < 0 || i >= P || j >= P || nb === idx.length) continue;
        const e = f(m.ox + i * C, m.oz + j * C);
        if (e > 0) { tampon[nb] = e; idx[nb] = j * P + i; somme += e; nb++; }
      }
      if (!somme) return;
      const facteur = dV / (somme * C * C) * 1000;        // m par unité : le volume ajouté est exactement dV
      const an = m.t;
      for (let q = 0; q < nb; q++) {
        const k = idx[q], e = tampon[q] * facteur;
        roche[k] += e; activer(k);
        if (e > 6) { ne[k] = an; qui[k] = v.id; }
      }
      m.bilan.source += dV;
    }
    /* le profil d'un bouclier : large sommet, flancs doux, pied qui s'éteint */
    const profil = (s) => { const q = 1 - s * Math.sqrt(s) * Math.sqrt(Math.sqrt(s)); return q * Math.sqrt(Math.sqrt(q)); };
    function deposer(v, dV) {
      const [r0, h0] = forme(Math.max(1, v.V)), [r1, h1] = forme(v.V + dV), ancien = v.V;
      v.V += dV; v.t1 = m.t;
      const t = m.t * 3.1, decX = v.forme * 11.3, decZ = v.forme * 5.7;
      /* le bouclier : bras de rift, côte découpée, coulées inégales */
      poser(v, v.px, v.pz, r1 * 1.75, dV * 0.93, (px, pz) => {
        const X = px - v.px, Z = pz - v.pz, d = Math.sqrt(X * X + Z * Z);
        if (d > r1 * 1.75) return 0;
        let rift = 0;
        if (d > 0.5) for (const b of v.bras) { const c = (X * Math.cos(b) + Z * Math.sin(b)) / d; if (c > 0) { const c2 = c * c, c8 = c2 * c2 * c2 * c2; rift = Math.max(rift, c8 * c2); } }
        const etire = 0.80 + 0.50 * rift + (lire(bordT, X + decX + 300, Z + decZ + 300) - 0.5) * 0.85 + (lire(finT, X + decX, Z + decZ) - 0.5) * 0.14;
        const s0 = d / (r0 * etire), s1 = d / (r1 * etire);
        if (s1 >= 1) return 0;
        const dep = h1 * profil(s1) - (ancien > 1 && s0 < 1 ? h0 * profil(s0) : 0);
        return dep <= 0 ? 0 : dep * (0.55 + 0.9 * lire(grainT, px + t * 37, pz - t * 19));
      });
      /* les éruptions de flanc : des centres dispersés le long des rifts, tirés au sort (toujours les mêmes) */
      const alea = N.alea(graine * 101 + m.k * 2654435 + 17);
      const bras = v.bras[(alea() * 3) | 0] + (alea() - 0.5) * 0.3, loin = r1 * (0.15 + 0.55 * alea());
      const ex = v.px + Math.cos(bras) * loin, ez = v.pz + Math.sin(bras) * loin, rc = 4 + 6 * alea();
      poser(v, ex, ez, rc * 1.4, dV * 0.07, (px, pz) => { const s = Math.hypot(px - ex, pz - ez) / (rc * (0.7 + 0.7 * lire(finT, px, pz))); return s < 1 ? Math.pow(1 - s, 1.3) : 0; });
    }

    /* où la pluie creuse : des vallées qui rayonnent depuis le sommet du volcan qui a bâti la roche */
    function faiblesse(k, px, pz) {
      const premier = m.volcans[0]; if (!premier) return 1;
      const v = m.volcans[qui[k] - premier.id]; if (!v) return 1;
      const X = px - v.px, Z = pz - v.pz, d = Math.hypot(X, Z) + 0.01, w = (br(px / 9 + 5, pz / 9) - 0.5) * 1.3;
      const c = X / d, s = Z / d;
      const n = br((c - s * w * 0.35) * 5.2 + v.forme, (s + c * w * 0.35) * 5.2 + d / 90);
      const r = 1 - Math.abs(2 * n - 1), r2 = r * r;
      return 0.12 + 3.4 * r2 * r2;
    }

    /* les rivières : l'eau descend de maille en maille, creuse selon son débit et sa pente, et dépose à la mer */
    function rivieres(dt) {
      const terres = [];
      for (let q = 0; q < nbActives; q++) {
        const k = actives[q], i = k % P, j = (k / P) | 0;
        if (i < 2 || j < 2 || i >= P - 2 || j >= P - 2 || roche[k] < 200) continue;
        const z = altDe(k, m.ox + i * C, m.oz + j * C);
        zAlt[k] = z;
        if (z > 0) { terres.push(k); aire[k] = 1; charge[k] = 0; }
      }
      terres.sort((a, b) => zAlt[b] - zAlt[a] || a - b);
      const voisins = [-P - 1, -P, -P + 1, -1, 1, P - 1, P, P + 1], c2km = C * C / 1000;
      for (const k of terres) {
        let bas = -1, pente = 0, zb = 0;
        for (let n = 0; n < 8; n++) {
          const kk = k + voisins[n], i = kk % P, j = (kk / P) | 0;
          const z = zAlt[kk] > 0 && aire[kk] > 0 ? zAlt[kk] : altDe(kk, m.ox + i * C, m.oz + j * C);
          const p = (zAlt[k] - z) / (n === 1 || n === 3 || n === 4 || n === 6 ? 1 : 1.414);
          if (p > pente) { pente = p; bas = kk; zb = z; }
        }
        if (bas < 0) continue;                     // cuvette : l'eau s'y arrête
        const px = m.ox + (k % P) * C, pz = m.oz + ((k / P) | 0) * C;
        const ret = Math.min(roche[k], 0.7 * (zAlt[k] - zb), K_RIV * (dt / 0.1) * Math.sqrt(aire[k]) * pente * faiblesse(k, px, pz));
        if (ret > 0) { roche[k] -= ret; charge[k] += ret; m.bilan.erode += ret * c2km; }
        if (zb > 0 && aire[bas] > 0) { aire[bas] += aire[k]; charge[bas] += charge[k]; }
        else if (charge[k] > 0) {
          /* l'embouchure : une part des sédiments s'étale au large, le reste est emporté (compté comme perdu) */
          const dep = charge[k] * 0.45, angle = br(px / 3 + m.k * 0.37, pz / 3) * 6.283;
          for (let e = 0; e < 3; e++) {
            const loin = 1 + e * 1.4, a = angle + e * 2.1;
            const i = (bas % P) + Math.round(Math.cos(a) * loin * (e ? 1 : 0)), j = ((bas / P) | 0) + Math.round(Math.sin(a) * loin * (e ? 1 : 0));
            const kk = j * P + i, d = altDe(kk, m.ox + i * C, m.oz + j * C) < -2 ? kk : bas;
            sable[d] += dep / 3; activer(d); m.bilan.redepose += dep / 3 * c2km;
          }
        }
      }
      for (const k of terres) aire[k] = 0;
    }

    function vieillir() {
      const aEnf = 1 - Math.exp(-DT / TAU_ENF), eroK = DT / TAU_ERO, t = m.t, c2km = C * C / 1000;
      let garde = 0;
      for (let q = 0; q < nbActives; q++) {
        const k = actives[q], i = k % P, j = (k / P) | 0;
        if (roche[k] + sable[k] + recif[k] < 0.5) { marque[k] = 0; enf[k] = roche[k] = sable[k] = recif[k] = ne[k] = qui[k] = 0; continue; }
        actives[garde++] = k;
        /* sous un empilement très épais, la plaque plie davantage : la montagne ne peut pas monter sans fin */
        const porte = PART_ENF * roche[k] + Math.min(AFF_MAX, AFF_AGE * Math.max(0, t - ne[k] - 1.2));
        const creux = roche[k] > 5000 && enf[k] > porte;
        if (!creux) enf[k] += (porte - enf[k]) * aEnf;
        if (roche[k] > 5000) {
          /* ce qui dépasserait la limite s'enfonce tout de suite, et ne remonte pas */
          const trop = m.plancher(m.ox + i * C, m.oz + j * C, m.ox + i * C + m.dx, m.oz + j * C + m.dz) + roche[k] + sable[k] + recif[k] - CRETE;
          if (trop > enf[k]) enf[k] = trop;
        }
        if (enf[k] < 0) enf[k] = 0;
        if (roche[k] < 200) continue;
        const px = m.ox + i * C, pz = m.oz + j * C;
        let alt = altDe(k, px, pz);
        if (alt > -25) {
          /* les hauts sommets arrêtent les nuages : il y pleut davantage, et ils s'usent plus vite (dès que le volcan s'est tu) */
          const pluie = alt > PLUIE_BAS ? 1 + PLUIE * N.doux(PLUIE_BAS, PLUIE_HAUT, alt) * N.doux(0.4, 1.4, t - ne[k]) : 1;
          const ret = Math.min(roche[k], Math.max(0, alt + 25) * Math.min(1, eroK * pluie * faiblesse(k, px, pz)) + (alt < 40 ? 5.6 : 0));
          if (ret > 0) {
            roche[k] -= ret; alt -= ret; m.bilan.erode += ret * c2km;
            const a = br(px / 7, pz / 7) * 12.57, d = 2 + 4 * br2(px / 3 + m.k, pz / 3);
            const ii = i + Math.round(Math.cos(a) * d), jj = j + Math.round(Math.sin(a) * d);
            if (ii > 0 && jj > 0 && ii < P - 1 && jj < P - 1) {
              const kk = jj * P + ii;
              if (altDe(kk, m.ox + ii * C, m.oz + jj * C) < -30) { const dep = ret * 0.45; sable[kk] += dep; activer(kk); m.bilan.redepose += dep * c2km; }
            }
          }
        }
        if (m.chaud && alt < -1 && alt > -90 && t - ne[k] > 0.25) {
          /* le corail pousse vite face au large, lentement derrière : un lagon se creuse */
          let bord = false;
          if (i > 4 && j > 4 && i < P - 5 && j < P - 5) {
            const ici = roche[k] - enf[k] - 150;
            for (const kk of [k - 3, k + 3, k - 3 * P, k + 3 * P, k - 2 - 2 * P, k + 2 - 2 * P, k - 2 + 2 * P, k + 2 + 2 * P]) if (roche[kk] - enf[kk] < ici) { bord = true; break; }
            if (bord && br2(px / 6.5 + 4, pz / 6.5) < 0.38) bord = false;       // des passes dans la barrière
          }
          const g = Math.min(CORAIL * DT * (bord ? 1 : 0.16), (bord ? -1.5 : -16) - alt);
          if (g > 0) { recif[k] += g; m.bilan.corail += g * c2km; }
        }
      }
      nbActives = garde;
    }

    /* la grille de la plaque suit la source : ce qui est parti très loin est oublié */
    function recentrer() {
      const hx = -m.dx, hz = -m.dz, cx = m.ox + P * C / 2, cz = m.oz + P * C / 2;
      if (Math.abs(hx - cx) < 180 && Math.abs(hz - cz) < 180) return;
      const si = Math.round((hx - cx) / C), sj = Math.round((hz - cz) / C);
      for (const t of [roche, enf, sable, recif, ne, qui]) {
        const a = t.slice(); t.fill(0);
        for (let j = 0; j < P; j++) { const jj = j + sj; if (jj < 0 || jj >= P) continue; const i0 = Math.max(0, -si), i1 = Math.min(P, P - si); if (i1 > i0) t.set(a.subarray(jj * P + i0 + si, jj * P + i1 + si), j * P + i0); }
      }
      m.ox += si * C; m.oz += sj * C;
      marque.fill(0); nbActives = 0;
      for (let k = 0; k < NB; k++) if (roche[k] + sable[k] + recif[k] >= 0.5) activer(k);
    }

    m.pas = function (n = 1) {
      for (let s = 0; s < n; s++) {
        m.k++;
        m.dx += m.vx * DT; m.dz += m.vz * DT;
        recentrer();
        const hx = -m.dx, hz = -m.dz;
        const souffle = 0.4 + 1.2 * br(m.t * 4.7 + 40, 3.3);       // la source respire toujours un peu
        const irr = m.variable ? Math.max(0, 1 + m.variable * 2.6 * (br(m.t * 2.3 + 3, 9.5) - 0.5) + m.variable * 1.6 * (br2(m.t * 7, 2.5) - 0.5)) : 1;
        const debit = Q0 * m.q * irr * souffle;
        let v = m.actif;
        if (!v || Math.hypot(hx - v.px, hz - v.pz) > v.portee) v = m.actif = debit > 0 ? nouveauVolcan(hx, hz) : v;
        if (v && debit > 0) deposer(v, debit * DT * v.vigueur);
        vieillir();
        if (m.k % 4 === 0) rivieres(4 * DT);
        const d = m.trace[m.trace.length - 1];
        if (!d || Math.hypot(hx - d[0], hz - d[1]) > 3) { m.trace.push([hx, hz, m.t]); if (m.trace.length > 1500) m.trace.shift(); }
      }
      m.version++;
      return m;
    };

    /* le sommet actuel de chaque volcan (repère plaque) */
    m.sommets = function () {
      for (const v of m.volcans) {
        let h = -1e9, sx = v.px, sz = v.pz;
        for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const a = m.altitudePlaque(v.px + i * C, v.pz + j * C); if (a > h) { h = a; sx = v.px + i * C; sz = v.pz + j * C; } }
        v.sommet = h; v.sx = sx; v.sz = sz;
      }
      return m.volcans;
    };

    /* photographie de la plaque dans le repère du monde, au format du champ commun (mètres) */
    /* o (facultatif) : { j0, j1 } quelques rangées seulement, { dx, dz, t } la plaque telle qu'elle était au début du relevé */
    m.champ = function (c, o) {
      o = o || {}; const t = o.t != null ? o.t : m.t, Dx = o.dx != null ? o.dx : m.dx, Dz = o.dz != null ? o.dz : m.dz, j9 = o.j1 != null ? o.j1 : c.h;
      const ex = new Float32Array(c.l);
      for (let i = 0; i < c.l; i++) { const wx = (c.x0 + i * c.cote) / 1000; ex[i] = Math.exp(-wx * wx / (2 * L_BOMBE * L_BOMBE)); }
      for (let j = o.j0 || 0; j < j9; j++) {
        const wz = (c.z0 + j * c.cote) / 1000, pz = wz - Dz, v = (pz - m.oz) / C, j0 = Math.floor(v), b = v - j0;
        const ez = BOMBE * Math.exp(-wz * wz / (2 * L_BOMBE * L_BOMBE));
        for (let i = 0; i < c.l; i++) {
          const wx = (c.x0 + i * c.cote) / 1000, px = wx - Dx, u = (px - m.ox) / C, i0 = Math.floor(u), a = u - i0, q = j * c.l + i;
          let r = 0, e = 0, s = 0, cr = 0, an = 0;
          if (i0 >= 0 && j0 >= 0 && i0 < P - 1 && j0 < P - 1) {
            const k = j0 * P + i0, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
            r = roche[k] * w0 + roche[k + 1] * w1 + roche[k + P] * w2 + roche[k + P + 1] * w3;
            e = enf[k] * w0 + enf[k + 1] * w1 + enf[k + P] * w2 + enf[k + P + 1] * w3;
            s = sable[k] * w0 + sable[k + 1] * w1 + sable[k + P] * w2 + sable[k + P + 1] * w3;
            cr = recif[k] * w0 + recif[k + 1] * w1 + recif[k + P] * w2 + recif[k + P + 1] * w3;
            an = ne[(b < 0.5 ? k : k + P) + (a < 0.5 ? 0 : 1)];
          }
          const fond = FOND + houle(px, pz) + ez * ex[i] - e;
          c.fond[q] = fond; c.roche[q] = r; c.sable[q] = s; c.recif[q] = cr; c.ne[q] = an * 1e6;
          const alt = fond + r + s + cr, age = t - an;
          c.foret[q] = alt > 3 && r > 1 ? N.doux(0.08, 0.6, age) * (1 - N.doux(1500, 2600, alt)) * N.doux(3, 60, alt) : 0;
          c.chaleur[q] = r > 1 && age < 0.05 ? 4 + 900 * (1 - age / 0.05) : 4;
        }
      }
      c.an = t * 1e6; c.version++;
      c.plus.decalage = [Dx * 1000, Dz * 1000];
      return c;
    };
    m.octets = () => NB * 35 + actives.byteLength;
    m.actives = () => nbActives;
    /* volumes présents (km³) : sert à vérifier le bilan */
    m.volumes = function () {
      let r = 0, s = 0, c = 0; const k2 = C * C / 1000;
      for (let q = 0; q < nbActives; q++) { const k = actives[q]; r += roche[k]; s += sable[k]; c += recif[k]; }
      return { roche: r * k2, sable: s * k2, corail: c * k2 };
    };
    /* point de contrôle : tout l'état du modèle, limité aux cellules habitées (l'ordre compte : il est gardé) */
    m.instantane = function () {
      const n = nbActives, ind = new Uint32Array(n), val = new Float32Array(n * 5), q = new Uint16Array(n);
      for (let a = 0; a < n; a++) { const k = actives[a]; ind[a] = k; val[a] = roche[k]; val[n + a] = enf[k]; val[2 * n + a] = sable[k]; val[3 * n + a] = recif[k]; val[4 * n + a] = ne[k]; q[a] = qui[k]; }
      return { k: m.k, dx: m.dx, dz: m.dz, ox: m.ox, oz: m.oz, suivant, actif: m.actif ? m.actif.id : -1, volcans: m.volcans.map((v) => Object.assign({}, v)), bilan: Object.assign({}, m.bilan),
        trace: m.trace.map((p) => p.slice()), ind: N.coder(ind), val: N.coder(val), qui: N.coder(q) };
    };
    m.reprendre = function (e) {
      for (const t of [roche, enf, sable, recif, ne, qui]) t.fill(0);
      marque.fill(0); nbActives = 0;
      const ind = N.decoder(e.ind), val = N.decoder(e.val), q = N.decoder(e.qui), n = ind.length;
      for (let a = 0; a < n; a++) { const k = ind[a]; activer(k); roche[k] = val[a]; enf[k] = val[n + a]; sable[k] = val[2 * n + a]; recif[k] = val[3 * n + a]; ne[k] = val[4 * n + a]; qui[k] = q[a]; }
      m.k = e.k; m.dx = e.dx; m.dz = e.dz; m.ox = e.ox; m.oz = e.oz; suivant = e.suivant;
      m.volcans = e.volcans.map((v) => Object.assign({}, v)); m.actif = m.volcans.find((v) => v.id === e.actif) || null;
      Object.assign(m.bilan, e.bilan); m.trace = e.trace.map((p) => p.slice()); m.version++;
      return m;
    };
    return m;
  }

  /* ── consignes : la vitesse de la plaque au fil du temps, rejouable ──
     journal : [[pas, vx, vz, q, variable]] ; file : points de passage du trajet dessiné [[dx, dz]] (km, déplacement visé) */
  function histoire(o) {
    const m = creer(o);
    const H = { modele: m, journal: [], file: [], vitesse: 75, chaud: o && o.chaud !== false, graine: m.graine };
    m.chaud = H.chaud;
    H.consigne = function (vx, vz, q, variable) {
      const e = [m.k, +vx.toFixed(3), +vz.toFixed(3), q == null ? m.q : q, variable == null ? m.variable : variable];
      const d = H.journal[H.journal.length - 1];
      if (d && d[0] === e[0]) H.journal[H.journal.length - 1] = e;
      else if (!d || d[1] !== e[1] || d[2] !== e[2] || d[3] !== e[3] || d[4] !== e[4]) H.journal.push(e);
      m.vx = e[1]; m.vz = e[2]; m.q = e[3]; m.variable = e[4];
    };
    H.pas = function (n = 1) {
      for (let s = 0; s < n; s++) {
        if (H.file.length) {
          let p = H.file[0], X = p[0] - m.dx, Z = p[1] - m.dz, d = Math.hypot(X, Z);
          while (d < H.vitesse * DT * 0.75 && H.file.length > 1) { H.file.shift(); p = H.file[0]; X = p[0] - m.dx; Z = p[1] - m.dz; d = Math.hypot(X, Z); }
          if (d < H.vitesse * DT * 0.75) H.file.shift();
          else H.consigne(X / d * H.vitesse, Z / d * H.vitesse);
        }
        m.pas(1);
      }
    };
    /* complet : avec le point de contrôle, la reprise est immédiate ; sans lui (false), tout est rejoué */
    H.etat = (complet) => ({ graine: m.graine, k: m.k, chaud: m.chaud, vitesse: H.vitesse, v: [m.vx, m.vz, m.q, m.variable], journal: H.journal.map((e) => e.slice()), file: H.file.map((p) => p.slice()), point: complet === false ? undefined : m.instantane() });
    return H;
  }
  function rejouer(e) {
    const H = histoire({ graine: e.graine, chaud: e.chaud });
    const m = H.modele; H.vitesse = e.vitesse;
    let n = 0;
    if (e.point) { m.reprendre(e.point); n = e.journal.length; if (e.v) [m.vx, m.vz, m.q, m.variable] = e.v; }
    for (let k = m.k; k < e.k; k++) {
      while (n < e.journal.length && e.journal[n][0] <= m.k) { const c = e.journal[n++]; m.vx = c[1]; m.vz = c[2]; m.q = c[3]; m.variable = c[4]; }
      m.pas(1);
    }
    while (n < e.journal.length) { const c = e.journal[n++]; m.vx = c[1]; m.vz = c[2]; m.q = c[3]; m.variable = c[4]; }
    H.journal = e.journal.map((x) => x.slice()); H.file = (e.file || []).map((p) => p.slice());
    return H;
  }
  /* une histoire entière : consignes [pas, vx, vz, débit, irrégularité, vitesse affichée] */
  function raconter(script, graine) {
    const H = histoire({ graine: graine || 7, chaud: true });
    for (const [n, vx, vz, q, va, v] of script) { H.consigne(vx, vz, q, va); if (v) H.vitesse = v; H.pas(n); }
    return H;
  }
  IL.metiers.plaque = (d) => { const H = raconter(d.script, d.graine); return { etat: H.etat(), tables: TABLES[d.graine || 7].map((t) => t.slice()) }; };
  IL.plaque = { creer, histoire, rejouer, raconter, TABLES, DT, COTE: C };
});
