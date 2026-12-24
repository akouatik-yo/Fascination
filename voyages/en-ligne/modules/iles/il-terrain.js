/* Les Îles de la casserole · le terrain (IL.terrain) : comment une île se bâtit, puis comment la mer la reprend.
   Tout travaille sur le champ commun (CONTRAT.md §3), sans dessin ni DOM : marche aussi sous Node.
   Trois modèles distincts, annoncés comme tels :
   1. l'édifice : des centaines d'éruptions résumées, chacune une coulée qui descend la pente et laisse son épaisseur
      (chemin stochastique de plus grande pente, d'après le principe de DOWNFLOW : Favalli et al., Geophys. Res. Lett. 2005) ;
   2. les cendres : chaque jet retombe à la distance que donne sa vitesse (tir parabolique), puis glisse si la pente
      dépasse l'angle de repos ;
   3. la vieillesse : creusement par les rivières (loi de puissance du courant, résolution implicite de Braun et Willett,
      Geomorphology 2013), écoulement par remplissage des creux (Barnes, Lehman et Mulla, Computers & Geosciences 2014),
      pentes limites, falaises reculées par la houle, enfoncement régulier, récif qui pousse vers la lumière (Darwin 1842).
   Chaque modèle tient sa comptabilité : champ.plus.bilan (m³). */
(typeof window !== 'undefined' ? window.IL : globalThis.IL).module('terrain', function (IL) {
  'use strict';
  const T = (IL.terrain = IL.terrain || {});
  const N = () => IL.noyau;
  const D8 = [[1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v);

  function bilan(c) { return c.plus.bilan || (c.plus.bilan = { coulees: 0, cendres: 0, mer: 0, falaises: 0, corail: 0, horsDomaine: 0 }); }
  T.bilan = bilan;
  function durete(c) { if (!c.plus.dur) { c.plus.dur = new Float32Array(c.l * c.h).fill(1); } return c.plus.dur; }
  /* volume de matière au-dessus du plancher (m³) */
  T.volume = function (c) {
    let s = 0; const n = c.l * c.h;
    for (let k = 0; k < n; k++) s += c.roche[k] + c.sable[k] + c.recif[k] + c.lave[k];
    return s * c.cote * c.cote;
  };

  /* ── 0. le plancher : le sommet d'un volcan sous-marin bien plus vaste que la fenêtre ── */
  /* reliefs de départ venus du travailleur : gardés tels quels, copiés à chaque emploi */
  T.cuits = { plancher: {}, mont: {} };
  IL.metiers.reliefs = (d) => { const r = { plancher: {}, mont: {} }; for (const g of d.planchers || []) r.plancher[g] = T.plancher(g).fond; for (const g of d.monts || []) { const c = T.mont(g, { sommet: -20 }); r.mont[g] = { fond: c.fond, roche: c.roche, ne: c.ne, dur: c.plus.dur, bilan: c.plus.bilan, version: c.version }; } return r; };
  T.plancher = function (graine, o) {
    o = o || {};
    if (T.cuits.plancher[graine] && !o.l && !o.cote) { const c = N().champ({ l: 512, h: 512, cote: 12, fond: 0 }); c.fond.set(T.cuits.plancher[graine]); c.plus.graine = graine; return c; }
    const l = o.l || 512, cote = o.cote || 12, c = N().champ({ l, h: l, cote, fond: 0 }), b = N().bruit(graine + 11);
    for (let j = 0; j < l; j++) for (let i = 0; i < l; i++) {
      const x = c.x0 + i * cote, z = c.z0 + j * cote, a = Math.atan2(z, x), r = Math.hypot(x, z) * (1 + 0.16 * (b.fbm(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + 5, 3) - 0.5));
      c.fond[j * l + i] = -190 - 420 * Math.pow(r / 3000, 1.35) + 60 * (b.fbm(x / 700, z / 700, 5) - 0.5);
    }
    c.plus.graine = graine;
    return c;
  };

  /* ── 1. l'édifice : n éruptions résumées ── */
  /* o : { n, volume (m³ d'une coulée, moyenne), epais (m), rifts:[azimuts], etalement (m), graine, arret (altitude max), centre:[x,z] } */
  T.eruptions = function (c, o) {
    const { l, h, cote } = c, R = N().alea(o.graine || 1), B = bilan(c), dur = durete(c);
    const rifts = o.rifts || [0.6, 2.9, 4.7], ex = o.centre ? o.centre[0] : 0, ez = o.centre ? o.centre[1] : 0;
    const aire = cote * cote, tot = T._tmp && T._tmp.length === l * h ? T._tmp : (T._tmp = new Float32Array(l * h));
    N().altitudes(c, tot);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.283185 * R());
    for (let e = 0; e < o.n; e++) {
      /* la bouche : au sommet, ou le long d'une fissure (rift) */
      let x = ex + gauss() * (o.etalement || 70), z = ez + gauss() * (o.etalement || 70), surRift = R() < (o.partRift != null ? o.partRift : 0.55);
      if (surRift) { const a = rifts[(R() * rifts.length) | 0] + gauss() * 0.09, d = Math.abs(gauss()) * (o.longueur || 420); x = ex + Math.cos(a) * d + gauss() * 25; z = ez + Math.sin(a) * d + gauss() * 25; }
      let i = Math.round((x - c.x0) / cote), j = Math.round((z - c.z0) / cote);
      if (i < 4 || j < 4 || i > l - 5 || j > h - 5) continue;
      /* le conduit refroidi : un filon dur, que l'érosion laissera debout plus tard */
      { const k = j * l + i; dur[k] = Math.max(dur[k], surRift ? 2.2 : 3); }
      let V = (o.volume || 2e6) * Math.exp(gauss() * 0.7);
      const ep = (o.epais || 7) * Math.exp(gauss() * 0.35), larg = Math.max(1, Math.min(4, Math.round((20 + 26 * R()) * (o.large || 1) / cote))), dH = ep * 0.9;
      let av = [0, 0], garde = 0;
      const maxPas = o.maxPas || 700;
      while (V > 0 && garde++ < maxPas) {
        /* dépôt en travers de la coulée, bords en pente douce */
        for (let b = -larg; b <= larg; b++) for (let a = -larg; a <= larg; a++) {
          const q = (a * a + b * b) / (larg * larg + 0.6); if (q >= 1) continue;
          const kk = (j + b) * l + i + a, sous = tot[kk] < c.mer ? 1.35 : 1;
          const d = ep * sous * (1 - q) * (o.part || 0.16) * (o.freine && tot[kk] < c.mer ? o.freine : 1);
          tot[kk] += d; c.roche[kk] += d; c.ne[kk] = c.an; V -= d * aire; B.coulees += d * aire;
        }
        /* la case suivante : la plus basse, à une perturbation près */
        let mi = 1e9, bi = -1;
        for (let q = 0; q < 8; q++) {
          const kk = (j + D8[q][1]) * l + i + D8[q][0];
          const inertie = (av[0] * D8[q][0] + av[1] * D8[q][1]) * 0.35 * dH / D8[q][2];
          const v = (tot[kk] - tot[j * l + i]) / D8[q][2] + (R() - 0.5) * dH - inertie;
          if (v < mi) { mi = v; bi = q; }
        }
        av = [D8[bi][0], D8[bi][1]]; i += av[0]; j += av[1];
        if (i < 6 || j < 6 || i > l - 7 || j > h - 7) { B.horsDomaine += V; break; }
        if (o.fondMin != null && tot[j * l + i] < c.mer + o.fondMin) { B.horsDomaine += V; break; }   // le reste dévale vers les grands fonds
      }
    }
    c.version++;
    return c;
  };
  /* le relief s'émousse un peu entre deux éruptions (éboulis, sols) : diffusion qui conserve la matière */
  T.emousser = function (c, k, tours) {
    const { l, h } = c, t = new Float32Array(l * h);
    for (let q = 0; q < tours; q++) {
      const z = N().altitudes(c, new Float32Array(l * h)); t.fill(0);
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < l - 1; i++) {
        const a = j * l + i;
        for (const b of [a + 1, a + l]) { const f = k * (z[a] - z[b]); t[a] -= f; t[b] += f; }
      }
      for (let a = 0; a < l * h; a++) { c.roche[a] += t[a]; if (c.roche[a] < 0) { c.fond[a] += c.roche[a]; c.roche[a] = 0; } }
    }
    c.version++;
  };
  /* le mont sous-marin, juste avant que l'île ne perce */
  T.mont = function (graine, o) {
    o = o || {};
    const pret = T.cuits.mont[graine];
    if (pret && o.sommet === -20 && !o.l && !o.cote) { const c = N().champ({ l: 512, h: 512, cote: 12, fond: 0 }); for (const k of ['fond', 'roche', 'ne']) c[k].set(pret[k]); c.plus.dur = pret.dur.slice(); c.plus.bilan = Object.assign({}, pret.bilan); c.plus.graine = graine; c.version = pret.version; return c; }
    const c = T.plancher(graine, o);
    T.eruptions(c, { n: 420, volume: 1.1e6, epais: 6, etalement: 130, longueur: 620, rifts: [0.35, 2.75, 4.9], graine: graine + 1, partRift: 0.6 });
    T.emousser(c, 0.12, 3);
    /* le sommet affleure à −22 m : le plancher s'enfonce d'autant sous le poids (calage du départ) */
    let mx = -1e9; const z = N().altitudes(c); for (let k = 0; k < z.length; k++) if (z[k] > mx) mx = z[k];
    const d = mx - (o.sommet != null ? o.sommet : -22); for (let k = 0; k < z.length; k++) c.fond[k] -= d;
    c.version++;
    return c;
  };

  /* ── 2. les cendres : un jet, ses retombées, l'angle de repos ── */
  /* un jet de volume V (m³) lancé de (x,z) ; vitesse v (m/s) ; vent [vx, vz] (m/s) ; rend le point de chute */
  T.jet = function (c, x, z, V, v, incl, az, vent, rayon) {
    const g = 9.81, vol = 2 * v * Math.cos(incl) / g, d = v * v * Math.sin(2 * incl) / g;
    const px = x + Math.cos(az) * d + (vent ? vent[0] * vol * 0.6 : 0), pz = z + Math.sin(az) * d + (vent ? vent[1] * vol * 0.6 : 0);
    const s = rayon || 26, q = Math.ceil(2.4 * s / c.cote), i0 = Math.round((px - c.x0) / c.cote), j0 = Math.round((pz - c.z0) / c.cote);
    const h0 = V / (6.283185 * s * s); let pose = 0;
    for (let j = Math.max(1, j0 - q); j <= Math.min(c.h - 2, j0 + q); j++) for (let i = Math.max(1, i0 - q); i <= Math.min(c.l - 2, i0 + q); i++) {
      const dx = c.x0 + i * c.cote - px, dz = c.z0 + j * c.cote - pz, e = h0 * Math.exp(-(dx * dx + dz * dz) / (2 * s * s)), k = j * c.l + i;
      c.sable[k] += e; c.ne[k] = c.an; pose += e; c.chaleur[k] = Math.max(c.chaleur[k], Math.min(420, c.chaleur[k] + e * 60));
    }
    bilan(c).cendres += pose * c.cote * c.cote;
    return [px, pz, vol];
  };
  /* l'explosion garde sa cheminée ouverte : ce qui retombe dans la bouche est relancé ; rend le volume repris (m³) */
  T.deblayer = function (c, x, z, r, niveau) {
    const q = Math.ceil(r / c.cote), i0 = Math.round((x - c.x0) / c.cote), j0 = Math.round((z - c.z0) / c.cote); let v = 0;
    for (let j = j0 - q; j <= j0 + q; j++) for (let i = i0 - q; i <= i0 + q; i++) { const d = Math.hypot(i - i0, j - j0) * c.cote; if (d > r) continue; const k = j * c.l + i, trop = c.fond[k] + c.roche[k] + c.sable[k] + c.lave[k] - (niveau + 0.5 * Math.max(0, d - r * 0.45)); if (trop > 0) { const m = Math.min(c.sable[k], trop * 0.5); c.sable[k] -= m; v += m; } }
    v *= c.cote * c.cote; bilan(c).cendres -= v; return v;
  };
  /* les orages du volcan ravinent la cendre : n gouttes, chacune dévale, arrache tant qu'elle accélère, dépose quand elle ralentit
     (érosion par gouttes, d'après Beyer 2015 ; ne déplace que la cendre, la matière est conservée) */
  T.gouttes = function (c, n, A, o) {
    o = o || {}; const { l, h, cote } = c, r = (o.rayon || 620) / cote, ci = -c.x0 / cote, cj = -c.z0 / cote, Z = (k) => c.fond[k] + c.roche[k] + c.sable[k] + c.lave[k];
    for (let q = 0; q < n; q++) {
      const a = A() * 6.2832, d = Math.sqrt(A()) * r; let i = Math.round(ci + Math.cos(a) * d), j = Math.round(cj + Math.sin(a) * d), charge = 0, v = 1, pi = 0, pj = 0; const eau = o.eau || 1;
      for (let s = 0; s < 70; s++) {
        if (i < 2 || j < 2 || i > l - 3 || j > h - 3) break; const k = j * l + i, z = Z(k); if (z < c.mer - 1) { c.sable[k] += charge; charge = 0; break; }
        let mx = 0, bk = -1, bd = 0; for (let e = 0; e < 8; e++) { const kk = k + D8[e][1] * l + D8[e][0], p = (z - Z(kk)) / D8[e][2] + (D8[e][0] === pi && D8[e][1] === pj ? 0.25 : 0) + 0.3 * (A() - 0.5); if (p > mx && Z(kk) < z) { mx = p; bk = kk; bd = e; } }
        if (bk < 0) { c.sable[k] += charge; charge = 0; break; }
        const dz = z - Z(bk); v = Math.min(5, Math.sqrt(v * v * 0.8 + dz * 0.9)); const cap = eau * v * Math.min(1, dz / (cote * 0.4)) * 0.30;
        if (charge > cap) { const m = Math.min((charge - cap) * 0.3, dz * 0.5); c.sable[k] += m; charge -= m; } else { const m = Math.min((cap - charge) * 0.34, c.sable[k], dz * 0.45); c.sable[k] -= m; charge += m; }
        pi = D8[bd][0]; pj = D8[bd][1]; i += pi; j += pj;
      }
      if (charge > 0) { const k = Math.min(h - 1, Math.max(0, j)) * l + Math.min(l - 1, Math.max(0, i)); c.sable[k] += charge; }
    }
  };
  /* éboulement : la cendre au-delà de l'angle de repos glisse vers le voisin le plus bas ; conserve la matière.
     fen : [i0, j0, i1, j1] ; tg : tangente limite */
  T.eboulis = function (c, tg, tours, fen, tab) {
    const { l, cote } = c, S = tab || c.sable; fen = fen || [1, 1, l - 2, c.h - 2];
    let bouge = 0;
    for (let q = 0; q < tours; q++) {
      const inv = q & 1;
      for (let jj = fen[1]; jj <= fen[3]; jj++) { const j = inv ? fen[1] + fen[3] - jj : jj;
        for (let ii = fen[0]; ii <= fen[2]; ii++) { const i = inv ? fen[0] + fen[2] - ii : ii, k = j * l + i;
          if (S[k] <= 1e-4) continue;
          const a = c.fond[k] + c.roche[k] + c.sable[k] + c.recif[k];
          let mx = 0, bk = -1;
          for (let d = 0; d < 8; d++) {
            const kk = k + D8[d][1] * l + D8[d][0], b = c.fond[kk] + c.roche[kk] + c.sable[kk] + c.recif[kk], ex = a - b - tg * cote * D8[d][2];
            if (ex > mx) { mx = ex; bk = kk; }
          }
          if (bk >= 0) { const m = Math.min(S[k], mx * 0.45); S[k] -= m; c.sable[bk] += m; bouge += m; if (c.chaleur[k] > c.chaleur[bk]) c.chaleur[bk] = 0.5 * (c.chaleur[k] + c.chaleur[bk]); c.ne[bk] = c.an; }
        } }
    }
    return bouge;
  };

  /* ── l'île bâtie : la même, après quelques centaines de milliers d'années d'éruptions ── */
  T.batir = function (c, o) {
    o = o || {};
    const g = (c.plus.graine || 1) + 77, dur = durete(c), n = c.l * c.h;
    /* la cendre se cimente (à Surtsey, en une dizaine d'années) : elle devient une roche tendre */
    for (let k = 0; k < n; k++) { const s = c.sable[k] + c.lave[k]; if (s > 0) { dur[k] = Math.max(0.7, dur[k] * 0.8); c.roche[k] += s; c.sable[k] = 0; c.lave[k] = 0; } }
    const an = o.annees || 3e5, tranches = 6, rifts = o.rifts || [0.5, 2.6, 4.35];
    for (let q = 0; q < tranches; q++) {
      c.an += an / tranches;
      /* deux foyers : le principal, et un second qui prend le relais sur un rift */
      T.eruptions(c, { n: Math.round((o.n || 9000) * 0.66 / tranches), volume: 6.5e5, epais: 10, part: 0.32, etalement: 110, longueur: 760, rifts, graine: g + q * 13, partRift: 0.62, maxPas: 300, fondMin: -150, freine: 3 });
      T.eruptions(c, { n: Math.round((o.n || 9000) * 0.34 / tranches), volume: 5.5e5, epais: 9, part: 0.32, etalement: 90, longueur: 480, centre: o.second || [900, 520], rifts: [0.2, 1.5, 3.6], graine: g + q * 13 + 7, partRift: 0.5, maxPas: 260, fondMin: -150, freine: 3 });
      T.emousser(c, 0.1, 1);
    }
    if (o.effondre !== false) T.caldeira(c, (o.second || [900, 520])[0] * 0.18, (o.second || [900, 520])[1] * 0.35, 470, 330);
    for (let k = 0; k < n; k++) c.chaleur[k] = N().altitude(c, k) < c.mer ? 6 : 24;
    c.version++;
    return c;
  };
  /* un second foyer : la caldeira, effondrement du toit quand la chambre se vide (volume rendu au plancher, compté) */
  T.caldeira = function (c, x, z, r, prof) {
    const { l, h, cote } = c;
    const b = N().bruit((c.plus.graine || 1) + 5);
    let v = 0;
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < l - 1; i++) {
      const X = c.x0 + i * cote - x, Z = c.z0 + j * cote - z, a = Math.atan2(Z, X), rr = r * (1 + 0.3 * (b.fbm(Math.cos(a) * 1.3 + 3, Math.sin(a) * 1.3 + 3, 3) - 0.5)), d = Math.hypot(X, Z) / rr;
      if (d < 1.12) { const s = prof * (1 - N().doux(0.86, 1.1, d)); c.fond[j * l + i] -= s; v += s; }
    }
    c.plus.caldeira = { x, z, r, prof }; bilan(c).effondre = (bilan(c).effondre || 0) + v * cote * cote; c.version++;
  };

  /* ── 3. la vieillesse ── */
  /* mémoire de travail réutilisée d'un pas à l'autre */
  const PLAT = 1.3;   // le corail s'arrête un peu sous la mer basse (m)
  function atelier(c) {
    const n = c.l * c.h; let A = c.plus.atelier;
    if (!A || A.n !== n) {
      A = { n, z: new Float32Array(n), eau: new Float32Array(n), aval: new Int32Array(n), dist: new Float32Array(n), ordre: new Int32Array(n), aire: new Float32Array(n), vu: new Uint8Array(n), tas: new Int32Array(n + 8), cle: new Float32Array(n + 8), usure: new Float32Array(n), large: new Float32Array(n), apport: new Float32Array(n) };
      Object.defineProperty(c.plus, 'atelier', { value: A, enumerable: false, writable: true, configurable: true });
    }
    return A;
  }
  /* drainage : remplissage des creux depuis la mer, chaque case reçoit son aval (Barnes 2014) */
  function drainer(c, A) {
    const { l, h, mer } = c, { z, eau, aval, dist, ordre, vu, tas, cle } = A;
    let nt = 0, no = 0; vu.fill(0);
    const pousser = (k, v) => { let i = nt++; while (i > 0) { const p = (i - 1) >> 1; if (cle[p] <= v) break; cle[i] = cle[p]; tas[i] = tas[p]; i = p; } cle[i] = v; tas[i] = k; };
    const tirer = () => { const r = tas[0], v = cle[--nt], k = tas[nt]; let i = 0; for (;;) { let f = 2 * i + 1; if (f >= nt) break; if (f + 1 < nt && cle[f + 1] < cle[f]) f++; if (cle[f] >= v) break; cle[i] = cle[f]; tas[i] = tas[f]; i = f; } cle[i] = v; tas[i] = k; return r; };
    for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
      const k = j * l + i; if (z[k] > mer && i > 0 && j > 0 && i < l - 1 && j < h - 1) continue;
      vu[k] = 1; aval[k] = -1; eau[k] = Math.max(z[k], mer);
      let bord = false; if (i > 0 && z[k - 1] > mer) bord = true; else if (i < l - 1 && z[k + 1] > mer) bord = true; else if (j > 0 && z[k - l] > mer) bord = true; else if (j < h - 1 && z[k + l] > mer) bord = true;
      else if (i > 0 && j > 0 && i < l - 1 && j < h - 1 && (z[k - l - 1] > mer || z[k - l + 1] > mer || z[k + l - 1] > mer || z[k + l + 1] > mer)) bord = true;
      if (bord) pousser(k, mer);
    }
    while (nt) {
      const k = tirer(), i = k % l, j = (k / l) | 0;
      if (z[k] > mer) ordre[no++] = k;
      for (let d = 0; d < 8; d++) {
        const ii = i + D8[d][0], jj = j + D8[d][1]; if (ii < 0 || jj < 0 || ii >= l || jj >= h) continue;
        const kk = jj * l + ii; if (vu[kk]) continue;
        vu[kk] = 1; aval[kk] = k; dist[kk] = D8[d][2]; eau[kk] = Math.max(z[kk], eau[k] + 1e-3); pousser(kk, eau[kk]);
      }
    }
    /* la plus grande pente prime sur l'ordre de découverte, hors des creux remplis */
    for (let q = 0; q < no; q++) {
      const k = ordre[q]; if (eau[k] > z[k] + 0.01) continue;
      const i = k % l, j = (k / l) | 0; let mp = 0, bk = -1, bd = 1;
      for (let d = 0; d < 8; d++) { const ii = i + D8[d][0], jj = j + D8[d][1]; if (ii < 0 || jj < 0 || ii >= l || jj >= h) continue; const kk = jj * l + ii, p = (z[k] - Math.max(eau[kk], mer)) / D8[d][2]; if (p > mp) { mp = p; bk = kk; bd = D8[d][2]; } }
      if (bk >= 0) { aval[k] = bk; dist[k] = bd; }
    }
    /* ordre d'aval en amont : trié par surface d'eau (le tas les a sortis ainsi) */
    A.no = no;
  }
  T.drainer = function (c) { const A = atelier(c); N().altitudes(c, A.z); drainer(c, A); ruisseler(c, A); return A; };
  function ruisseler(c, A) {
    const { ordre, aval, aire, no } = A, pl = c.plus.pluie, a0 = c.cote * c.cote;
    aire.fill(0);
    for (let q = no - 1; q >= 0; q--) { const k = ordre[q]; aire[k] += a0 * (pl ? pl[k] : 1); const r = aval[k]; if (r >= 0) aire[r] += aire[k]; }
  }
  /* pluie : les reliefs arrêtent l'alizé (exposition au vent, altitude) */
  function pleuvoir(c, A, vent) {
    const { l, h, cote } = c, z = A.z, P = c.plus.pluie || (c.plus.pluie = new Float32Array(l * h));
    const w = Math.hypot(vent[0], vent[1]) || 1, ux = vent[0] / w, uz = vent[1] / w;
    for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
      const k = j * l + i; if (z[k] <= c.mer) { P[k] = 1; continue; }
      const pas = 8, a = z[Math.min(h - 1, Math.max(0, Math.round(j + uz * pas))) * l + Math.min(l - 1, Math.max(0, Math.round(i + ux * pas)))], b = z[Math.min(h - 1, Math.max(0, Math.round(j - uz * pas))) * l + Math.min(l - 1, Math.max(0, Math.round(i - ux * pas)))];
      const montee = (a - b) / (2 * pas * cote), alt = z[k] - c.mer;
      P[k] = borne(0.55 + 1.6 * Math.max(-0.2, montee) + alt / 420, 0.25, 3.2);
    }
  }
  /* distance à la mer ouverte (m), en ne passant que par l'eau : le récif pousse face au large */
  function versLeLarge(c, A) {
    const { l, h, cote, mer } = c, { z, large } = A, file = A.tas; let a = 0, b = 0; const n = l * h, lim = mer - 45;
    large.fill(1e9);
    /* le large : les eaux profondes reliées au bord de la fenêtre (un lagon profond n'en fait pas partie) */
    const vu = A.vu; vu.fill(0);
    const semer = (k) => { if (!vu[k] && z[k] < lim) { vu[k] = 1; file[b++] = k; } };
    for (let i = 0; i < l; i++) { semer(i); semer(n - l + i); } for (let j = 0; j < h; j++) { semer(j * l); semer(j * l + l - 1); }
    while (a < b) { const k = file[a++], i = k % l; if (i > 0) semer(k - 1); if (i < l - 1) semer(k + 1); if (k >= l) semer(k - l); if (k < n - l) semer(k + l); }
    a = b = 0;
    for (let k = 0; k < n; k++) if (vu[k]) { large[k] = 0; const i = k % l; if ((i > 0 && !vu[k - 1]) || (i < l - 1 && !vu[k + 1]) || (k >= l && !vu[k - l]) || (k < n - l && !vu[k + l])) file[b++] = k; }
    while (a < b) {
      const k = file[a++], i = k % l, d = large[k] + cote; if (d > 1500) continue;
      const v = (kk) => { if (large[kk] > d && z[kk] <= mer + 0.5 && b < n) { large[kk] = d; file[b++] = kk; } };
      if (i > 0) v(k - 1); if (i < l - 1) v(k + 1); if (k >= l) v(k - l); if (k < n - l) v(k + l);
    }
  }
  function motifs(c) { let M = c.plus.motifs; if (!M) { M = new Float32Array(c.l * c.h); const b = N().bruit((c.plus.graine || 1) + 61); for (let j = 0; j < c.h; j++) for (let i = 0; i < c.l; i++) { const v = b.fbm(i * c.cote / 330, j * c.cote / 330, 3), a = Math.atan2(j - c.h / 2, i - c.l / 2); M[j * c.l + i] = 4.6 * N().doux(0.50, 0.72, v + 0.08 * Math.cos(a - 5.6)); } Object.defineProperty(c.plus, 'motifs', { value: M, enumerable: false, configurable: true }); } return M; }
  /* un pas de vieillesse de dt années. o : { K, m, enfonce (m/an), houle (m/an de recul), corail (m/an), vent, tgMax } */
  T.pas = function (c, dt, o) {
    o = o || {};
    const { l, h, cote, mer } = c, n = l * h, A = atelier(c), { z, ordre, aval, dist, aire, usure, large, apport } = A, B = bilan(c), dur = durete(c), a2 = cote * cote;
    const vent = o.vent || [-0.9, 0.35];
    /* l'enfoncement : la plaque refroidit et ploie sous le poids */
    const enf = (o.enfonce != null ? o.enfonce : 1e-4) * dt; for (let k = 0; k < n; k++) c.fond[k] -= enf;
    B.enfoncement = (B.enfoncement || 0) + enf;
    N().altitudes(c, z);
    drainer(c, A); pleuvoir(c, A, vent); ruisseler(c, A);
    /* les rivières : dz/dt = −K A^m S, de l'aval vers l'amont, sans condition de stabilité */
    const K = (o.K != null ? o.K : 4.4e-6) * dt / cote, m = o.m || 0.5; apport.fill(0);
    const enlever = (k, d) => { let s = Math.min(c.sable[k], d); c.sable[k] -= s; d -= s; s = Math.min(c.recif[k], d); c.recif[k] -= s; d -= s; s = Math.min(c.roche[k], d); c.roche[k] -= s; d -= s; if (d > 0) c.fond[k] -= d; };
    for (let q = 0; q < A.no; q++) {
      const k = ordre[q], r = aval[k]; if (r < 0) continue;
      const zr = Math.max(z[r], mer - 1); if (z[k] <= zr) continue;
      const F = K * Math.pow(aire[k], m) / (dist[k] * dur[k]), nz = (z[k] + F * zr) / (1 + F), d = z[k] - nz;
      if (d > 0) { z[k] = nz; enlever(k, d); apport[k] += d; }
    }
    /* les versants : au-delà de la pente limite, la roche glisse vers la rivière (le reste part avec elle) */
    const tg = o.tgMax || 1.25;
    for (let q = 0; q < A.no; q++) {
      const k = ordre[q], r = aval[k]; if (r < 0) continue;
      const lim = Math.max(z[r], mer - 2) + tg * (0.75 + 0.45 * Math.min(2.4, dur[k])) * cote * dist[k];
      if (z[k] > lim) { const d = z[k] - lim; z[k] = lim; enlever(k, d); apport[k] += d; }
    }
    /* reptation des sols : diffusion douce, conserve la matière */
    { const D = Math.min(0.2, (o.D != null ? o.D : 0.006) * dt / a2);
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < l - 1; i++) { const k = j * l + i; if (z[k] <= mer) continue; for (const kk of [k + 1, k + l]) { if (z[kk] <= mer) continue; const f = D * (z[k] - z[kk]); if (f > 0) { enlever(k, f); c.roche[kk] += f; } else { enlever(kk, -f); c.roche[k] -= f; } z[k] -= f; z[kk] += f; } } }
    /* ce que les rivières emportent descend jusqu'à la mer ; une part y reste en plage et en delta, le reste gagne les grands fonds */
    for (let q = A.no - 1; q >= 0; q--) { const k = ordre[q], r = aval[k]; if (r >= 0) { apport[r] += apport[k]; apport[k] = 0; } }
    versLeLarge(c, A);
    let perdu = 0;
    for (let k = 0; k < n; k++) {
      if (z[k] > mer || apport[k] <= 0) continue;
      const prof = mer - z[k], garde = Math.min(apport[k] * (o.delta != null ? o.delta : 0.012), Math.max(0, prof - 0.4)); c.sable[k] += garde; z[k] += garde; perdu += apport[k] - garde;
    }
    B.mer += perdu * a2;
    /* la houle : le pied des côtes exposées recule, la falaise suit ; un récif la protège */
    const rec = (o.houle != null ? o.houle : 1.6e-3) * dt;
    if (rec > 0) for (let j = 2; j < h - 2; j++) for (let i = 2; i < l - 2; i++) {
      const k = j * l + i; if (z[k] <= mer || c.recif[k] > 1) continue;
      let ex = 0, nx = 0, nz = 0;
      for (let d = 0; d < 8; d++) { const kk = k + D8[d][1] * l + D8[d][0]; if (z[kk] <= mer) { ex++; nx += D8[d][0]; nz += D8[d][1]; ex -= Math.min(1, Math.max(0, (large[kk] - 130) / 260)); } }
      if (ex <= 0) continue;
      const nn = Math.hypot(nx, nz) || 1, face = 0.65 - 0.5 * (nx * vent[0] + nz * vent[1]) / nn;
      usure[k] += rec * Math.min(1, ex / 4) * face / (dur[k] * (1 + (z[k] - mer) / 60));
      if (usure[k] > cote) { usure[k] = 0; const d = z[k] - (mer - 2.2); z[k] = mer - 2.2; enlever(k, d); B.falaises += d * a2; }
    }
    /* le corail : il monte vers la lumière, face au large ; l'eau douce des rivières ouvre des passes */
    const cor = (o.corail != null ? o.corail : 2.4e-3) * dt;
    if (cor > 0 && c.an > (o.corailDes || 2.5e5)) for (let k = 0; k < n; k++) {
      const prof = mer - z[k]; if (prof < PLAT || prof > 48 || large[k] > 420) continue;
      const lum = Math.min(1, Math.exp(-(prof - 12) / 14)), face = Math.exp(-Math.pow(large[k] / 150, 2)), douce = 1 / (1 + aire[k] / 9e4);
      const d = Math.min(prof - PLAT, cor * lum * face * douce); if (d > 0) { c.recif[k] += d; z[k] += d; B.corail += d * a2; }
    }
    /* les motus : sur le récif plat, les tempêtes empilent les débris de corail en îlots bas */
    if (cor > 0 && c.an > (o.corailDes || 2.5e5)) { const M = motifs(c); for (let k = 0; k < n; k++) { if (large[k] < 36 || large[k] > 190 || c.recif[k] < 1) continue; const cible = M[k] * Math.exp(-Math.pow((large[k] - 110) / 60, 2)); if (cible < 0.5) continue; const d = Math.min(cible - (z[k] - mer), 1.6e-4 * dt); if (d > 0) { c.sable[k] += d; z[k] += d; c.ne[k] = Math.min(c.ne[k], c.an - 9e4); B.corail += d * a2; } } }
    /* sable du lagon : le récif s'effrite vers l'intérieur */
    if (cor > 0) for (let k = 0; k < n; k++) { const prof = mer - z[k]; if (prof > 3 + large[k] * 0.012 && prof < 60 && large[k] > 170 && large[k] < 1200) { const d = Math.min(prof - 3 - large[k] * 0.012, 3.4e-5 * dt * Math.exp(-(large[k] - 170) / 520)); c.sable[k] += d; z[k] += d; B.corail += d * a2; } }
    c.an += dt; c.version++;
  };
  /* la forêt : âge, altitude, pente, humidité ; plages et roches vives restent nues */
  T.verdir = function (c, force) {
    const { l, h, cote, mer } = c, A = atelier(c), f = c.foret, b = N().bruit((c.plus.graine || 1) + 31), z = A.z; force = force == null ? 1 : force;
    N().altitudes(c, z); drainer(c, A); pleuvoir(c, A, [-0.9, 0.35]); ruisseler(c, A);
    const P = c.plus.pluie;
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < l - 1; i++) {
      const k = j * l + i, alt = z[k] - mer; if (alt < 1.1) { f[k] = 0; continue; }
      const px = (z[k + 1] - z[k - 1]) / (2 * cote), pz = (z[k + l] - z[k - l]) / (2 * cote), pente = Math.hypot(px, pz), age = c.an - c.ne[k];
      const sol = 1 - Math.exp(-age / 900), hum = Math.min(1, P[k] * 0.62 + Math.min(0.5, aireLog(A.aire[k]) * 0.07)), nb = b.fbm(i * 0.07, j * 0.07, 4) - 0.5;
      const raide = 1 - N().doux(1.35, 2.3, pente + nb * 0.7), haut = 1 - 0.35 * N().doux(520, 900, alt);
      f[k] = force * borne(sol * raide * haut * N().doux(0.08, 0.46, hum + nb * 0.4) * N().doux(1.2, 5, alt), 0, 1);
    }
    c.version++;
  };
  /* des rivières sur un relief déjà fait (la maquette de l'archipel) : même loi que `pas`, sans mer ni corail ; plus la roche est vieille, plus elle creuse.
     o : { K, tours, exag, age(k) → 0..1 } ; ne retire que de la roche, jamais sous la mer */
  T.raviner = function (c, o) {
    const A = atelier(c), n = c.l * c.h, E = o.exag || 1, { z, ordre, aval, dist, aire } = A;
    for (let t = 0; t < (o.tours || 2); t++) {
      N().altitudes(c, z); const pl = c.plus.pluie; c.plus.pluie = null; drainer(c, A); ruisseler(c, A); if (pl) c.plus.pluie = pl;
      for (let q = 0; q < A.no; q++) {
        const k = ordre[q], r = aval[k]; if (r < 0) continue; const zr = Math.max(z[r], c.mer); if (z[k] <= zr) continue; const F = o.K / c.cote * Math.sqrt(aire[k]) / dist[k] * (o.age ? o.age(k) : 1); let nz = (z[k] + F * zr) / (1 + F);
        const lim = zr + 1.5 / E * c.cote * dist[k]; if (nz > lim) nz = lim; const d = Math.min(z[k] - nz, c.roche[k], z[k] - c.mer - 0.05); if (d > 0) { z[k] -= d; c.roche[k] -= d; }
      }
    }
    c.version++;
  };
  /* les cascades : là où une rivière déjà forte franchit une marche ; on suit l'eau du haut de la marche jusqu'au replat.
     Rend champ.plus.riviere (0..1) et la liste des chutes { x, z, haut, bas } (m) */
  T.cascades = function (c, nb) {
    const { l, h, cote, mer } = c, A = atelier(c), n = l * h, r = c.plus.riviere || (c.plus.riviere = new Float32Array(n)), { z, aval, dist, aire } = A; r.fill(0); const L = [];
    if (!A.no) return (c.plus.cascades = []);
    const cand = []; for (let q = 0; q < A.no; q++) { const k = A.ordre[q]; if (z[k] < mer + 25 || aire[k] < 1.6e4) continue; let a = k, t = 0; for (; t < 5 && aval[a] >= 0; t++) a = aval[a]; const ch = z[k] - Math.max(mer, z[a]), p = ch / (t * cote * 1.2); if (p > 0.55) cand.push([Math.sqrt(aire[k]) * p * p, k]); }
    cand.sort((a, b) => b[0] - a[0]);
    for (const [, k0] of cand) { if (L.length >= (nb || 3)) break; const x = c.x0 + (k0 % l) * cote, zz = c.z0 + ((k0 / l) | 0) * cote; if (L.some((q) => Math.hypot(q.x - x, q.z - zz) < 420)) continue;
      let k = k0; for (let t = 0; t < 4; t++) { let m = -1, ma = 0; for (let d = 0; d < 8; d++) { const kk = k + D8[d][1] * l + D8[d][0]; if (aval[kk] === k && aire[kk] > ma && (z[kk] - z[k]) / (dist[kk] * cote) > 0.5) { ma = aire[kk]; m = kk; } } if (m < 0) break; k = m; }
      const haut = z[k]; let g = 0, b = k; while (k >= 0 && z[k] > mer && g++ < 40) { r[k] = 1; for (const v of [1, -1, l, -l]) if (r[k + v] < 0.42) r[k + v] = 0.42; b = k; const v = aval[k]; if (v < 0) break; const p = (z[k] - z[v]) / (dist[k] * cote); if (p < 0.34 && g > 3) break; k = v; }
      L.push({ x: c.x0 + (b % l) * cote, z: c.z0 + ((b / l) | 0) * cote, haut, bas: z[b] }); }
    return (c.plus.cascades = L);
  };
  const aireLog = (a) => Math.max(0, Math.log2(a / 2000));

  /* contrat : une île neuve complète, sans la mise en scène ; puis son vieillissement */
  T.emerger = function (c, o) {   // les cendres d'un seul coup (même modèle que la scène, sans attendre)
    o = o || {};
    const R = N().alea((c.plus.graine || 1) + 3), n = o.n || 2600, bouches = o.bouches || [[0, 0], [-150, 60], [130, -40]];
    for (let q = 0; q < n; q++) {
      const b = bouches[R() < 0.6 ? 0 : 1 + ((R() * (bouches.length - 1)) | 0)];
      T.jet(c, b[0], b[1], (o.volume || 26000) * (0.5 + R()), 38 + 34 * R(), 0.55 + 0.55 * R(), R() * 6.2832, [-6, 2], 22 + 14 * R());
      if (q % 24 === 23) T.eboulis(c, 0.62, 2, fenetre(c, 1500));
    }
    T.eboulis(c, 0.62, 12, fenetre(c, 1500)); c.version++;
    return c;
  };
  function fenetre(c, r) { const i0 = Math.floor((-r - c.x0) / c.cote), i1 = Math.ceil((r - c.x0) / c.cote); return [Math.max(1, i0), Math.max(1, i0), Math.min(c.l - 2, i1), Math.min(c.h - 2, i1)]; }
  T.fenetre = fenetre;
  T.neuve = function (graine, o) { return T.emerger(T.mont(graine || 7, o)); };
  T.vieillir = function (c, annees, o) {
    o = Object.assign({ pas: 25000 }, o || {});
    let reste = annees; while (reste > 1) { const dt = Math.min(o.pas, reste); T.pas(c, dt, o); reste -= dt; }
    T.verdir(c); return c;
  };
});
