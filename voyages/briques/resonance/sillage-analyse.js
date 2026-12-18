/* Sillage — analyse du fichier : FFT maison, sonie, attaques, tempo, tonalité, sections et récurrences (MFCC de Meyda),
   hauteurs (pitchy) ; l'analyse complète d'un fichier tourne en tâche de fond par tranches (analyserEnFile), avec une barre de progression.
   Contient aussi les petits formats d'affichage (durée, fréquence, note). Analyse propre à Sillage, gardée telle quelle en P0. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { borner, versDb } = interne;

  const FFT_TAILLE = 1024;
  const BANDES_ANALYSE = 48;
  const FENETRE_HAUTEUR = 2048;
  const NB_MFCC = 13;
  function preparerTablesFft(i) {
    const f = new Float32Array(i / 2);
    const l = new Float32Array(i / 2);
    for (let b = 0; b < i / 2; b++) {
      f[b] = Math.cos((Math.PI * -2 * b) / i);
      l[b] = Math.sin((Math.PI * -2 * b) / i);
    }
    const s = Math.log2(i);
    const m = new Uint32Array(i);
    for (let b = 0; b < i; b++) {
      let h = b;
      let v = 0;
      for (let p = 0; p < s; p++) {
        v = (v << 1) | (h & 1);
        h >>= 1;
      }
      m[b] = v;
    }
    const r = new Float32Array(i);
    for (let b = 0; b < i; b++) {
      r[b] = 0.5 - Math.cos((Math.PI * 2 * b) / (i - 1)) * 0.5;
    }
    return {
      cos: f,
      sin: l,
      reverse: m,
      window: r,
    };
  }
  const tablesFft = preparerTablesFft(FFT_TAILLE);
  const fftReel = new Float32Array(FFT_TAILLE);
  const fftImag = new Float32Array(FFT_TAILLE);
  const fftMagnitude = new Float32Array(FFT_TAILLE / 2);
  const fluxCourant = new Float32Array(FFT_TAILLE / 2);
  const fluxPrecedent = new Float32Array(FFT_TAILLE / 2);
  function calculerFft() {
    for (let i = 0; i < FFT_TAILLE; i++) {
      const f = tablesFft.reverse[i];
      if (f > i) {
        let l = fftReel[i];
        fftReel[i] = fftReel[f];
        fftReel[f] = l;
        l = fftImag[i];
        fftImag[i] = fftImag[f];
        fftImag[f] = l;
      }
    }
    for (let i = 2; i <= FFT_TAILLE; i <<= 1) {
      const f = i >> 1;
      const l = FFT_TAILLE / i;
      for (let s = 0; s < FFT_TAILLE; s += i) {
        for (let m = 0; m < f; m++) {
          const r = tablesFft.cos[m * l];
          const b = tablesFft.sin[m * l];
          const h = s + m;
          const v = h + f;
          const p = fftReel[v] * r - fftImag[v] * b;
          const A = fftReel[v] * b + fftImag[v] * r;
          fftReel[v] = fftReel[h] - p;
          fftImag[v] = fftImag[h] - A;
          fftReel[h] += p;
          fftImag[h] += A;
        }
      }
    }
    for (let i = 0; i < FFT_TAILLE / 2; i++) {
      fftMagnitude[i] = Math.hypot(fftReel[i], fftImag[i]) / (FFT_TAILLE / 4);
    }
  }
  function moyenne(i, f = 0, l = i.length) {
    let s = 0;
    const m = Math.max(0, l - f);
    for (let r = f; r < l; r++) {
      s += i[r];
    }
    if (m) {
      return s / m;
    } else {
      return 0;
    }
  }
  function ecartType(i) {
    const f = moyenne(i);
    let l = 0;
    for (let s = 0; s < i.length; s++) {
      l += (i[s] - f) ** 2;
    }
    if (i.length) {
      return Math.sqrt(l / i.length);
    } else {
      return 0;
    }
  }
  function quantile(i, f) {
    if (!i.length) {
      return 0;
    }
    const l = Float64Array.from(i).sort();
    return l[Math.min(l.length - 1, Math.max(0, Math.floor(f * (l.length - 1))))];
  }
  function mediane(i) {
    if (i.length) {
      return quantile(i, 0.5);
    } else {
      return 0;
    }
  }
  const NOMS_NOTES = ["do", "do♯", "ré", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"];
  const COULEURS_ETATS = [
    "#7d857c",
    "#ffb27b",
    "#a8eacd",
    "#d9c7a3",
    "#8ab8c8",
    "#c9df91",
    "#ff866d",
    "#c6a6e8",
    "#f2d59f",
    "#6fc2b0",
    "#e8a0b8",
  ];
  function estimerTempo(i, f, l, s, m) {
    const r = s - l;
    const b = Math.floor((60 / 200) * f);
    const h = Math.min(Math.ceil((60 / 50) * f), Math.floor(r / 2));
    if (r < f * 3 || h <= b + 2) {
      return {
        bpm: null,
        confidence: 0,
        clarity: 0,
      };
    }
    const v = new Float32Array(r);
    const p = moyenne(i, l, s);
    for (let _ = 0; _ < r; _++) {
      v[_] = i[l + _] - p;
    }
    let A = 0;
    for (let _ = 0; _ < r; _++) {
      A += v[_] * v[_];
    }
    if (A < 1e-9) {
      return {
        bpm: null,
        confidence: 0,
        clarity: 0,
      };
    }
    const u = new Float32Array(h + 2);
    for (let _ = b - 1; _ <= h + 1; _++) {
      let P = 0;
      for (let B = 0; B + _ < r; B++) {
        P += v[B] * v[B + _];
      }
      u[_] = (P / A) * (r / (r - _));
    }
    let c = -1;
    let o = 0;
    for (let _ = b; _ <= h; _++) {
      const P = (f * 60) / _;
      const B = Math.exp((Math.log2(P / 120) / 0.9) ** 2 * -0.5);
      const W = _ * 2 <= h + 1 ? Math.max(0, u[Math.min(u.length - 1, _ * 2)]) * 0.5 : 0;
      const j = (u[_] + W) * B;
      if (u[_] >= u[_ - 1] && u[_] >= u[_ + 1] && j > c) {
        c = j;
        o = _;
      }
    }
    if (!o) {
      return {
        bpm: null,
        confidence: 0,
        clarity: 0,
      };
    }
    const g = u[o - 1];
    const y = u[o];
    const E = u[o + 1];
    const N = (g - E) / ((g - y * 2 + E) * 2 || 1);
    let L = o + borner(N, -0.5, 0.5);
    const M = Math.round(o / 2);
    if (M >= b && (f * 60) / L < 95 && u[M] > u[o] * 0.28 && u[M] >= u[M - 1] && u[M] >= u[M + 1]) {
      L = L / 2;
    }
    const D = Math.max(y, u[Math.round(L)] ?? 0);
    const O = borner((D - 0.2) / 0.32) * borner((m - 4) / 6);
    const R = Math.round(((f * 60) / L) * 2) / 2;
    if (O < 0.25) {
      return {
        bpm: null,
        confidence: O,
        clarity: D,
      };
    } else {
      return {
        bpm: R,
        confidence: O,
        clarity: D,
      };
    }
  }
  const PROFIL_TONAL_MAJEUR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const PROFIL_TONAL_MINEUR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  function correlationPearson(i, f) {
    const l = moyenne(i);
    const s = moyenne(f);
    let m = 0;
    let r = 0;
    let b = 0;
    for (let h = 0; h < i.length; h++) {
      m += (i[h] - l) * (f[h] - s);
      r += (i[h] - l) ** 2;
      b += (f[h] - s) ** 2;
    }
    return m / (Math.sqrt(r * b) || 1);
  }
  async function analyserFichier(i, f, l) {
    fluxPrecedent.fill(0);
    const s = i.sampleRate;
    const m = i.length;
    const r = i.getChannelData(0);
    const b = i.numberOfChannels > 1 ? i.getChannelData(1) : r;
    const h = new Float32Array(m);
    for (let Q = 0; Q < m; Q++) {
      h[Q] = (r[Q] + b[Q]) * 0.5;
    }
    const v = Math.round(s / 100);
    const p = Math.max(1, Math.floor(m / v));
    const A = new Float32Array(p);
    const u = new Float32Array(p);
    let c = -20;
    let o = -20;
    for (let Q = 0; Q < p; Q++) {
      let ie = 0;
      let be = 0;
      const pe = Q * v;
      for (let _e = pe; _e < pe + v && _e < m; _e++) {
        const We = h[_e];
        const nt = We - (_e > 0 ? h[_e - 1] : 0);
        ie += We * We;
        be += nt * nt;
      }
      const we = Math.log(ie / v + 1e-10);
      const ye = Math.log(be / v + 1e-10);
      u[Q] = Math.log10(ie / v + 1e-12) * 10;
      A[Q] = Math.max(0, we - c) * 0.4 + Math.max(0, ye - o);
      c = we;
      o = ye;
    }
    const g = quantile(u, 0.1);
    for (let Q = 0; Q < p; Q++) {
      const ie = borner((u[Q] - Math.max(g + 8, -62)) / 12);
      A[Q] *= ie;
    }
    const y = new Float32Array(p);
    {
      let Q = 0;
      const ie = 50;
      for (let be = 0; be < p; be++) {
        Q += A[be];
        if (be >= ie) {
          Q -= A[be - ie];
        }
        y[be] = Math.max(0, A[be] - Q / Math.min(be + 1, ie));
      }
    }
    const E = Math.max(512, Math.ceil((m - FFT_TAILLE) / 9000 / 128) * 128);
    const N = Math.max(1, Math.floor((m - FFT_TAILLE) / E) + 1);
    const L = s / E;
    const M = new Float32Array(N);
    const D = new Float32Array(N);
    const O = new Float32Array(N);
    const R = new Float32Array(N);
    const _ = new Float32Array(N);
    const P = new Float32Array(N);
    const B = new Float32Array(N);
    const W = new Float32Array(N);
    const j = new Float32Array(N);
    const F = new Float32Array(N * 12);
    const q = new Float32Array(N * BANDES_ANALYSE);
    const w = new Float32Array(N * NB_MFCC);
    const C = new Float32Array(N);
    const S = Pitchy.PitchDetector.forFloat32Array(FENETRE_HAUTEUR);
    const U = new Float32Array(FENETRE_HAUTEUR);
    const k = new Float32Array(FFT_TAILLE);
    const G = N > 4500 ? 2 : 1;
    const X = N > 5000 ? 2 : 1;
    const H = [];
    for (let Q = 0; Q <= BANDES_ANALYSE; Q++) {
      H.push(Math.max(1, Math.round((400 ** (Q / BANDES_ANALYSE) * 40 * FFT_TAILLE) / s)));
    }
    for (let Q = 0; Q < N; Q++) {
      if (Q % 200 === 0) {
        if (l?.aborted) {
          throw new Error("aborted");
        }
        f?.((Q / N) * 0.85);
        await new Promise((Ze) => setTimeout(Ze, 0));
      }
      const ie = Q * E;
      let be = 0;
      let pe = 0;
      let we = 0;
      let ye = 0;
      for (let Ze = 0; Ze < FFT_TAILLE; Ze++) {
        const Lt = ie + Ze;
        const ia = Lt < m ? h[Lt] : 0;
        fftReel[Ze] = ia * tablesFft.window[Ze];
        fftImag[Ze] = 0;
        k[Ze] = ia;
        be += ia * ia;
        const sa = Math.abs(ia);
        if (sa > pe) {
          pe = sa;
        }
        if (Lt < m) {
          const Fn = (r[Lt] - b[Lt]) * 0.5;
          we += ia * ia;
          ye += Fn * Fn;
        }
      }
      calculerFft();
      M[Q] = (ie + FFT_TAILLE / 2) / s;
      D[Q] = Math.sqrt(be / FFT_TAILLE);
      O[Q] = pe;
      j[Q] = borner((Math.sqrt(ye) / (Math.sqrt(we) + Math.sqrt(ye) + 1e-9)) * 2);
      let _e = 0;
      let We = 0;
      let nt = 0;
      let Je = 0;
      let wt = 0;
      let Va = 0;
      let Sn = 0;
      const Wt = new Float32Array(12);
      const Jn = FFT_TAILLE / 2;
      for (let Ze = 1; Ze < Jn; Ze++) {
        const Lt = fftMagnitude[Ze];
        const ia = Lt * Lt;
        const sa = (Ze * s) / FFT_TAILLE;
        _e += ia;
        We += sa * ia;
        if (sa > 150 && sa < 11000) {
          nt += Math.log(ia + 1e-12);
          Va++;
          Sn += ia;
        }
        if (sa < 250) {
          wt += ia;
        }
        fluxCourant[Ze] = Math.log(1 + Lt * 120);
        const Fn = Math.max(fluxPrecedent[Ze - 1] ?? 0, fluxPrecedent[Ze], fluxPrecedent[Ze + 1] ?? 0);
        Je += Math.max(0, fluxCourant[Ze] - Fn);
        if (sa > 55 && sa < 5000) {
          const Ia = 69 + Math.log2(sa / 440) * 12;
          Wt[((Math.round(Ia) % 12) + 12) % 12] += Lt;
        }
      }
      fluxPrecedent.set(fluxCourant);
      P[Q] = Je / Jn;
      R[Q] = _e > 1e-12 ? We / _e : 0;
      _[Q] = borner(Math.exp(nt / Math.max(1, Va)) / (Sn / Math.max(1, Va) + 1e-12));
      C[Q] = wt / (_e + 1e-12);
      const No = Wt.reduce((Ze, Lt) => Ze + Lt, 0) + 1e-9;
      for (let Ze = 0; Ze < 12; Ze++) {
        F[Q * 12 + Ze] = Wt[Ze] / No;
      }
      for (let Ze = 0; Ze < BANDES_ANALYSE; Ze++) {
        let Lt = 0;
        const ia = H[Ze];
        const sa = Math.max(ia + 1, H[Ze + 1]);
        for (let Ia = ia; Ia < sa && Ia < Jn; Ia++) {
          Lt += fftMagnitude[Ia];
        }
        const Fn = Lt / (sa - ia);
        q[Q * BANDES_ANALYSE + Ze] = borner((versDb(Fn) - 12 + 92) / 86) ** 1.35;
      }
      if (Q % X === 0 && D[Q] > 0.00001) {
        Meyda.bufferSize = FFT_TAILLE;
        Meyda.sampleRate = s;
        Meyda.numberOfMFCCCoefficients = NB_MFCC;
        const Ze = Meyda.extract("mfcc", k);
        if (Ze) {
          for (let Lt = 0; Lt < NB_MFCC; Lt++) {
            w[Q * NB_MFCC + Lt] = Number.isFinite(Ze[Lt]) ? Ze[Lt] : 0;
          }
        }
      } else if (Q > 0) {
        for (let Ze = 0; Ze < NB_MFCC; Ze++) {
          w[Q * NB_MFCC + Ze] = w[(Q - 1) * NB_MFCC + Ze];
        }
      }
      if (Q % G === 0 && D[Q] > 0.002) {
        const Ze = Math.max(0, ie + FFT_TAILLE / 2 - FENETRE_HAUTEUR / 2);
        for (let sa = 0; sa < FENETRE_HAUTEUR; sa++) {
          U[sa] = Ze + sa < m ? h[Ze + sa] : 0;
        }
        const [Lt, ia] = S.findPitch(U, s);
        if (Lt > 50 && Lt < 1500) {
          B[Q] = Lt;
          W[Q] = ia;
        }
      } else if (Q > 0 && G > 1) {
        B[Q] = B[Q - 1];
        W[Q] = W[Q - 1];
      }
    }
    const Y = Array.from(D, (Q) => versDb(Q));
    const K = quantile(Y, 0.1);
    const Z = Math.min(-48, Math.max(-62, K + 8));
    const J = K < -50 ? Math.max(Z + 6, K + 10) : Z + 6;
    const oe = Y.map((Q) => Q > J);
    const te = oe.filter(Boolean).length;
    const de = te / N;
    const Se = Y.filter((Q) => Q < Z).length / N;
    const Ae = [];
    const Te = [];
    const re = Math.max(3, Math.round(L * 0.35));
    const ue = Math.max(1, Math.round(L * 0.04));
    const Oe = quantile(P, 0.995) || 1;
    const Ue = Math.max(1, Math.round(L * 0.06));
    for (let Q = 1; Q < N - 1; Q++) {
      const ie = P[Q];
      if (ie < Oe * 0.07 || !oe[Q]) {
        continue;
      }
      let be = true;
      for (let ye = Math.max(0, Q - ue); ye <= Math.min(N - 1, Q + ue); ye++) {
        if (P[ye] > ie) {
          be = false;
        }
      }
      if (!be) {
        continue;
      }
      const pe = [];
      for (let ye = Math.max(0, Q - re); ye <= Math.min(N - 1, Q + re); ye++) {
        pe.push(P[ye]);
      }
      const we = mediane(pe) * 1.5 + Oe * 0.05;
      if (!(ie < we) && (!Te.length || !(Q - Te[Te.length - 1].f < Ue))) {
        Te.push({
          t: M[Q],
          f: Q,
          strength: borner(ie / Oe),
        });
      }
    }
    Te.forEach((Q) => {
      let ie = Q.f;
      for (let ye = Q.f; ye < Math.min(N, Q.f + Math.round(L * 0.08)); ye++) {
        if (D[ye] > D[ie]) {
          ie = ye;
        }
      }
      const be = Y[ie];
      let pe = 0;
      for (
        let ye = ie;
        ye < Math.min(N, ie + Math.round(L * 4)) &&
        ((pe = (ye - ie) / L), !(Y[ye] < be - 20) && (!(ye > ie + 2) || !(P[ye] > P[Q.f] * 0.8)));
        ye++
      );
      const we = Q.strength > 0.45 || (ie - Q.f) / L < 0.02;
      Ae.push({
        t: Q.t,
        kind: "attack",
        intensity: borner(Q.strength * 0.8 + borner((be + 50) / 50) * 0.3),
        label: we ? "Attaque franche" : "Attaque douce",
        note: `${be.toFixed(0)} dB · déclin ${pe < 4 ? pe.toFixed(2) + " s" : "> 4 s"}`,
      });
      if (pe > 1.1 && be > J + 10) {
        Ae.push({
          t: Q.t + 0.05,
          kind: "resonance",
          intensity: borner(pe / 4),
          label: "Résonance longue",
          note: `déclin de 20 dB en ${pe.toFixed(1)} s`,
        });
      }
    });
    const Xe = Te.length / Math.max(1, i.duration * Math.max(0.15, de));
    const Ie = Math.max(0.5, quantile(O, 0.985));
    let qe = -1000000000;
    for (let Q = 1; Q < N - 1; Q++) {
      if (O[Q] >= Ie && O[Q] >= O[Q - 1] && O[Q] >= O[Q + 1] && M[Q] - qe > 0.5) {
        Ae.push({
          t: M[Q],
          kind: "peak",
          intensity: borner(O[Q]),
          label: O[Q] > 0.98 ? "Crête à la limite" : "Crête",
          note: `${versDb(O[Q]).toFixed(1)} dBFS`,
        });
        qe = M[Q];
      }
    }
    const Ge = [];
    {
      const Q = Math.round(300);
      let ie = -1;
      let be = 0;
      let pe = "silence";
      const we = new Float32Array(p);
      for (let ye = 0; ye < p; ye++) {
        let _e = -120;
        for (let We = Math.max(0, ye - Q); We < Math.min(p, ye + Q); We += 10) {
          _e = Math.max(_e, u[We]);
        }
        we[ye] = _e;
      }
      for (let ye = 0; ye <= p; ye++) {
        const _e = ye < p ? u[ye] : 0;
        const We = _e < Z;
        const nt = _e < we[Math.min(p - 1, ye)] - 24 && _e < J + 6;
        const Je = ye < p && (We || nt);
        if (Je && ie < 0) {
          ie = ye;
          be = 0;
          pe = We ? "silence" : "dip";
        }
        if (Je) {
          be = Math.max(be, we[ye] - _e);
          if (We) {
            pe = "silence";
          }
        }
        if (!Je && ie >= 0) {
          if ((ye - ie) / 100 >= 0.12) {
            Ge.push({
              start: ie / 100,
              end: ye / 100,
              depth: borner(be / 50),
              kind: pe,
            });
          }
          ie = -1;
        }
      }
    }
    Ge.forEach((Q) => {
      if (Q.end - Q.start > 0.6) {
        Ae.push({
          t: Q.start,
          kind: "silence",
          intensity: 0.2,
          label: Q.kind === "silence" ? "Silence" : "Respiration",
          note: `${(Q.end - Q.start).toFixed(1)} s`,
        });
      }
    });
    const tt = estimerTempo(y, 100, 0, p, Te.length);
    const mt = [];
    const vt = 6;
    if (i.duration >= 8) {
      for (let Q = 0; Q + vt <= i.duration + 0.01; Q += 2) {
        const ie = Math.floor(Q * 100);
        const be = Math.min(p, Math.floor((Q + vt) * 100));
        const pe = Te.filter((ye) => ye.t >= Q && ye.t < Q + vt).length;
        const we = estimerTempo(y, 100, ie, be, pe);
        mt.push({
          start: Q,
          end: Q + vt,
          bpm: we.bpm,
          confidence: we.confidence,
        });
      }
    }
    const Mt = mt.filter((Q) => Q.bpm);
    let je = {
      bpm: tt.bpm,
      confidence: tt.confidence,
      alternatives: [],
      variable: false,
    };
    if (Mt.length >= 2) {
      const Q = [];
      Mt.forEach((pe) => {
        const we = Q.find((ye) => Math.abs(Math.log2(pe.bpm / ye.bpm)) < 0.07);
        if (we) {
          we.bpm = (we.bpm * we.n + pe.bpm) / (we.n + 1);
          we.n++;
        } else {
          Q.push({
            bpm: pe.bpm,
            n: 1,
          });
        }
      });
      Q.sort((pe, we) => we.n - pe.n);
      const ie = Q[0];
      const be = Q.length > 1 && Q[1].n >= 2;
      je = {
        bpm: Math.round(ie.bpm * 2) / 2,
        confidence: borner(moyenne(Mt.map((pe) => pe.confidence)) * (ie.n / Math.max(Mt.length, mt.length * 0.6))),
        alternatives: Q.slice(1, 3).map((pe) => Math.round(pe.bpm)),
        variable: be,
      };
      if (je.confidence < 0.2 && !tt.bpm) {
        je = {
          bpm: null,
          confidence: je.confidence,
          alternatives: [],
          variable: false,
        };
      }
    } else if (mt.length > 2 && !Mt.length) {
      je = {
        bpm: null,
        confidence: Math.min(tt.confidence, 0.15),
        alternatives: [],
        variable: false,
      };
    }
    for (let Q = 1; Q < mt.length; Q++) {
      const ie = mt[Q - 1];
      const be = mt[Q];
      if (ie.bpm && be.bpm) {
        const pe = Math.abs(Math.log2(be.bpm / ie.bpm));
        if (pe > 0.09 && Math.abs(pe - 1) > 0.06) {
          if (!Ae.some((ye) => ye.kind === "rupture" && Math.abs(ye.t - (be.start + 4)) < 4)) {
            Ae.push({
              t: be.start + 4,
              kind: "rupture",
              intensity: 0.85,
              label: "Changement de rythme",
              note: `${Math.round(ie.bpm)} → ${Math.round(be.bpm)} BPM`,
            });
          }
        }
      }
    }
    const Ht = [];
    {
      const Q = [];
      if (mt.length) {
        mt.forEach((ie) => {
          if (!ie.bpm) {
            return;
          }
          const be = Q[Q.length - 1];
          if (be && Math.abs(Math.log2(ie.bpm / be.bpm)) < 0.05 && ie.start <= be.end) {
            be.end = ie.end;
          } else {
            Q.push({
              start: be ? Math.max(ie.start, be.end - 2) : ie.start,
              end: ie.end,
              bpm: ie.bpm,
            });
          }
        });
      } else if (je.bpm) {
        Q.push({
          start: 0,
          end: i.duration,
          bpm: je.bpm,
        });
      }
      for (let ie = 0; ie < Q.length; ie++) {
        const be = Q[ie];
        const pe = ie > 0 ? Math.max(be.start, Q[ie - 1].end - 3) : be.start;
        const we = 60 / be.bpm;
        let ye = 0;
        let _e = -1;
        for (let We = 0; We < we; We += 0.01) {
          let nt = 0;
          for (let Je = pe + We; Je < be.end; Je += we) {
            nt += y[Math.min(p - 1, Math.round(Je * 100))] ?? 0;
          }
          if (nt > _e) {
            _e = nt;
            ye = We;
          }
        }
        for (let We = pe + ye; We < be.end; We += we) {
          if (!Ht.length || We - Ht[Ht.length - 1] > we * 0.6) {
            Ht.push(We);
          }
        }
      }
    }
    const Rt = [];
    for (let Q = 0; Q < N; Q++) {
      if (oe[Q] && W[Q] > 0.9 && B[Q] > 0) {
        Rt.push(Q);
      }
    }
    const Ft = te ? Rt.length / te : 0;
    const Re = Rt.map((Q) => B[Q]);
    let Ce = {
      medianHz: null,
      rangeSemitones: 0,
      label: null,
      confidence: Ft,
    };
    if (Ft > 0.25 && Re.length > 8) {
      const Q = mediane(Re);
      const ie = quantile(Re, 0.1);
      const be = quantile(Re, 0.9);
      Ce = {
        medianHz: Q,
        rangeSemitones: Math.log2(be / ie) * 12,
        label: noteDepuisFrequence(Q)?.note ?? null,
        confidence: borner(Ft * 1.4),
      };
    }
    let ct = 0;
    let $e = 0;
    for (let Q = 1; Q < Rt.length; Q++) {
      if (Rt[Q] - Rt[Q - 1] === 1) {
        ct += Math.abs(Math.log2(B[Rt[Q]] / B[Rt[Q - 1]]) * 12);
        $e++;
      }
    }
    const ht = $e ? (ct / $e) * L : 0;
    const Ke = new Array(12).fill(0);
    let Ve = 0;
    for (let Q = 0; Q < N; Q++) {
      if (!!oe[Q] && !(_[Q] > 0.3)) {
        Ve++;
        for (let ie = 0; ie < 12; ie++) {
          Ke[ie] += F[Q * 12 + ie];
        }
      }
    }
    let Be = {
      label: null,
      confidence: 0,
      mode: null,
    };
    const Qt = new Array(12).fill(0);
    Re.forEach((Q) => {
      const ie = Math.round(69 + Math.log2(Q / 440) * 12);
      Qt[((ie % 12) + 12) % 12]++;
    });
    const sn = Qt.filter((Q) => Q >= L * 0.3).length;
    if (Ve > L * 2.5 && sn >= 3) {
      const Q = Math.max(...Ke);
      const ie = Ke.filter((_e) => _e >= Q * 0.5).length;
      let be = {
        r: -1,
        label: "",
        mode: "",
      };
      let pe = -1;
      for (let _e = 0; _e < 12; _e++) {
        for (const We of ["majeur", "mineur"]) {
          const nt = We === "majeur" ? PROFIL_TONAL_MAJEUR : PROFIL_TONAL_MINEUR;
          const Je = Ke.map((Va, Sn) => Ke[(_e + Sn) % 12]);
          const wt = correlationPearson(Je, nt);
          if (wt > be.r) {
            pe = be.r;
            be = {
              r: wt,
              label: `${NOMS_NOTES[_e]} ${We}`,
              mode: We,
            };
          } else if (wt > pe) {
            pe = wt;
          }
        }
      }
      const we = borner((Ft - 0.2) / 0.3);
      const ye =
        borner((be.r - 0.55) / 0.3) *
        borner((be.r - pe) / 0.08) *
        we *
        (ie >= 3 && ie <= 8 ? 1 : 0.25) *
        (ht > 25 ? 0.4 : 1);
      Be =
        ye >= 0.2
          ? {
              label: be.label,
              confidence: ye,
              mode: be.mode,
            }
          : {
              label: null,
              confidence: ye,
              mode: null,
            };
    }
    let Pa = 0;
    {
      const Q = [];
      for (let we = 0; we < p; we++) {
        Q.push(Math.max(0, u[we] - Z));
      }
      const ie = moyenne(Q);
      let be = 0;
      let pe = 0;
      for (let we = 0.5; we <= 15; we += 0.25) {
        let ye = 0;
        let _e = 0;
        for (let nt = 0; nt < Q.length; nt += 1) {
          const Je = (Math.PI * 2 * we * nt) / 100;
          ye += (Q[nt] - ie) * Math.cos(Je);
          _e += (Q[nt] - ie) * Math.sin(Je);
        }
        const We = ye * ye + _e * _e;
        pe += We;
        if (we >= 2.5 && we <= 7) {
          be += We;
        }
      }
      Pa = pe ? be / pe : 0;
    }
    {
      const Q = Ge.filter((ie) => ie.end - ie.start < 1).length / Math.max(1, i.duration / 10);
      if (Be.label && !tt.bpm && Q > 3) {
        Be = {
          label: null,
          confidence: Be.confidence * 0.3,
          mode: null,
        };
      }
    }
    const $t = 0.5;
    const zt = Math.max(1, Math.ceil(i.duration / $t));
    const Zn = Math.max(1, Math.round($t * L));
    const va = 18;
    const Da = [];
    const Aa = [];
    const rn = [];
    const Hn = [];
    const Wa = [];
    const zn = [];
    const Gt = [];
    for (let Q = 0; Q < zt; Q++) {
      const ie = Math.min(N - 1, Q * Zn);
      const be = Math.min(N, ie + Zn);
      let pe = 0;
      let we = 0;
      let ye = 0;
      let _e = 0;
      let We = 0;
      const nt = new Array(12).fill(0);
      for (let Wt = ie; Wt < be; Wt++) {
        pe += D[Wt] ** 2;
        we += _[Wt];
        ye += Math.log2(Math.max(50, R[Wt]));
        if (W[Wt] > 0.9) {
          _e++;
        }
        We += C[Wt];
        for (let Jn = 1; Jn <= 12; Jn++) {
          nt[Jn - 1] += w[Wt * NB_MFCC + Jn];
        }
      }
      const Je = Math.max(1, be - ie);
      const wt = versDb(Math.sqrt(pe / Je));
      const Va = Q * $t;
      const Sn = Te.filter((Wt) => Wt.t >= Va - 0.75 && Wt.t < Va + $t + 0.75).length / ($t + 1.5);
      Aa.push(wt);
      rn.push(Sn);
      Hn.push(we / Je);
      Wa.push(ye / Je);
      zn.push(_e / Je);
      Gt.push(wt < Z + 2);
      Da.push([
        ...nt.map((Wt) => Wt / Je),
        wt / 6,
        (we / Je) * 8,
        ye / Je,
        Math.sqrt(Sn) * 2,
        (_e / Je) * 3,
        (We / Je) * 3,
      ]);
    }
    const Ni = Da.filter((Q, ie) => !Gt[ie]);
    const Ta = new Array(va).fill(0);
    const Ra = new Array(va).fill(1);
    if (Ni.length > 1) {
      for (let Q = 0; Q < va; Q++) {
        Ta[Q] = moyenne(Ni.map((ie) => ie[Q]));
        Ra[Q] = ecartType(Ni.map((ie) => ie[Q])) || 1;
      }
    }
    const wi = [...new Array(12).fill(0.55), 1.2, 1, 1, 1.2, 0.9, 0.7];
    const Ua = Da.map((Q) => Q.map((ie, be) => ((ie - Ta[be]) / Ra[be]) * wi[be]));
    const yn = (Q, ie) => {
      let be = 0;
      for (let pe = 0; pe < va; pe++) {
        be += (Q[pe] - ie[pe]) ** 2;
      }
      return Math.sqrt(be / va);
    };
    const on = 4;
    const ln = new Float32Array(zt);
    for (let Q = on; Q < zt - on; Q++) {
      let ie = 0;
      let be = 0;
      let pe = 0;
      let we = 0;
      for (let ye = Q - on; ye < Q + on; ye++) {
        for (let _e = ye + 1; _e < Q + on; _e++) {
          const We = Gt[ye] !== Gt[_e] ? 2 : yn(Ua[ye], Ua[_e]);
          if (ye < Q != _e < Q) {
            ie += We;
            pe++;
          } else {
            be += We;
            we++;
          }
        }
      }
      ln[Q] = Math.max(0, ie / pe - be / we);
    }
    const ca = moyenne(ln);
    const Kt = ecartType(ln);
    const Pt = [0];
    for (let Q = 2; Q < zt - 2; Q++) {
      let ie = true;
      for (let be = Q - 3; be <= Q + 3; be++) {
        if (be !== Q && ln[be] > ln[Q]) {
          ie = false;
        }
      }
      if (ie && ln[Q] > Math.max(0.12, ca + Kt * 0.9) && Q - Pt[Pt.length - 1] >= 4) {
        Pt.push(Q);
      }
    }
    Pt.push(zt);
    const Ma = [];
    for (let Q = 0; Q < Pt.length - 1; Q++) {
      const ie = Pt[Q];
      const be = Pt[Q + 1];
      const pe = moyenne(Aa.slice(ie, be));
      const we = moyenne(Hn.slice(ie, be));
      const ye = moyenne(rn.slice(ie, be));
      const _e = moyenne(zn.slice(ie, be));
      const We = Gt.slice(ie, be).filter(Boolean).length / (be - ie);
      let nt = "Nappe calme";
      let Je = "calme";
      let wt = 0.6;
      if (We > 0.7) {
        nt = "Silence habité";
        Je = "silence";
        wt = 0.6 + We * 0.35;
      } else if (ye > 1.6 && we < 0.35) {
        nt = "Motif rythmique";
        Je = "rythmique";
        wt = borner(0.5 + ye / 8);
      } else if (we > 0.3) {
        nt = "Matière bruitée";
        Je = "bruité";
        wt = borner(0.5 + we);
      } else if (_e > 0.35) {
        nt = "Ligne harmonique";
        Je = "mélodique";
        wt = borner(0.45 + _e * 0.6);
      } else if (pe > -20) {
        nt = "Corps dense";
        Je = "dense";
        wt = 0.65;
      }
      Ma.push({
        start: ie * $t,
        end: Math.min(i.duration, be * $t),
        label: nt,
        character: Je,
        confidence: wt,
        color: {
          silence: "#6c716b",
          rythmique: "#ffbb82",
          bruité: "#9adfc7",
          dense: "#e8ddc2",
          mélodique: "#b6cf8c",
          calme: "#77a9a1",
        }[Je],
      });
      if (Q > 0) {
        const Va = Ma[Q - 1];
        const Sn = ln[ie];
        Ae.push({
          t: ie * $t,
          kind: Va.character !== Je ? "texture" : "rupture",
          intensity: borner(Sn / (ca + Kt * 3 || 1)),
          label: Va.character !== Je ? "Changement de texture" : "Rupture de matière",
          note: `${Va.label} → ${nt}`,
        });
      }
    }
    const _i = [];
    for (let Q = 1; Q < zt; Q++) {
      if (!Gt[Q] && !Gt[Q - 1]) {
        _i.push(yn(Ua[Q], Ua[Q - 1]));
      }
    }
    const vr = borner(quantile(_i, 0.75) * 2.1, 0.55, 1.25);
    const at = [
      {
        id: 0,
        label: "Silence",
        color: COULEURS_ETATS[0],
        count: 0,
        centroid: new Array(va).fill(0),
        level: Z,
        flatness: 0,
        onsetRate: 0,
        harmonic: 0,
        firstAt: -1,
        visits: 0,
      },
    ];
    const xn = new Int8Array(zt);
    const qa = [new Array(va).fill(0)];
    for (let Q = 0; Q < zt; Q++) {
      if (Gt[Q]) {
        xn[Q] = 0;
        at[0].count++;
        if (at[0].firstAt < 0) {
          at[0].firstAt = Q * $t;
        }
        continue;
      }
      let ie = -1;
      let be = Infinity;
      for (let we = 1; we < at.length; we++) {
        const ye = yn(Ua[Q], at[we].centroid);
        if (ye < be) {
          be = ye;
          ie = we;
        }
      }
      if (ie < 0 || (be > vr && at.length < 10)) {
        ie = at.length;
        at.push({
          id: ie,
          label: "",
          color: COULEURS_ETATS[ie % COULEURS_ETATS.length],
          count: 0,
          centroid: Ua[Q].slice(),
          level: 0,
          flatness: 0,
          onsetRate: 0,
          harmonic: 0,
          firstAt: Q * $t,
          visits: 0,
        });
        qa.push(new Array(va).fill(0));
      }
      const pe = at[ie];
      pe.count++;
      for (let we = 0; we < va; we++) {
        qa[ie][we] += Ua[Q][we];
        pe.centroid[we] = qa[ie][we] / pe.count;
      }
      pe.level += Aa[Q];
      pe.flatness += Hn[Q];
      pe.onsetRate += rn[Q];
      pe.harmonic += zn[Q];
      xn[Q] = ie;
    }
    for (let Q = 1; Q < at.length; Q++) {
      if (at[Q].count >= 3 || at[Q].count === 0) {
        continue;
      }
      let ie = -1;
      let be = Infinity;
      for (let pe = 1; pe < at.length; pe++) {
        if (pe === Q || at[pe].count < 3) {
          continue;
        }
        const we = yn(at[Q].centroid, at[pe].centroid);
        if (we < be) {
          be = we;
          ie = pe;
        }
      }
      if (ie > 0) {
        for (let pe = 0; pe < zt; pe++) {
          if (xn[pe] === Q) {
            xn[pe] = ie;
          }
        }
        at[ie].count += at[Q].count;
        at[ie].level += at[Q].level;
        at[ie].flatness += at[Q].flatness;
        at[ie].onsetRate += at[Q].onsetRate;
        at[ie].harmonic += at[Q].harmonic;
        at[Q].count = 0;
      }
    }
    at.forEach((Q) => {
      if (Q.id !== 0 && !!Q.count) {
        Q.level /= Q.count;
        Q.flatness /= Q.count;
        Q.onsetRate /= Q.count;
        Q.harmonic /= Q.count;
        Q.label =
          Q.onsetRate > 1.6
            ? Q.level > -22
              ? "Pulsé dense"
              : "Pulsé léger"
            : Q.flatness > 0.3
              ? "Grain bruité"
              : Q.harmonic > 0.35
                ? ht > 25
                  ? "Voix / glissement"
                  : "Tenue harmonique"
                : Q.level > -22
                  ? "Masse sonore"
                  : "Fond calme";
      }
    });
    const Ya = [];
    {
      let Q = -1;
      let ie = 0;
      const be = new Map();
      for (let pe = 0; pe <= zt; pe++) {
        const we = pe < zt ? xn[pe] : -2;
        if (we !== Q) {
          if (Q >= 0 && pe - ie >= 2) {
            at[Q].visits++;
            const ye = be.get(Q);
            if (ye !== undefined && Q !== 0 && ie * $t - ye > 3) {
              Ya.push({
                from: at[Q].firstAt,
                to: ie * $t,
                similarity: 0.85,
                label: `Retour : ${at[Q].label.toLowerCase()}`,
              });
            }
            be.set(Q, (pe - 1) * $t);
          }
          Q = we;
          ie = pe;
        }
      }
    }
    Ya.forEach((Q) =>
      Ae.push({
        t: Q.to,
        kind: "return",
        intensity: 0.6,
        label: "Retour d’un état",
        note: Q.label.replace("Retour : ", ""),
      }),
    );
    let En = null;
    {
      const ie = [];
      for (let pe = 0; pe + 4 <= zt; pe += 2) {
        if (Gt.slice(pe, pe + 4).some(Boolean)) {
          continue;
        }
        const we = moyenne(Aa.slice(pe, pe + 4));
        if (we < J + 6) {
          continue;
        }
        const ye = moyenne(rn.slice(pe, pe + 4));
        const _e = moyenne(Hn.slice(pe, pe + 4));
        const We = moyenne(zn.slice(pe, pe + 4));
        const nt = moyenne(Wa.slice(pe, pe + 4));
        ie.push({
          start: pe * $t,
          level: we,
          v: [Math.sqrt(ye), _e * 4, We * 2, nt / 2],
          od: ye,
          fl: _e,
          hm: We,
          ce: nt,
        });
      }
      let be = 0;
      for (let pe = 0; pe < ie.length; pe++) {
        for (let we = pe + 1; we < ie.length; we++) {
          const ye = ie[pe];
          const _e = ie[we];
          if (Math.abs(ye.level - _e.level) > 2 || _e.start - ye.start < 4) {
            continue;
          }
          let We = 0;
          for (let nt = 0; nt < 4; nt++) {
            We += (ye.v[nt] - _e.v[nt]) ** 2;
          }
          if (We > be) {
            be = We;
            const nt = (wt) =>
              `${wt.od.toFixed(1)} attaques/s · ${wt.fl > 0.3 ? "bruitée" : wt.hm > 0.35 ? "harmonique" : "mixte"} · centre ${Math.round(2 ** wt.ce)} Hz`;
            const Je = [];
            if (Math.abs(ye.od - _e.od) > 0.8) {
              Je.push(
                ye.od > _e.od ? "A est découpé en attaques, B s’écoule" : "B est découpé en attaques, A s’écoule",
              );
            }
            if (Math.abs(ye.fl - _e.fl) > 0.1) {
              Je.push(ye.fl > _e.fl ? "A est plus granuleux (bruit large)" : "B est plus granuleux (bruit large)");
            }
            if (Math.abs(ye.hm - _e.hm) > 0.15) {
              Je.push(ye.hm > _e.hm ? "A porte une hauteur nette" : "B porte une hauteur nette");
            }
            if (Math.abs(ye.ce - _e.ce) > 0.5) {
              Je.push(ye.ce > _e.ce ? "A est plus clair" : "B est plus clair");
            }
            En = {
              a: {
                start: ye.start,
                end: ye.start + 2,
                level: ye.level,
                description: nt(ye),
              },
              b: {
                start: _e.start,
                end: _e.start + 2,
                level: _e.level,
                description: nt(_e),
              },
              distance: Math.sqrt(We),
              differences: Je,
            };
          }
        }
      }
      if (be < 0.25) {
        En = null;
      }
    }
    const Rn = moyenne(_.filter((Q, ie) => oe[ie]));
    const Xa = Math.sqrt(
      moyenne(
        Array.from(D)
          .filter((Q, ie) => oe[ie])
          .map((Q) => Q * Q),
      ),
    );
    const cn = quantile(O, 0.999);
    const St = versDb(cn) - versDb(Xa || 1e-9);
    const kn = je.bpm ? je.confidence : 0;
    const Bn = Ge.filter((Q) => Q.end - Q.start < 1).length / Math.max(1, i.duration / 10);
    const ya = {
      Silence: borner((0.1 - de) * 12) + borner((-55 - versDb(Xa || 1e-9)) / 10) * 0.5,
      Impacts:
        (borner((St - 12) / 12) * 0.45 + borner((1.5 - Xe) / 1.5) * 0.25 + borner(1 - kn * 2) * 0.1) *
          borner((1 - de) * 2.5) +
        borner((0.85 - de) * 1.4) * 0.3,
      Voix:
        borner(Ft * 4) * borner((Pa - 0.2) / 0.3) * 0.35 +
        borner(Ft * 1.6) * 0.2 +
        borner(ht / 30) * 0.15 +
        borner(Bn / 4) * 0.3 -
        kn * 0.3,
      Musique:
        (kn * 0.6 +
          borner(Ft * 1.5) * 0.2 * borner(1 - ht / 50) +
          (Be.label ? 0.2 : 0) +
          borner((0.25 - Rn) * 3) * 0.1) *
        (kn < 0.2 && Bn > 3 ? 0.55 : 1),
      Ambiance:
        borner((Rn - 0.05) / 0.2) * 0.4 +
        (de > 0.85 && Xe < 1 ? 0.25 : 0) +
        borner((14 - St) / 10) * 0.15 +
        borner(1 - kn * 2) * 0.15 +
        borner(1 - Ft * 3) * 0.2 -
        borner(Ft * 2) * 0.15,
    };
    if (de < 0.05) {
      ya.Impacts *= 0.2;
      ya.Voix *= 0.1;
      ya.Musique *= 0.1;
      ya.Ambiance *= 0.3;
    }
    const $n = {
      Silence: "presque aucune trame au-dessus du plancher",
      Impacts: `crête ${St.toFixed(0)} dB au-dessus du corps, attaques isolées`,
      Voix: `modulation syllabique ${(Pa * 100).toFixed(0)} %, hauteur glissante`,
      Musique: je.bpm
        ? `pulsation ${Math.round(je.bpm)} BPM${Be.label ? ", tonalité lisible" : ""}`
        : "organisation harmonique",
      Ambiance: `planéité ${(Rn * 100).toFixed(0)} %, pas de pouls stable`,
    };
    const ws = Object.entries(ya).map(([Q, ie]) => ({
      label: Q,
      v: Math.max(0.01, ie),
    }));
    const un = ws.reduce((Q, ie) => Q + ie.v, 0);
    const Li = ws
      .map((Q) => ({
        label: Q.label,
        confidence: Math.round((Q.v / un) * 100),
        note: $n[Q.label],
      }))
      .sort((Q, ie) => ie.confidence - Q.confidence);
    Ae.sort((Q, ie) => Q.t - ie.t);
    const Mn = [];
    for (let Q = 0; Q < p; Q += 50) {
      let ie = 0;
      let be = 0;
      for (let we = Math.max(0, Q - 150); we < Math.min(p, Q + 150); we++) {
        ie += 10 ** (u[we] / 10);
        be++;
      }
      const pe = Math.log10(ie / Math.max(1, be) + 1e-12) * 10;
      if (pe > J) {
        Mn.push(pe);
      }
    }
    const jn = Math.sqrt(moyenne(Array.from(D, (Q) => Q * Q)));
    const Ha = [];
    if (!je.bpm) {
      Ha.push("Pouls trop irrégulier ou trop faible : tempo laissé indéterminé.");
    }
    if (je.variable) {
      Ha.push(`Tempo variable : ${je.bpm} BPM dominant, autres régions à ${je.alternatives.join(", ")} BPM.`);
    }
    if (!Be.label) {
      Ha.push("Pas assez de notes stables : tonalité laissée indéterminée.");
    }
    if (!Ce.medianHz) {
      Ha.push("Hauteur rarement nette : fondamentale globale indéterminée.");
    }
    if (versDb(cn) > -0.3) {
      Ha.push("Crêtes à 0 dBFS : écrêtage possible dans la source.");
    }
    if (N >= 8950) {
      Ha.push("Fichier long : trames spectrales espacées pour rester fluide (tempo calculé à pleine résolution).");
    }
    if (i.numberOfChannels < 2) {
      Ha.push("Source mono : largeur stéréo nulle par construction.");
    }
    const za = Li[0];
    const La = [
      de < 0.05
        ? `Le fichier se tient presque entièrement sous ${Z.toFixed(0)} dB : un silence habité par un fond de ${K.toFixed(0)} dB.`
        : `${za.label} probable (${za.confidence} %) — ${za.note}.`,
      je.bpm
        ? `Pouls ${je.variable ? "dominant" : "estimé"} à ${Math.round(je.bpm)} BPM (${Math.round(je.confidence * 100)} %).`
        : "Aucun pouls assez stable.",
      Ce.medianHz
        ? `Fondamentale médiane ${Math.round(Ce.medianHz)} Hz (${Ce.label}), étendue ${Ce.rangeSemitones.toFixed(0)} demi-tons.`
        : "",
      Be.label ? `Couleur tonale : ${Be.label}.` : "",
      `${Ma.length} section${Ma.length > 1 ? "s" : ""}, ${at.filter((Q) => Q.count && Q.id).length} états distincts, ${Ya.length} retour${Ya.length > 1 ? "s" : ""}, ${Ge.length} pause${Ge.length > 1 ? "s" : ""}.`,
    ]
      .filter(Boolean)
      .join(" ");
    f?.(1);
    return {
      duration: i.duration,
      sampleRate: s,
      channels: i.numberOfChannels,
      frameTime: M,
      rmsCurve: D,
      peaks: O,
      centroidCurve: R,
      flatnessCurve: _,
      pitchCurve: B,
      clarityCurve: W,
      widthCurve: j,
      fluxCurve: P,
      chromaCurve: F,
      bandFrames: q,
      bandCount: BANDES_ANALYSE,
      frameCount: N,
      fps: L,
      events: Ae.slice(0, 500),
      sections: Ma,
      recurrences: Ya.slice(0, 8),
      classes: Li,
      tempo: je,
      tempoMap: mt,
      beats: Float32Array.from(Ht),
      key: Be,
      pitch: Ce,
      pauses: Ge,
      states: at.filter((Q) => Q.count > 0 || Q.id === 0),
      stateSeq: xn,
      stateWindow: $t,
      contrast: En,
      metrics: {
        peakDb: versDb(cn),
        rmsDb: versDb(jn),
        crestDb: St,
        dynamicDb: Mn.length ? quantile(Mn, 0.95) - quantile(Mn, 0.1) : 0,
        silenceRatio: Se,
        brightness: moyenne(R.filter((Q, ie) => oe[ie])),
        harmonicity: Ft,
        stereoWidth: moyenne(j),
        attackRate: Xe,
        noiseFloorDb: K,
        syllabic: Pa,
        glideRate: ht,
      },
      summary: La,
      warnings: Ha,
    };
  }
  let fileAnalyses = Promise.resolve();
  function analyserEnFile(i, f, l) {
    const s = fileAnalyses.then(() => analyserFichier(i, f, l));
    fileAnalyses = s.catch(() => {});
    return s;
  }
  function noteDepuisFrequence(i) {
    if (!i || i <= 0) {
      return null;
    }
    const f = Math.round(69 + Math.log2(i / 440) * 12);
    const l = Math.round(Math.log2(i / (2 ** ((f - 69) / 12) * 440)) * 1200);
    return {
      note: `${NOMS_NOTES[((f % 12) + 12) % 12]}${Math.floor(f / 12) - 1}`,
      cents: l,
    };
  }
  function formaterFrequence(i) {
    if (i >= 1000) {
      return `${(i / 1000).toFixed(1)} kHz`;
    } else {
      return `${Math.round(i)} Hz`;
    }
  }
  function indexImage(i, f) {
    return Math.max(0, Math.min(i.frameCount - 1, Math.round(f * i.fps - ((FFT_TAILLE / 2) * i.fps) / i.sampleRate)));
  }
  function formaterDuree(i, f = false) {
    if (!Number.isFinite(i) || i < 0) {
      i = 0;
    }
    const l = Math.floor(i / 60);
    const s = i - l * 60;
    const m = f ? s.toFixed(1).padStart(4, "0") : Math.floor(s).toString().padStart(2, "0");
    return `${l.toString().padStart(2, "0")}:${m}`;
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, {
    COULEURS_ETATS,
    analyserEnFile,
    formaterDuree,
    formaterFrequence,
    indexImage,
    noteDepuisFrequence,
  });
})((window.Sillage = window.Sillage || {}));
