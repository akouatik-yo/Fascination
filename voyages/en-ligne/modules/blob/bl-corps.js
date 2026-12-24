/* Le Blob · le corps vivant (sans DOM : page, travailleur, Node). Approximation de Physarum polycephalum, pas une mesure.
 * Une matière conservée posée sur une maille irrégulière (bl-corps-maille.js) :
 *  - pression p = k (matière - épaisseur voulue) + contraction (phase) ; la matière coule de p fort à p faible, voile + tubes ;
 *  - un tube s'élargit où il passe du courant, maigrit ailleurs (Tero et al. 2007) : l'arbre de veines derrière l'éventail en sort tout seul ;
 *  - le bord avance case par case (odeur de nourriture, élan, sel, lumière, mucus) ; le voile vieux se perce et sa matière repart vers l'avant ;
 *  - les réserves reliées s'échangent leur contenu : c'est ce qui choisit le court chemin.
 * Unités : cm, secondes d'écran. Pas fixe interne de 1/30 s. Même graine et mêmes gestes = même histoire. */
(function (fabrique, racine) { fabrique(racine); racine.BL.fabriques = racine.BL.fabriques || {}; racine.BL.fabriques.corps = fabrique; })(function (racine) {
  'use strict';
  const BL = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./bl-corps-maille.js') : (racine.BL = racine.BL || {});
  const DT = 1 / 30, PI2 = Math.PI * 2;
  const borne = (v, a, b) => v < a ? a : v > b ? b : v;
  const liss = (a, b, v) => { v = borne((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  BL.REGLAGES_CORPS = {
    vitesse: 0.2, voile: 1.6, oscille: 1.8, periode: 54, couplage: 3.5, avance: 2.6, kFront: 3.5, kVieux: 26,
    gainTube: 60, seuilTube: 0.014, maxTube: 170, naitTube: 5, meurtTube: 19, rayon: 0.036, front: 25, lobes: 1.5,
    attrait: 1, traces: 1, lumiere: 1, ondule: 0.5, exposant: 1.7, percee: 17, perceeVar: 58, echange: 9, gainEchange: 14, finEchange: 0.14, voisinLie: 0.05, netLie: 0.25, balayages: 7, masseCible: 0, dieteApres: 0, dieteTau: 40   // diète : au-delà de la masse cible, ce qui n'est pas dans une veine fond (0 : jamais)
  };

  BL.corps = function (o) {
    const M = o.monde || {}, l = M.l || 32, pr = M.p || 20, graine = (o.graine == null ? 1 : o.graine) >>> 0;
    const R = Object.assign({}, BL.REGLAGES_CORPS, o.reglages || {});
    const maxCases = o.cases || 64000, pasG = Math.max(0.1, Math.sqrt(l * pr / maxCases)), ech = pasG / 0.1;
    const nx = Math.round(l / pasG), nz = Math.round(pr / pasG), esp = pasG * (o.finesse || 1.9);
    const S = BL.maille(l, pr, esp, nx, nz, graine ^ 0x5bd1), n = S.n, ne = S.ne, X = S.x, Z = S.z, ea = S.ea, eb = S.eb, deb = S.deb, vois = S.vois, ar = S.ar;
    const rnd = BL.hasard(graine * 7919 + 13);
    const F = (k) => new Float32Array(k), ecoute = [];
    // --- état des points et des tubes (tout ce que photo() garde)
    const E = {
      m: F(n), p: F(n), phi: F(n), occ: new Uint8Array(n), age: F(n), elan: F(n), px: F(n), pz: F(n), trace: F(n), odeur: F(n), prog: F(n), ddx: F(n), ddz: F(n), verrou: F(n), comp: new Int32Array(n),
      p2: F(n), lie: new Uint8Array(n), D: F(ne), q: F(ne), Q: F(ne), net: F(ne), Q2: F(ne), vu: F(ne), coupe: F(ne)
    };
    const { m, p, phi, occ, age, elan, px, pz, trace, odeur, prog, ddx, ddz, verrou, comp, p2, lie, D, q, Q, net, Q2, vu: qVu, coupe } = E;   // qVu : courant montré, lissé sur 4 s (l'inertie du contenu) ; q : courant instantané
    const bloque = new Uint8Array(n), cout = F(n).fill(1), fl = new Int16Array(n).fill(-1), selN = F(n), lumN = F(n), Tp = F(n), dOm = F(n), ox = F(n), oz = F(n);
    const wE = F(ne), lE = F(ne), G = F(ne), mt = F(n), osc = F(n), diag = F(n), rhs = F(n), sort = F(n), volT = F(n), sD = F(n), ph = F(n), pont = new Uint8Array(n), marque = new Int32Array(n); let nMarque = 0;
    const liste = new Int32Array(n), aretes = new Int32Array(ne); const cD = new Int32Array(n + 1), cV = new Int32Array(2 * ne), cE = new Int32Array(2 * ne), cG = F(2 * ne); let nL = 0, nA = 0, sale = true;
    const c = { nx, nz, l, p: pr, pasG, esp, ech, maille: S, etat: E, reglages: R, t: 0, reste: 0, rythmeChamps: 3,        // les champs de grille sont refaits tous les 3 pas ; 0 = seulement sur c.champs()
      masse: F(nx * nz), voile: F(nx * nz), veine: F(nx * nz), debit: F(nx * nz), phase: F(nx * nz), trace: F(nx * nz), sel: F(nx * nz), lumiere: F(nx * nz), interdit: F(nx * nz), relief: F(nx * nz),
      flocons: [], murs: M.murs || [], bilan: { depart: 0, apporte: 0, mange: 0, respire: 0, perdu: 0 } };
    let exigence = 0.35, plaies = [], dernierBourgeon = -99, avances = 0, compteur = 0, idSuivant = 1, reliees = {};
    c.surEvenement = (f) => { ecoute.push(f); return () => { const i = ecoute.indexOf(f); if (i >= 0) ecoute.splice(i, 1); }; };
    const dire = (type, x, z, plus) => { if (ecoute.length) { const ev = Object.assign({ type, x, z, t: c.t }, plus); for (const f of ecoute) f(ev); } };

    // --- terrain
    const caseDe = (x, z) => borne(Math.floor((z + pr / 2) / pr * nz), 0, nz - 1) * nx + borne(Math.floor((x + l / 2) / l * nx), 0, nx - 1);
    function lire(ch, vers) { if (!ch) return; if (typeof ch === 'function') { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) vers[j * nx + i] = ch((i + 0.5) / nx * l - l / 2, (j + 0.5) / nz * pr - pr / 2); } else if (ch.length === vers.length) vers.set(ch); else throw new Error('champ : ' + nx + ' x ' + nz + ' attendu'); }
    function distSeg(x, z, x1, z1, x2, z2) { const u = x2 - x1, v = z2 - z1, t = borne(((x - x1) * u + (z - z1) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(x - x1 - u * t, z - z1 - v * t); }
    c.terrain = function () {                            // à rappeler si les murs, le relief ou les interdits changent
      const I = c.interdit; I.fill(0); lire(M.interdit, I);
      for (const w of c.murs) {
        const seg = []; let e2;
        if (w.ligne) { e2 = (w.e || 0.3) / 2; for (let k = 1; k < w.ligne.length; k++) seg.push([w.ligne[k - 1][0], w.ligne[k - 1][1], w.ligne[k][0], w.ligne[k][1]]); }
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const x = (i + 0.5) / nx * l - l / 2, z = (j + 0.5) / nz * pr - pr / 2;
          if (w.ligne) { for (const s of seg) if (distSeg(x, z, s[0], s[1], s[2], s[3]) <= Math.max(e2, pasG)) { I[j * nx + i] = 1; break; } }
          else if (Math.abs(x - w.x) <= Math.max(w.l / 2, pasG) && Math.abs(z - w.z) <= Math.max(w.p / 2, pasG)) I[j * nx + i] = 1;
        }
      }
      lire(M.relief, c.relief);
      for (let i = 0; i < n; i++) { const k = caseDe(X[i], Z[i]); bloque[i] = I[k] > 0.5 ? 1 : 0; cout[i] = 1 + 3 * Math.max(0, c.relief[k]); if (bloque[i] && occ[i]) tuer(i); }
      for (let e = 0; e < ne; e++) {
        const a = ea[e], b = eb[e], L = Math.hypot(X[a] - X[b], Z[a] - Z[b]) / esp; let ok = !bloque[a] && !bloque[b];
        for (let s = 1; ok && s < 6; s++) if (I[caseDe(X[a] + (X[b] - X[a]) * s / 6, Z[a] + (Z[b] - Z[a]) * s / 6)] > 0.5) ok = false;
        lE[e] = L; wE[e] = ok ? 1 / (Math.max(0.5, L) * (cout[a] + cout[b]) * 0.5) : 0;
      }
      sale = true;
    };
    function gestesVersPoints() { for (let i = 0; i < n; i++) { const k = caseDe(X[i], Z[i]); selN[i] = c.sel[k]; lumN[i] = c.lumiere[k]; } }
    function floconsVersPoints() { fl.fill(-1); c.flocons.forEach((f, k) => { f.points = []; for (let i = 0; i < n; i++) if (!bloque[i] && Math.hypot(X[i] - f.x, Z[i] - f.z) < Math.max(f.r, esp * 0.9)) { fl[i] = k; f.points.push(i); } if (!f.points.length) { let b = -1, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(X[i] - f.x, Z[i] - f.z); if (!bloque[i] && d < bd) { bd = d; b = i; } } if (b >= 0) { fl[b] = k; f.points.push(b); } } }); }
    for (let i = 0; i < n; i++) {
      const u = X[i] / ech, v = Z[i] / ech;
      Tp[i] = R.percee + R.perceeVar * Math.pow(0.62 * BL.bruit(u / 0.75, v / 0.75, 0, graine + 1) + 0.38 * BL.bruit(u / 0.33, v / 0.33, 5, graine + 2), 1.6) * 1.35;
      ox[i] = esp * R.ondule * (BL.bruit(u / 0.9, v / 0.9, 3, graine + 6) - 0.5); oz[i] = esp * R.ondule * (BL.bruit(u / 0.9, v / 0.9, 7, graine + 7) - 0.5);
      dOm[i] = (BL.bruit(u / 4.5, v / 4.5, 0, graine + 3) - 0.5) * 2;
    }

    // --- vie et mort d'un point
    function occuper(j, i) {
      occ[j] = 1; pont[j] = 0; age[j] = 0; prog[j] = 0; m[j] = 0; lie[j] = i >= 0 ? lie[i] : 0; p2[j] = i >= 0 ? p2[i] : 0; sale = true;
      if (i >= 0) { phi[j] = phi[i]; p[j] = p[i]; }
      for (let k = deb[j]; k < deb[j + 1]; k++) { const e = ar[k]; D[e] = 0; Q[e] = 0; q[e] = 0; net[e] = 0; Q2[e] = 0; qVu[e] = 0; }
    }
    function tuer(i) {
      let b = -1, bm = -1; for (let k = deb[i]; k < deb[i + 1]; k++) { const j = vois[k]; if (occ[j] && wE[ar[k]] > 0 && m[j] > bm) { bm = m[j]; b = j; } }
      if (b >= 0) m[b] += m[i]; else c.bilan.perdu += m[i];
      m[i] = 0; occ[i] = 0; elan[i] = 0; trace[i] = 1; sale = true;
      for (let k = deb[i]; k < deb[i + 1]; k++) { const e = ar[k]; D[e] = 0; Q[e] = 0; q[e] = 0; net[e] = 0; Q2[e] = 0; qVu[e] = 0; }
    }
    /* Peut-on ôter ce point sans rompre le corps ? Ses voisins vivants doivent former un seul arc ; sinon on cherche un autre chemin (rare, compté). */
    let recherches = 0;
    function detachable(i) {
      let arcs = 0, vivants = 0; const f = deb[i + 1]; let av = occ[vois[f - 1]] && wE[ar[f - 1]] > 0;
      for (let k = deb[i]; k < f; k++) { const o = occ[vois[k]] && wE[ar[k]] > 0; if (o) { vivants++; if (!av) arcs++; } av = o; }
      if (vivants < 2 || arcs < 2) return true;
      if (age[i] < Tp[i] + 45 || sD[i] > 0.5 || recherches > 0) return false;
      recherches = 1; const file = [], but = []; nMarque++; marque[i] = nMarque;
      for (let k = deb[i]; k < f; k++) if (occ[vois[k]] && wE[ar[k]] > 0) but.push(vois[k]);
      file.push(but[0]); marque[but[0]] = nMarque; let reste_ = but.length - 1;
      for (let u = 0; u < file.length && reste_ > 0; u++) { const a = file[u]; for (let k = deb[a]; k < deb[a + 1]; k++) { const j = vois[k]; if (occ[j] && marque[j] !== nMarque && wE[ar[k]] > 0) { marque[j] = nMarque; file.push(j); if (but.includes(j)) reste_--; } } }
      if (reste_ > 0) age[i] = Tp[i]; return reste_ === 0;
    }
    function refaire() {
      nL = 0; nA = 0; for (let i = 0; i < n; i++) if (occ[i]) liste[nL++] = i;
      for (let u = 0; u < nL; u++) { const i = liste[u]; for (let k = deb[i]; k < deb[i + 1]; k++) if (vois[k] > i && occ[vois[k]] && wE[ar[k]] > 0) aretes[nA++] = ar[k]; }
      sale = false;
      // voisinage tassé des seuls points vivants : la boucle de pression lit sa mémoire dans l'ordre
      let h = 0; for (let u = 0; u < nL; u++) { const i = liste[u]; cD[u] = h; for (let k = deb[i]; k < deb[i + 1]; k++) if (occ[vois[k]] && wE[ar[k]] > 0) { cV[h] = vois[k]; cE[h++] = ar[k]; } } cD[nL] = h;
    }

    function balayer(envers, b, dg, x, w) {
      if (!envers) for (let u = 0; u < nL; u++) { const i = liste[u]; let r = b[i]; for (let k = cD[u], f = cD[u + 1]; k < f; k++) r += cG[k] * x[cV[k]]; x[i] += w * (r / dg[i] - x[i]); }
      else for (let u = nL - 1; u >= 0; u--) { const i = liste[u]; let r = b[i]; for (let k = cD[u], f = cD[u + 1]; k < f; k++) r += cG[k] * x[cV[k]]; x[i] += w * (r / dg[i] - x[i]); }
    }
    // --- un pas
    function unPas() {
      const dt = DT, t = (c.t += dt); compteur++; recherches = 0;
      if (sale) refaire();
      const om = PI2 / R.periode;
      // phase : chaque région bat à son rythme, les voisines s'entraînent
      for (let u = 0; u < nL; u++) {
        const i = liste[u]; let s = 0, k0 = 0;
        for (let k = deb[i]; k < deb[i + 1]; k++) { const j = vois[k]; if (!occ[j] || !wE[ar[k]]) continue; let d = phi[j] - phi[i]; if (d > Math.PI) d -= PI2; else if (d < -Math.PI) d += PI2; s += d; k0++; }
        phi[i] += dt * (om * (1 + 0.2 * dOm[i] + 0.22 * elan[i] - (fl[i] >= 0 ? 0.12 : 0)) + (k0 ? R.couplage * s / k0 : 0));
        if (phi[i] > Math.PI) phi[i] -= PI2; else if (phi[i] < -Math.PI) phi[i] += PI2;
        volT[i] = 0; sD[i] = 0;
      }
      for (let a = 0; a < nA; a++) { const e = aretes[a], v = 0.05 * Math.sqrt(D[e]); volT[ea[e]] += v; volT[eb[e]] += v; sD[ea[e]] += D[e]; sD[eb[e]] += D[e]; }
      // épaisseur voulue
      for (let u = 0; u < nL; u++) {
        const i = liste[u]; age[i] += dt * (1 + 6 * selN[i] + 2 * lumN[i] * R.lumiere); elan[i] *= 1 - dt / 26;
        const nour = fl[i] >= 0 && c.flocons[fl[i]].reste > 0.02, T = Tp[i];
        const film = (0.46 + 0.62 * Math.exp(-age[i] / 11)) * (1 - liss(T - 5, T + 9, age[i]));
        mt[i] = (nour ? 0.95 : film * (1 - 0.9 * selN[i])) + volT[i];
        const jeune = Math.exp(-age[i] / 20), ik = 1 / (R.kVieux + (R.kFront - R.kVieux) * jeune);
        osc[i] = R.oscille * Math.cos(phi[i] + R.avance * jeune) * (nour ? 1.5 : 1); diag[i] = ik; rhs[i] = m[i] - mt[i] + osc[i] * ik; sort[i] = 0; ph[i] = jeune;
      }
      const lies = echanges(dt);
      for (let a = 0; a < nA; a++) {
        const e = aretes[a], i = ea[e], j = eb[e], mi = Math.min(m[i], m[j]);
        const g = coupe[e] > t ? 0 : dt * wE[e] * (0.12 + R.voile * mi * mi + D[e]); G[e] = g; diag[i] += g; diag[j] += g;
      }
      for (let h = 0; h < cD[nL]; h++) cG[h] = G[cE[h]];
      for (let s = 0; s < R.balayages; s++) {
        balayer(s & 1, rhs, diag, p, 1.25);
      }
      for (let a = 0; a < nA; a++) { const e = aretes[a], f = G[e] * (p[ea[e]] - p[eb[e]]); q[e] = f; if (f > 0) sort[ea[e]] += f; else sort[eb[e]] -= f; }
      for (let u = 0; u < nL; u++) { const i = liste[u]; sort[i] = sort[i] > m[i] * 0.8 ? m[i] * 0.8 / sort[i] : 1; }
      const lp = dt / 7;
      for (let a = 0; a < nA; a++) {
        const e = aretes[a], i = ea[e], j = eb[e]; let f = q[e]; f *= f > 0 ? sort[i] : sort[j]; m[i] -= f; m[j] += f; f /= dt; q[e] = f;
        const af = Math.abs(f), part = D[e] / (D[e] + 0.12 + R.voile * Math.min(m[i], m[j]) ** 2 + 0.6);
        Q[e] += (af - Q[e]) * lp; net[e] += (f - net[e]) * dt / 45;
        let vu = Q[e], plus = 0;
        if (lies && lie[i]) {                             // réserves reliées : c'est l'échange entre elles qui entretient les veines (Tero, loi linéaire : le court chemin gagne)
          const f2 = coupe[e] > t ? 0 : wE[e] * (0.1 + D[e]) * (p2[i] - p2[j]); Q2[e] += (Math.abs(f2) - Q2[e]) * lp; q[e] = f + f2; plus = R.gainEchange * Q2[e] * Q2[e] / (Q2[e] + R.finEchange); vu = R.voisinLie * Q[e] + R.netLie * Math.abs(net[e]);
        }
        qVu[e] += (q[e] - qVu[e]) * dt / 4;
        const ex = vu * (0.35 + 0.65 * part) - R.seuilTube, but = Math.min(R.maxTube, plus + (ex > 0 ? R.gainTube * Math.pow(ex, R.exposant) : 0));
        D[e] += (but - D[e]) * dt / (but > D[e] ? R.naitTube : R.meurtTube); if (D[e] < 0.2 && (pont[i] || pont[j]) && (pont[i] || sD[i] > 0.35) && (pont[j] || sD[j] > 0.35)) D[e] = Math.min(0.2, D[e] + dt * 0.2); if (D[e] < 1e-4) D[e] = 0;
      }
      croitre(dt, t); manger(dt); diete(dt); if (compteur % 120 === 0) for (const f of c.flocons) if (f.attendu && f.couvert < 0.3) tendre(f);   // il insiste jusqu'à l'atteindre
      // vieillesse, traces, forme des veines
      for (let u = 0; u < nL; u++) {
        const i = liste[u]; if (!occ[i]) continue; trace[i] = Math.min(1, trace[i] + dt / 20);
        if (age[i] > 9 && sD[i] < 0.35 && !(fl[i] >= 0 && c.flocons[fl[i]].reste > 0.02) && (((age[i] > Tp[i] + 4 && m[i] < 0.24) || age[i] > Tp[i] + 22 || m[i] < 0.15))) { if (detachable(i)) { tuer(i); continue; } pont[i] = 1; } else pont[i] = 0;
        let sx = 0, sz = 0, sw = 0; for (let k = deb[i]; k < deb[i + 1]; k++) { const d = D[ar[k]]; if (d > 0.05) { const j = vois[k], w = Math.pow(d, 0.8); sx += w * (X[j] + ddx[j] - X[i]); sz += w * (Z[j] + ddz[j] - Z[i]); sw += w; } }
        const r = dt * 1.6; if (sw > 0.2) { ddx[i] += (ox[i] + 0.96 * sx / sw - ddx[i]) * r; ddz[i] += (oz[i] + 0.96 * sz / sw - ddz[i]) * r; } else { ddx[i] *= 1 - r * 0.3; ddz[i] *= 1 - r * 0.3; }
        const dd = Math.hypot(ddx[i], ddz[i]), lim = esp * 1.5; if (dd > lim) { ddx[i] *= lim / dd; ddz[i] *= lim / dd; }
      }
      // odeur : relaxation par tiers, mucus qui s'efface très lentement
      const LAM = 0.0014, dep = compteur % 3;
      for (let i = dep; i < n; i += 3) {
        if (bloque[i]) continue; const k0 = fl[i];
        if (k0 >= 0) { const f = c.flocons[k0]; if (f.reste > 0.02 && !f.enveloppe) { odeur[i] = 1; continue; } }
        let s = 0, w = 0; for (let k = deb[i]; k < deb[i + 1]; k++) if (wE[ar[k]] > 0) { s += odeur[vois[k]]; w++; }
        if (w) odeur[i] = s / w * (1 - (occ[i] ? 0.02 : LAM) * (1 + 0.5 * (cout[i] - 1)));
        if (!occ[i]) { trace[i] *= 1 - 3 * dt / 260; prog[i] *= 1 - 3 * dt / 12; }
      }
      if (compteur % 15 === 0) composantes();
      if (c.rythmeChamps && compteur % c.rythmeChamps === 0) c.champs();
    }

    const ELL = 13;                                      // portée de l'odeur en mailles (accord avec LAM)
    function score(i, j, e, t) {
      const L = lE[e] * esp, dx = (X[j] - X[i]) / L, dz = (Z[j] - Z[i]) / L;
      const oi = Math.log(odeur[i] + 1e-6), oj = Math.log(odeur[j] + 1e-6), force = borne((oj + 11.5) / 9, 0, 1);
      const chim = borne((oj - oi) * ELL / lE[e] * 0.8, -1, 1.3) * force;
      const u = X[j] / ech, v = Z[j] / ech, lobe = (BL.bruit(u / 1.7, v / 1.7, t / 22, graine + 4) * 0.7 + BL.bruit(u / 0.55, v / 0.55, t / 9, graine + 5) * 0.3 - 0.5) * 2;
      const dir = dx * px[i] + dz * pz[i];
      let s = 0.5 + 1.05 * R.attrait * chim + R.lobes * lobe - 0.62 * R.traces * trace[j] * (1 - 0.6 * Math.max(0, chim)) - 4 * selN[j] - 1.5 * R.lumiere * lumN[j];
      if (fl[j] >= 0 && c.flocons[fl[j]].reste > 0.02) return Math.max(s, 0) + 1.4; return s * (0.25 + 0.75 * Math.max(0, dir));
    }
    function croitre(dt, t) {
      const v = R.vitesse * ech / esp; let nb = 0;
      for (let u = 0; u < nL; u++) {
        const i = liste[u]; if (elan[i] < 0.12 || m[i] < 0.14) continue;
        for (let k = deb[i]; k < deb[i + 1]; k++) {
          const j = vois[k], e = ar[k]; if (occ[j] || wE[e] === 0 || verrou[j] > t) continue;
          const s0 = score(i, j, e, t), s = (s0 - 0.55 * exigence) * 1.7; if (s <= 0) { prog[j] = Math.max(0, prog[j] - dt * 0.1); continue; }
          const grimpe = fl[j] >= 0 ? 0.4 : 1;
          prog[j] += dt * v * s * wE[e] * grimpe * liss(0.12, 0.5, m[i]) * liss(0.1, 0.45, elan[i]) * 0.85; nb++;
          if (prog[j] >= 1) {
            occuper(j, i); avances++;
            let gx = 0, gz = 0; for (let k2 = deb[j]; k2 < deb[j + 1]; k2++) if (!occ[vois[k2]] && wE[ar[k2]] > 0) { const w = (Math.log(odeur[vois[k2]] + 1e-6) - Math.log(odeur[j] + 1e-6)) * 4; gx += w * (X[vois[k2]] - X[j]) / esp; gz += w * (Z[vois[k2]] - Z[j]) / esp; }
            const g = Math.hypot(gx, gz); if (g > 1) { gx /= g; gz /= g; }
            let ax = px[i] * 0.8 + (X[j] - X[i]) / esp * 0.24 + gx * 0.18, az = pz[i] * 0.8 + (Z[j] - Z[i]) / esp * 0.24 + gz * 0.18; const a = Math.hypot(ax, az) || 1; px[j] = ax / a; pz[j] = az / a;
            elan[j] = borne(elan[i] + 0.22 * (s0 - exigence), 0, 1);
            const f = fl[j] >= 0 ? c.flocons[fl[j]] : null; if (f && !f.touche) { f.touche = true; dire('contact', f.x, f.z, { flocon: f.id }); }
          }
        }
      }
      if (compteur % 30 === 0) {
        if (avances < 0.55 * R.front * ech && t - dernierBourgeon > 6 && nL > 20) bourgeonner(t); exigence = borne(exigence + 0.05 * (avances * 0.4 / (R.front * ech) - 1), 0.2, 1.3); avances *= 0.6;
        for (const w of plaies) if (!w.fait && w.t < t) { w.fait = true; if (rnd.f() < 0.72) for (let u = 0; u < nL; u++) { const i = liste[u], ex = w.x - X[i], ez = w.z - Z[i], d = Math.hypot(ex, ez); if (d < 0.75 * ech + w.r && m[i] > 0.15) { elan[i] = 0.75; age[i] = Math.min(age[i], 4); px[i] = ex / (d + 1e-6); pz[i] = ez / (d + 1e-6); } } }
        plaies = plaies.filter((w) => !w.fait);
      }
    }
    /* le front s'est essoufflé : la matière revenue cherche ailleurs (le bord le plus prometteur se remet à pousser) */
    function bourgeonner(t) {
      let b = -1, bs = -9, dx = 0, dz = 0;
      for (let u = 0; u < nL; u++) {
        const i = liste[u]; let gx = 0, gz = 0, nb = 0, tr = 0, mal = 0; for (let k = deb[i]; k < deb[i + 1]; k++) { const j = vois[k]; if (!occ[j] && wE[ar[k]] > 0 && verrou[j] < t) { const w = 1 + 3 * Math.max(0, Math.log(odeur[j] + 1e-6) - Math.log(odeur[i] + 1e-6)); gx += w * (X[j] - X[i]); gz += w * (Z[j] - Z[i]); nb++; tr += trace[j]; mal += selN[j] + lumN[j]; } }
        if (!nb) continue; const g = Math.hypot(gx, gz) / esp;
        const s = borne(Math.log(odeur[i] + 1e-6) + 12, 0, 12) * 0.13 * R.attrait + m[i] * 0.9 + volT[i] - tr / nb * 1.1 * R.traces - mal * 2 + 0.25 * nb + rnd.f() * 0.55;
        if (s > bs) { bs = s; b = i; dx = gx / (g * esp + 1e-6); dz = gz / (g * esp + 1e-6); }
      }
      if (b < 0) return; dernierBourgeon = t;
      for (let u = 0; u < nL; u++) { const i = liste[u], d = Math.hypot(X[i] - X[b], Z[i] - Z[b]); if (d < 1.1 * ech) { elan[i] = 1; age[i] = Math.min(age[i], 3); px[i] = dx; pz[i] = dz; } }
      dire('hesite', X[b], Z[b]);
    }
    function manger(dt) {
      c.flocons.forEach((f) => {
        let co = 0; for (const i of f.points) if (occ[i] && m[i] > 0.12) co++; f.couvert = co / Math.max(1, f.points.length);
        if (f.couvert > 0.88 && !f.enveloppe) { f.enveloppe = true; dire('enveloppe', f.x, f.z, { flocon: f.id }); }
        if (f.couvert > 0.3 && f.reste > 0) {
          const a = f.eternel ? 0 : Math.min(f.reste, dt / 110 * f.couvert); f.reste -= a;
          const vol = a * f.points.length * 0.55; for (const i of f.points) if (occ[i]) m[i] += vol / Math.max(1, co) * (m[i] > 0.12 ? 1 : 0); if (co) c.bilan.mange += vol;
          if (a && f.reste <= 0) dire('vide', f.x, f.z, { flocon: f.id });
        }
      });
      // la part mangée se dépense lentement : le corps ne grossit pas sans fin
      const surplus = c.bilan.mange - c.bilan.respire - 0.5 * (c.bilan.depart + c.bilan.apporte); if (surplus > 0 && nL) { const part = surplus * dt / 200 / Math.max(1, masseTotale()); for (let u = 0; u < nL; u++) { const d = m[liste[u]] * part; m[liste[u]] -= d; c.bilan.respire += d; } }
    }
    function diete(dt) { if (!R.masseCible || c.t < R.dieteApres || masseTotale() <= R.masseCible || c.flocons.some((f) => f.attendu && f.couvert < 0.3)) return; for (let u = 0; u < nL; u++) { const i = liste[u]; if (sD[i] > (R.seuilDiete || 0.6) || (fl[i] >= 0 && c.flocons[fl[i]].reste > 0.02)) continue; const d = m[i] * dt / R.dieteTau; m[i] -= d; c.bilan.respire += d; } }
    function masseTotale() { let s = 0; for (let i = 0; i < n; i++) s += m[i]; return s; }
    /* Deux réserves reliées s'envoient leur contenu, chacune à son rythme ; la somme est nulle, rien ne se crée.
     * Pression à part (p2), sans élasticité : le courant se partage entre les routes selon leur seule résistance. */
    const s2 = F(n), d2_ = F(n);
    function echanges(dt) {
      const parts = {}; let oui = false;
      for (const f of c.flocons) { if (!f.enveloppe || !f.points.length) continue; let r = -1; for (const i of f.points) if (occ[i] && lie[i]) { r = comp[i]; break; } if (r < 0) continue; (parts[r] = parts[r] || []).push(f); }
      for (const r in parts) { const g = parts[r]; if (g.length < 2) continue; if (!oui) { oui = true; for (let u = 0; u < nL; u++) s2[liste[u]] = 0; } let s = 0; g.forEach((f) => { f.I = Math.sin(PI2 * c.t / (R.periode * (0.8 + 0.37 * ((f.num * 0.618) % 1))) + f.num * 2.4); s += f.I; }); const A = R.echange * Math.sqrt(2 / g.length);
        g.forEach((f) => { const nb = f.points.reduce((a, i) => a + (occ[i] & lie[i]), 0); for (const i of f.points) if (occ[i] && lie[i]) s2[i] += A * (f.I - s / g.length) / nb; }); }
      if (!oui) return false;
      for (let u = 0; u < nL; u++) { const i = liste[u]; let d = lie[i] ? 1e-4 : 1; for (let k = cD[u], f = cD[u + 1]; k < f; k++) { const e = cE[k], g = lie[i] && coupe[e] <= c.t ? wE[e] * (0.1 + D[e]) : 0; cG[k] = g; d += g; } d2_[i] = d; }
      for (let s = 0; s < R.balayages; s++) balayer(s & 1, s2, d2_, p2, 1.6);
      return true;
    }
    let ecart = 0;                                       // reliquat des bornes, rendu à tout le corps : conservation exacte
    function rendreEcart() { if (nL && Math.abs(ecart) > 1e-9) { const M0 = masseTotale(), f = 1 - ecart / M0; for (let u = 0; u < nL; u++) m[liste[u]] *= f; ecart = 0; } }

    function composantes() {
      rendreEcart(); if (sale) refaire(); const avant = Int32Array.from(comp); for (let u = 0; u < nL; u++) comp[liste[u]] = liste[u];
      const tr = (i) => { while (comp[i] !== i) { comp[i] = comp[comp[i]]; i = comp[i]; } return i; };
      for (let a = 0; a < nA; a++) { const e = aretes[a]; if (coupe[e] > c.t) continue; const i = tr(ea[e]), j = tr(eb[e]); if (i !== j) { if (i < j) comp[j] = i; else comp[i] = j; } }
      const cpt = {}; for (let i = 0; i < n; i++) { if (!occ[i]) { comp[i] = -1; continue; } comp[i] = tr(i); const k = comp[i]; const o = cpt[k] || (cpt[k] = { nb: 0, anc: {}, i }); o.nb++; if (avant[i] >= 0) o.anc[avant[i]] = (o.anc[avant[i]] || 0) + 1; }
      for (const k in cpt) { const a = Object.keys(cpt[k].anc).filter((r) => cpt[k].anc[r] > 12); if (a.length > 1) dire('fusion', X[cpt[k].i], Z[cpt[k].i]); }
      c.morceaux = Object.keys(cpt).length;
      { const nbF = {}; for (const f of c.flocons) if (f.enveloppe) { for (const i of f.points) if (occ[i]) { nbF[comp[i]] = (nbF[comp[i]] || 0) + 1; break; } } for (let u = 0; u < nL; u++) { const i = liste[u], o = nbF[comp[i]] > 1 ? 1 : 0; if (!o) p2[i] = 0; lie[i] = o; } }
      const env = c.flocons.filter((f) => f.enveloppe), compF = (f) => { for (const i of f.points) if (occ[i]) return comp[i]; return -1; };
      for (let a = 0; a < env.length; a++) for (let b = a + 1; b < env.length; b++) { const ka = compF(env[a]), kb = compF(env[b]), cle = env[a].id + '|' + env[b].id, ok = ka >= 0 && ka === kb; if (ok && !reliees[cle]) { reliees[cle] = 1; dire('relie', (env[a].x + env[b].x) / 2, (env[a].z + env[b].z) / 2, { a: env[a].id, b: env[b].id }); } else if (!ok && reliees[cle]) { delete reliees[cle]; dire('separe', (env[a].x + env[b].x) / 2, (env[a].z + env[b].z) / 2, { a: env[a].id, b: env[b].id }); } }
      // l'inversion du courant, prise sur le plus gros tube
      let em = -1, dm = 1.5; for (let a = 0; a < nA; a++) if (D[aretes[a]] > dm) { dm = D[aretes[a]]; em = aretes[a]; }
      if (em >= 0 && em === c.temoin) { const s = Math.sign(qVu[em]); if (s && c.sensTemoin && s !== c.sensTemoin) dire('inversion', X[ea[em]], Z[ea[em]]); if (s) c.sensTemoin = s; } else if (c.temoin == null || !D[c.temoin] || D[c.temoin] < 0.5 * dm) { c.temoin = em; c.sensTemoin = 0; }
      else { const s = Math.sign(qVu[c.temoin]); if (s && c.sensTemoin && s !== c.sensTemoin) dire('inversion', X[ea[c.temoin]], Z[ea[c.temoin]]); if (s) c.sensTemoin = s; }
    }

    // --- champs lisibles sur la grille
    c.champs = function () {
      const cel = S.cel, po = S.poids, N = nx * nz, ma = c.masse, vo = c.voile, ph = c.phase, tr = c.trace;
      for (let i = 0; i < n; i++) sort[i] = occ[i] ? Math.max(pont[i] ? 0.05 : 0.21 * Math.min(1, age[i] / 3), m[i] - volT[i] * 0.8) : 0.10 * liss(0.2, 1, prog[i]);
      for (let k = 0, o = 0; k < N; k++, o += 3) {
        const a = cel[o], b = cel[o + 1], d = cel[o + 2], u = po[o], v = po[o + 1], w = po[o + 2];
        vo[k] = u * sort[a] + v * sort[b] + w * sort[d]; ma[k] = u * m[a] + v * m[b] + w * m[d]; tr[k] = u * trace[a] + v * trace[b] + w * trace[d]; ph[k] = u > v ? (u > w ? phi[a] : phi[d]) : (v > w ? phi[b] : phi[d]);
      }
      const ve = c.veine, de = c.debit; ve.fill(0); de.fill(0);
      for (let a = 0; a < nA; a++) {
        const e = aretes[a]; if (D[e] < 0.05) continue; const i = ea[e], j = eb[e], r = c.rayonDe(D[e]), x1 = X[i] + ddx[i] + l / 2, z1 = Z[i] + ddz[i] + pr / 2, x2 = X[j] + ddx[j] + l / 2, z2 = Z[j] + ddz[j] + pr / 2, pas = Math.max(2, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / pasG * 1.5)), k0 = Math.floor(r / pasG);
        for (let s = 0; s <= pas; s++) { const gx = Math.floor((x1 + (x2 - x1) * s / pas) / pasG), gz = Math.floor((z1 + (z2 - z1) * s / pas) / pasG); for (let v = -k0; v <= k0; v++) for (let u = -k0; u <= k0; u++) { const I = gx + u, J = gz + v; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const k = J * nx + I; if (r > ve[k]) { ve[k] = r; de[k] = qVu[e]; } } }
      }
    };
    c.rayonDe = (d) => R.rayon * ech * Math.pow(d, 0.25);

    /* Tubes pour le dessin : 12 nombres par tube (ax,az, bx,bz, directions (unitaires) en a et en b ; la courbe d'Hermite les multiplie par |ab|, rayon a, rayon b (négatif : bout libre, à arrondir), débit, contraction -1..1).
     * liens : point a, point b, numéro de l'arête (stable), pour les granules.
     * Les deux plus gros tubes d'un point partagent leur tangente : la veine passe sans cassure, les petites s'y jettent. */
    let tamp = F(12 * 4096), liens = new Int32Array(3 * 4096); const n1 = new Int32Array(n), n2 = new Int32Array(n), sr = F(n), lx = F(n), lz = F(n), tx_ = F(n), tz_ = F(n);
    c.tubes = function (rMin) {
      if (sale) refaire(); rMin = rMin || 0.012 * ech; const dMin = Math.pow(rMin / (R.rayon * ech), 4); let nb = 0;
      for (let u = 0; u < nL; u++) { const i = liste[u]; let a = -1, b = -1, da = 0, db = 0; for (let k = deb[i]; k < deb[i + 1]; k++) { const d = D[ar[k]]; if (d < dMin || !occ[vois[k]]) continue; if (d > da) { b = a; db = da; a = k; da = d; } else if (d > db) { b = k; db = d; } } n1[i] = a; n2[i] = b; }
      // les veines épaisses sont lissées le long de leur fil (les petites suivent) : ni pli ni coude vif
      for (let u = 0; u < nL; u++) { const i = liste[u]; lx[i] = X[i] + ddx[i]; lz[i] = Z[i] + ddz[i]; }
      for (let s = 0; s < 7; s++) {
        for (let u = 0; u < nL; u++) { const i = liste[u], a = n1[i], b = n2[i]; if (b < 0) { sr[i] = 0; continue; } const da = D[ar[a]], db = D[ar[b]], k = 0.5 * liss(0.1, 0.35, db / da) * borne(c.rayonDe(db) / (0.055 * ech), 0.25, 1), j = vois[a], v = vois[b]; sr[i] = k; tx_[i] = (lx[j] + lx[v]) * 0.5; tz_[i] = (lz[j] + lz[v]) * 0.5; }
        for (let u = 0; u < nL; u++) { const i = liste[u], k = sr[i]; if (k > 0) { lx[i] += (tx_[i] - lx[i]) * k; lz[i] += (tz_[i] - lz[i]) * k; } }
      }
      if (tamp.length < 12 * nA) { tamp = F(12 * nA + 2400); liens = new Int32Array(3 * nA + 600); }
      const O = tamp;
      const bout = (i, j, k, d, o, io, s) => {            // tangente (dans le sens a->b) et rayon au point i
        const xi = lx[i], zi = lz[i], a = n1[i], b = n2[i]; let tx, tz, r;
        const autre = ar[a] === k ? b : (b >= 0 && ar[b] === k ? a : -1);
        const cx = lx[j] - xi, cz = lz[j] - zi, d2 = autre >= 0 ? D[ar[autre]] : 0;
        if (autre >= 0 && Math.min(d, d2) > 0.1 * Math.max(d, d2)) { const v = vois[autre]; tx = lx[j] - lx[v]; tz = lz[j] - lz[v]; r = c.rayonDe((d + D[ar[autre]]) * 0.5); }
        else { tx = cx; tz = cz; r = -c.rayonDe(d) * (b >= 0 ? 1.05 : 0.8); }
        const g = s / (Math.hypot(tx, tz) + 1e-9); O[o + (io ? 6 : 4)] = tx * g; O[o + (io ? 7 : 5)] = tz * g; O[o + 8 + io] = r * (1 + 0.07 * Math.cos(phi[i]));
      };
      for (let a = 0; a < nA; a++) {
        const e = aretes[a], d = D[e]; if (d < dMin) continue; const i = ea[e], j = eb[e], o = nb * 12;
        O[o] = lx[i]; O[o + 1] = lz[i]; O[o + 2] = lx[j]; O[o + 3] = lz[j];
        bout(i, j, e, d, o, 0, 1); bout(j, i, e, d, o, 1, -1);
        // barreau entre deux grosses veines : il conduit, mais il est noyé dans le voile
        const mi = Math.min(D[ar[n1[i]]], D[ar[n1[j]]]), barre = ar[n1[i]] !== e && ar[n1[j]] !== e ? liss(0.05, 0.3, d / mi) : 1;
        const f = liss(rMin, rMin * 1.8, c.rayonDe(d)) * (n2[i] >= 0 && n2[j] >= 0 ? barre : 1); if (f < 0.05) continue; O[o + 8] *= f; O[o + 9] *= f; O[o + 10] = qVu[e]; O[o + 11] = Math.cos(phi[i]); liens[nb * 3] = i; liens[nb * 3 + 1] = j; liens[nb * 3 + 2] = e; nb++;
      }
      return { nb, donnees: O.subarray(0, nb * 12), liens: liens.subarray(0, nb * 3) };
    };
    /* Graphe des veines : chaînes entre carrefours, pour l'autorail et le labyrinthe. */
    c.graphe = function (rMin) {
      if (sale) refaire(); rMin = rMin || 0.03 * ech; const dMin = Math.pow(rMin / (R.rayon * ech), 4), v = {}, ok = (k) => D[ar[k]] >= dMin && occ[vois[k]];
      for (let a = 0; a < nA; a++) { const e = aretes[a]; if (D[e] >= dMin) { (v[ea[e]] = v[ea[e]] || []).push(e); (v[eb[e]] = v[eb[e]] || []).push(e); } }
      const noeuds = [], num = {}, out = [], vu = new Set(), N = (i) => { if (num[i] == null) { num[i] = noeuds.length; noeuds.push({ x: X[i] + ddx[i], z: Z[i] + ddz[i], point: i, flocon: fl[i] >= 0 ? c.flocons[fl[i]].id : null }); } return num[i]; };
      const suivre = (i0, e0) => { const pts = [[X[i0] + ddx[i0], Z[i0] + ddz[i0]]]; let i = i0, e = e0, r = 0, L = 0, f = 0, nb = 0; for (;;) { vu.add(e); const j = ea[e] === i ? eb[e] : ea[e]; r += c.rayonDe(D[e]); f += ea[e] === i ? qVu[e] : -qVu[e]; nb++; L += Math.hypot(X[j] + ddx[j] - X[i] - ddx[i], Z[j] + ddz[j] - Z[i] - ddz[i]); pts.push([X[j] + ddx[j], Z[j] + ddz[j]]); i = j; if (v[j].length !== 2 || j === i0) break; const s = v[j][0] === e ? v[j][1] : v[j][0]; if (vu.has(s)) break; e = s; } out.push({ a: N(i0), b: N(i), points: pts, rayon: r / nb, longueur: L, debit: f / nb, vivante: true }); };
      for (const s in v) if (v[s].length !== 2) for (const e of v[s]) if (!vu.has(e)) suivre(+s, e);
      for (const s in v) for (const e of v[s]) if (!vu.has(e)) suivre(+s, e);
      return { noeuds, aretes: out };
    };

    // --- gestes
    c.nourrir = function (x, z, r, plus) { const f = Object.assign({ id: 'f' + idSuivant, num: idSuivant++, x, z, r: r || 0.6, reste: 1, couvert: 0, enveloppe: false, touche: false }, plus); c.flocons.push(f); floconsVersPoints(); for (const i of f.points) if (occ[i]) { age[i] = 0; f.touche = true; } if (R.masseCible && c.t > R.dieteApres && !f.touche) tendre(f); return f.id; };
    /* à la diète, un nouveau repas se sent de loin : la veine la plus proche regonfle et pousse un bras vers lui */
    function tendre(f) { f.attendu = 1; let b = -1, bd = 1e9; for (let i = 0; i < n; i++) if (occ[i]) { const d = Math.hypot(X[i] - f.x, Z[i] - f.z); if (d < bd) { bd = d; b = i; } } if (b < 0) return; for (let i = 0; i < n; i++) if (occ[i] && Math.hypot(X[i] - X[b], Z[i] - Z[b]) < 1.2) { const ex = f.x - X[i], ez = f.z - Z[i], d = Math.hypot(ex, ez) || 1; elan[i] = 1; age[i] = Math.min(age[i], 2); px[i] = ex / d; pz[i] = ez / d; m[i] += 0.5; c.bilan.apporte += 0.5; } dernierBourgeon = c.t; sale = true; }
    c.retirer = function (id) { const k = c.flocons.findIndex((f) => f.id === id); if (k < 0) return; for (const i of c.flocons[k].points) { odeur[i] = 0; age[i] = Math.max(age[i], 12); } c.flocons.splice(k, 1); for (const cle in reliees) if (cle.split('|').includes(id)) delete reliees[cle]; floconsVersPoints(); };
    c.deplacer = function (id, x, z) { const f = c.flocons.find((g) => g.id === id); if (!f) return; for (const i of f.points) odeur[i] = 0; f.x = x; f.z = z; f.enveloppe = f.touche = false; for (const cle in reliees) if (cle.split('|').includes(id)) delete reliees[cle]; floconsVersPoints(); };
    function peindre(ch, x, z, r, v, mode) { const x0 = Math.floor((x - r + l / 2) / pasG), x1 = Math.ceil((x + r + l / 2) / pasG), z0 = Math.floor((z - r + pr / 2) / pasG), z1 = Math.ceil((z + r + pr / 2) / pasG); for (let j = Math.max(0, z0); j <= Math.min(nz - 1, z1); j++) for (let i = Math.max(0, x0); i <= Math.min(nx - 1, x1); i++) { const d = Math.hypot((i + 0.5) * pasG - l / 2 - x, (j + 0.5) * pasG - pr / 2 - z), k = 1 - liss(r * 0.6, r, d), o = j * nx + i; ch[o] = mode === 'gomme' ? ch[o] * (1 - k) : Math.max(ch[o], v * k); } }
    c.saler = function (ligne, r) { r = r || 0.3 * ech; for (let k = 0; k < ligne.length; k++) { const a = ligne[Math.max(0, k - 1)], b = ligne[k], nb = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (r * 0.5))); for (let s = 0; s <= nb; s++) peindre(c.sel, a[0] + (b[0] - a[0]) * s / nb, a[1] + (b[1] - a[1]) * s / nb, r, 1); } gestesVersPoints(); };
    c.gommer = function (x, z, r) { peindre(c.sel, x, z, r, 0, 'gomme'); for (let i = 0; i < n; i++) if (!occ[i] && Math.hypot(X[i] - x, Z[i] - z) < r) trace[i] = 0; gestesVersPoints(); };
    c.eclairer = function (x, z, r, force) { c.lumiere.fill(0); if (r > 0) peindre(c.lumiere, x, z, r, force == null ? 1 : force); gestesVersPoints(); };
    c.couper = function (x1, z1, x2, z2, large) {
      const r = (large || 0.12) * ech; let nb = 0, cx = 0, cz = 0; if (sale) refaire();
      const cr = (ax, az, bx, bz, px_, pz_) => (bx - ax) * (pz_ - az) - (bz - az) * (px_ - ax);
      for (let a = 0; a < nA; a++) { const e = aretes[a], i = ea[e], j = eb[e], xi = X[i] + ddx[i], zi = Z[i] + ddz[i], xj = X[j] + ddx[j], zj = Z[j] + ddz[j]; if (cr(x1, z1, x2, z2, xi, zi) * cr(x1, z1, x2, z2, xj, zj) < 0 && cr(xi, zi, xj, zj, x1, z1) * cr(xi, zi, xj, zj, x2, z2) < 0) { if (D[e] > 0.4) nb++; cx += (xi + xj) / 2; cz += (zi + zj) / 2; coupe[e] = c.t + 9; D[e] = Q[e] = q[e] = 0; } }
      let touche = 0; for (let u = 0; u < nL; u++) { const i = liste[u], d = distSeg(X[i] + ddx[i], Z[i] + ddz[i], x1, z1, x2, z2); if (d < r + esp * 0.4) { tuer(i); verrou[i] = c.t + 8; touche++; } else if (d < 0.5 * ech) { elan[i] = 0; } }
      if (touche) { const x = (x1 + x2) / 2, z = (z1 + z2) / 2; plaies.push({ x, z, r: Math.min(1.2 * ech, Math.hypot(x2 - x1, z2 - z1) / 2), t: c.t + 8, fait: false }); dire('coupure', x, z, { tubes: nb }); refaire(); composantes(); }
      return touche;
    };
    c.fragment = function (x, z, r, ep) {                 // ep : épaisseur de départ (1,05 = pastille charnue, 0,4 = voile)
      ep = ep || 1.05;
      let nb = 0; const nx1 = [], ang = rnd.f() * 9;
      for (let i = 0; i < n; i++) { const ex = X[i] - x, ez = Z[i] - z, d = Math.hypot(ex, ez), a = Math.atan2(ez, ex), rr = r * (0.88 + 0.24 * BL.bruit(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + ang, c.t, graine + 8)); if (d < rr && !bloque[i] && !occ[i]) { occuper(i, -1); m[i] = ep; phi[i] = Math.PI * BL.bruit(X[i] / 3, Z[i] / 3, 1, graine + 9); age[i] = 8 * (1 - d / rr); elan[i] = 0.1; px[i] = ex / (d + 1e-6); pz[i] = ez / (d + 1e-6); nb += ep; nx1.push(i); } }
      if (c.t > 0) c.bilan.apporte += nb; else c.bilan.depart += nb; dernierBourgeon = c.t - 5; sale = true; refaire(); return nx1.length;
    };
    c.masseTotale = masseTotale;
    c.attendu = () => c.bilan.depart + c.bilan.apporte + c.bilan.mange - c.bilan.respire - c.bilan.perdu;
    c.etatCourt = () => ({ t: c.t, points: nL, tubes: nA, morceaux: c.morceaux || 1, masse: masseTotale() + 0, attendu: c.attendu() });

    c.pas = function (dt) { c.reste = Math.min(c.reste + dt, 0.5); let k = 0; while (c.reste >= DT - 1e-9) { c.reste -= DT; unPas(); k++; } return k; };
    c.avancer = function (s) { const N = Math.round(s / DT); for (let k = 0; k < N; k++) unPas(); };

    c.photo = function () { const et = {}; for (const k in E) et[k] = E[k].slice(); return { graine, l, p: pr, n, etat: et, sel: c.sel.slice(), lumiere: c.lumiere.slice(), flocons: c.flocons.map((f) => { const g = Object.assign({}, f); delete g.points; return g; }), t: c.t, reste: c.reste, bilan: Object.assign({}, c.bilan), div: { exigence, hasard: rnd.etat, plaies: plaies.map((w) => Object.assign({}, w)), dernierBourgeon, avances, compteur, idSuivant, ecart, reliees: Object.assign({}, reliees), temoin: c.temoin, sens: c.sensTemoin } }; };
    c.reprendre = function (f) { if (f.n !== n || f.graine !== graine) throw new Error('photo d’un autre corps'); for (const k in E) E[k].set(f.etat[k]); c.sel.set(f.sel); c.lumiere.set(f.lumiere); c.flocons = f.flocons.map((g) => Object.assign({}, g)); c.t = f.t; c.reste = f.reste; c.bilan = Object.assign({}, f.bilan); const d = f.div; rnd.etat = d.hasard; exigence = d.exigence; plaies = d.plaies.map((w) => Object.assign({}, w)); dernierBourgeon = d.dernierBourgeon; avances = d.avances; compteur = d.compteur; idSuivant = d.idSuivant; ecart = d.ecart; reliees = Object.assign({}, d.reliees); c.temoin = d.temoin; c.sensTemoin = d.sens; floconsVersPoints(); gestesVersPoints(); refaire(); c.champs(); };

    c.terrain(); lire(M.sel, c.sel); lire(M.lumiere, c.lumiere); gestesVersPoints();
    for (const f of (M.flocons || [])) c.nourrir(f.x, f.z, f.r, f);
    for (const f of (o.fragments || M.fragments || [])) c.fragment(f.x, f.z, f.r, f.e);
    c.champs();
    return c;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BL;
}, typeof globalThis !== 'undefined' ? globalThis : this);
