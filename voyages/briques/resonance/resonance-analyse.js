// Résonance — analyse musicale hors ligne (sections, tempo, tonalité, hauteur, sonie…). Tout le code de la fabrique tourne aussi
// dans un Worker : sa source est construite avec Function.toString() (voir TravailleurAnalyse en bas de fichier).
(function (R) {
  "use strict";

  function fabriquerAnalyse(Meyda, DetecteurHauteur) {
    const TAILLE_FFT = 1024;
    const NB_BANDES = 48;
    const TAILLE_FENETRE_HAUTEUR = 2048;
    const NB_MFCC = 13;
    function preparerTablesFFT(n) {
      const i = new Float32Array(n / 2),
        r = new Float32Array(n / 2);
      for (let d = 0; d < n / 2; d++)
        ((i[d] = Math.cos((-2 * Math.PI * d) / n)), (r[d] = Math.sin((-2 * Math.PI * d) / n)));
      const o = Math.log2(n),
        l = new Uint32Array(n);
      for (let d = 0; d < n; d++) {
        let f = d,
          g = 0;
        for (let m = 0; m < o; m++) ((g = (g << 1) | (f & 1)), (f >>= 1));
        l[d] = g;
      }
      const s = new Float32Array(n);
      for (let d = 0; d < n; d++) s[d] = 0.5 - 0.5 * Math.cos((2 * Math.PI * d) / (n - 1));
      return { cos: i, sin: r, reverse: l, window: s };
    }
    const tablesFFT = preparerTablesFFT(TAILLE_FFT);
    const fftReel = new Float32Array(TAILLE_FFT);
    const fftImag = new Float32Array(TAILLE_FFT);
    const fftAmplitude = new Float32Array(TAILLE_FFT / 2);
    const fftLog = new Float32Array(TAILLE_FFT / 2);
    const fftPrecedent = new Float32Array(TAILLE_FFT / 2);
    function calculerFFT() {
      for (let n = 0; n < TAILLE_FFT; n++) {
        const i = tablesFFT.reverse[n];
        if (i > n) {
          let r = fftReel[n];
          ((fftReel[n] = fftReel[i]),
            (fftReel[i] = r),
            (r = fftImag[n]),
            (fftImag[n] = fftImag[i]),
            (fftImag[i] = r));
        }
      }
      for (let n = 2; n <= TAILLE_FFT; n <<= 1) {
        const i = n >> 1,
          r = TAILLE_FFT / n;
        for (let o = 0; o < TAILLE_FFT; o += n)
          for (let l = 0; l < i; l++) {
            const s = tablesFFT.cos[l * r],
              d = tablesFFT.sin[l * r],
              f = o + l,
              g = f + i,
              m = fftReel[g] * s - fftImag[g] * d,
              p = fftReel[g] * d + fftImag[g] * s;
            ((fftReel[g] = fftReel[f] - m),
              (fftImag[g] = fftImag[f] - p),
              (fftReel[f] += m),
              (fftImag[f] += p));
          }
      }
      for (let n = 0; n < TAILLE_FFT / 2; n++)
        fftAmplitude[n] = Math.hypot(fftReel[n], fftImag[n]) / (TAILLE_FFT / 4);
    }
    const borner = (n, i = 0, r = 1) => Math.min(r, Math.max(i, n));
    const enDecibels = (n) => (n > 1e-9 ? 20 * Math.log10(n) : -180);
    function moyenne(n, i = 0, r = n.length) {
      let o = 0;
      const l = Math.max(0, r - i);
      for (let s = i; s < r; s++) o += n[s];
      return l ? o / l : 0;
    }
    function ecartType(n) {
      const i = moyenne(n);
      let r = 0;
      for (let o = 0; o < n.length; o++) r += (n[o] - i) ** 2;
      return n.length ? Math.sqrt(r / n.length) : 0;
    }
    function quantile(n, i) {
      if (!n.length) return 0;
      const r = Float64Array.from(n).sort();
      return r[Math.min(r.length - 1, Math.max(0, Math.floor(i * (r.length - 1))))];
    }
    function mediane(n) {
      return n.length ? quantile(n, 0.5) : 0;
    }
    const NOMS_NOTES = ["do", "do♯", "ré", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"];
    const COULEURS_CHAPITRES = [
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
    function estimerTempo(n, i, r, o, l) {
      const s = o - r,
        d = Math.floor((60 / 200) * i),
        f = Math.min(Math.ceil((60 / 50) * i), Math.floor(s / 2));
      if (s < i * 3 || f <= d + 2) return { bpm: null, confidence: 0, clarity: 0 };
      const g = new Float32Array(s),
        m = moyenne(n, r, o);
      for (let X = 0; X < s; X++) g[X] = n[r + X] - m;
      let p = 0;
      for (let X = 0; X < s; X++) p += g[X] * g[X];
      if (p < 1e-9) return { bpm: null, confidence: 0, clarity: 0 };
      const u = new Float32Array(f + 2);
      for (let X = d - 1; X <= f + 1; X++) {
        let S = 0;
        for (let q = 0; q + X < s; q++) S += g[q] * g[q + X];
        u[X] = (S / p) * (s / (s - X));
      }
      let v = -1,
        h = 0;
      for (let X = d; X <= f; X++) {
        const S = (60 * i) / X,
          q = Math.exp(-0.5 * (Math.log2(S / 120) / 0.9) ** 2),
          F = X * 2 <= f + 1 ? 0.5 * Math.max(0, u[Math.min(u.length - 1, X * 2)]) : 0,
          k = (u[X] + F) * q;
        u[X] >= u[X - 1] && u[X] >= u[X + 1] && k > v && ((v = k), (h = X));
      }
      if (!h) return { bpm: null, confidence: 0, clarity: 0 };
      const b = u[h - 1],
        A = u[h],
        M = u[h + 1],
        P = (b - M) / (2 * (b - 2 * A + M) || 1);
      let H = h + borner(P, -0.5, 0.5);
      const y = Math.round(h / 2);
      y >= d &&
        (60 * i) / H < 95 &&
        u[y] > 0.28 * u[h] &&
        u[y] >= u[y - 1] &&
        u[y] >= u[y + 1] &&
        (H = H / 2);
      const D = Math.max(A, u[Math.round(H)] ?? 0),
        z = borner((D - 0.2) / 0.32) * borner((l - 4) / 6),
        T = Math.round(((60 * i) / H) * 2) / 2;
      return z < 0.25 ? { bpm: null, confidence: z, clarity: D } : { bpm: T, confidence: z, clarity: D };
    }
    const PROFIL_MAJEUR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
    const PROFIL_MINEUR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    function correlation(n, i) {
      const r = moyenne(n),
        o = moyenne(i);
      let l = 0,
        s = 0,
        d = 0;
      for (let f = 0; f < n.length; f++)
        ((l += (n[f] - r) * (i[f] - o)), (s += (n[f] - r) ** 2), (d += (i[f] - o) ** 2));
      return l / (Math.sqrt(s * d) || 1);
    }
    async function analyserMorceauDirect(n, i, r) {
      fftPrecedent.fill(0);
      const o = n.sampleRate,
        l = n.length,
        s = n.getChannelData(0),
        d = n.numberOfChannels > 1 ? n.getChannelData(1) : s,
        f = new Float32Array(l);
      for (let Q = 0; Q < l; Q++) f[Q] = (s[Q] + d[Q]) * 0.5;
      const g = Math.round(o / 100),
        m = Math.max(1, Math.floor(l / g)),
        p = new Float32Array(m),
        u = new Float32Array(m);
      let v = -20,
        h = -20;
      for (let Q = 0; Q < m; Q++) {
        let re = 0,
          pe = 0;
        const de = Q * g;
        for (let Oe = de; Oe < de + g && Oe < l; Oe++) {
          const Ie = f[Oe],
            nt = Ie - (Oe > 0 ? f[Oe - 1] : 0);
          ((re += Ie * Ie), (pe += nt * nt));
        }
        const He = Math.log(re / g + 1e-10),
          ye = Math.log(pe / g + 1e-10);
        ((u[Q] = 10 * Math.log10(re / g + 1e-12)),
          (p[Q] = Math.max(0, He - v) * 0.4 + Math.max(0, ye - h)),
          (v = He),
          (h = ye));
      }
      const b = quantile(u, 0.1);
      for (let Q = 0; Q < m; Q++) {
        const re = borner((u[Q] - Math.max(b + 8, -62)) / 12);
        p[Q] *= re;
      }
      const A = new Float32Array(m);
      {
        let Q = 0;
        const re = 50;
        for (let pe = 0; pe < m; pe++)
          ((Q += p[pe]),
            pe >= re && (Q -= p[pe - re]),
            (A[pe] = Math.max(0, p[pe] - Q / Math.min(pe + 1, re))));
      }
      const M = Math.max(512, Math.ceil((l - TAILLE_FFT) / 9e3 / 128) * 128),
        P = Math.max(1, Math.floor((l - TAILLE_FFT) / M) + 1),
        H = o / M,
        y = new Float32Array(P),
        D = new Float32Array(P),
        z = new Float32Array(P),
        T = new Float32Array(P),
        X = new Float32Array(P),
        S = new Float32Array(P),
        q = new Float32Array(P),
        F = new Float32Array(P),
        k = new Float32Array(P),
        U = new Float32Array(P * 12),
        B = new Float32Array(P * NB_BANDES),
        C = new Float32Array(P * NB_MFCC),
        E = new Float32Array(P),
        L = DetecteurHauteur.forFloat32Array(TAILLE_FENETRE_HAUTEUR),
        R = new Float32Array(TAILLE_FENETRE_HAUTEUR),
        j = new Float32Array(TAILLE_FFT),
        V = P > 4500 ? 2 : 1,
        W = P > 5e3 ? 2 : 1,
        N = [];
      for (let Q = 0; Q <= NB_BANDES; Q++)
        N.push(Math.max(1, Math.round((40 * (16e3 / 40) ** (Q / NB_BANDES) * TAILLE_FFT) / o)));
      for (let Q = 0; Q < P; Q++) {
        if (Q % 200 === 0) {
          if (r?.aborted) throw new Error("aborted");
          (i?.((Q / P) * 0.85), await new Promise((Ke) => setTimeout(Ke, 0)));
        }
        const re = Q * M;
        let pe = 0,
          de = 0,
          He = 0,
          ye = 0;
        for (let Ke = 0; Ke < TAILLE_FFT; Ke++) {
          const Lt = re + Ke,
            dn = Lt < l ? f[Lt] : 0;
          ((fftReel[Ke] = dn * tablesFFT.window[Ke]), (fftImag[Ke] = 0), (j[Ke] = dn), (pe += dn * dn));
          const mn = Math.abs(dn);
          if ((mn > de && (de = mn), Lt < l)) {
            const ur = (s[Lt] - d[Lt]) * 0.5;
            ((He += dn * dn), (ye += ur * ur));
          }
        }
        (calculerFFT(),
          (y[Q] = (re + TAILLE_FFT / 2) / o),
          (D[Q] = Math.sqrt(pe / TAILLE_FFT)),
          (z[Q] = de),
          (k[Q] = borner((Math.sqrt(ye) / (Math.sqrt(He) + Math.sqrt(ye) + 1e-9)) * 2)));
        let Oe = 0,
          Ie = 0,
          nt = 0,
          $e = 0,
          Xt = 0,
          ra = 0,
          Ua = 0;
        const Yt = new Float32Array(12),
          zr = TAILLE_FFT / 2;
        for (let Ke = 1; Ke < zr; Ke++) {
          const Lt = fftAmplitude[Ke],
            dn = Lt * Lt,
            mn = (Ke * o) / TAILLE_FFT;
          ((Oe += dn),
            (Ie += mn * dn),
            mn > 150 && mn < 11e3 && ((nt += Math.log(dn + 1e-12)), ra++, (Ua += dn)),
            mn < 250 && (Xt += dn),
            (fftLog[Ke] = Math.log(1 + 120 * Lt)));
          const ur = Math.max(fftPrecedent[Ke - 1] ?? 0, fftPrecedent[Ke], fftPrecedent[Ke + 1] ?? 0);
          if ((($e += Math.max(0, fftLog[Ke] - ur)), mn > 55 && mn < 5e3)) {
            const Un = 69 + 12 * Math.log2(mn / 440);
            Yt[((Math.round(Un) % 12) + 12) % 12] += Lt;
          }
        }
        (fftPrecedent.set(fftLog),
          (S[Q] = $e / zr),
          (T[Q] = Oe > 1e-12 ? Ie / Oe : 0),
          (X[Q] = borner(Math.exp(nt / Math.max(1, ra)) / (Ua / Math.max(1, ra) + 1e-12))),
          (E[Q] = Xt / (Oe + 1e-12)));
        const ef = Yt.reduce((Ke, Lt) => Ke + Lt, 0) + 1e-9;
        for (let Ke = 0; Ke < 12; Ke++) U[Q * 12 + Ke] = Yt[Ke] / ef;
        for (let Ke = 0; Ke < NB_BANDES; Ke++) {
          let Lt = 0;
          const dn = N[Ke],
            mn = Math.max(dn + 1, N[Ke + 1]);
          for (let Un = dn; Un < mn && Un < zr; Un++) Lt += fftAmplitude[Un];
          const ur = Lt / (mn - dn);
          B[Q * NB_BANDES + Ke] = borner((enDecibels(ur) - 12 + 92) / 86) ** 1.35;
        }
        if (Q % W === 0 && D[Q] > 1e-5) {
          ((Meyda.bufferSize = TAILLE_FFT),
            (Meyda.sampleRate = o),
            (Meyda.numberOfMFCCCoefficients = NB_MFCC));
          const Ke = Meyda.extract("mfcc", j);
          if (Ke)
            for (let Lt = 0; Lt < NB_MFCC; Lt++) C[Q * NB_MFCC + Lt] = Number.isFinite(Ke[Lt]) ? Ke[Lt] : 0;
        } else if (Q > 0)
          for (let Ke = 0; Ke < NB_MFCC; Ke++) C[Q * NB_MFCC + Ke] = C[(Q - 1) * NB_MFCC + Ke];
        if (Q % V === 0 && D[Q] > 0.002) {
          const Ke = Math.max(0, re + TAILLE_FFT / 2 - TAILLE_FENETRE_HAUTEUR / 2);
          for (let mn = 0; mn < TAILLE_FENETRE_HAUTEUR; mn++) R[mn] = Ke + mn < l ? f[Ke + mn] : 0;
          const [Lt, dn] = L.findPitch(R, o);
          Lt > 50 && Lt < 1500 && ((q[Q] = Lt), (F[Q] = dn));
        } else Q > 0 && V > 1 && ((q[Q] = q[Q - 1]), (F[Q] = F[Q - 1]));
      }
      const Z = Array.from(D, (Q) => enDecibels(Q)),
        G = quantile(Z, 0.1),
        Y = Math.min(-48, Math.max(-62, G + 8)),
        _ = G < -50 ? Math.max(Y + 6, G + 10) : Y + 6,
        ne = Z.map((Q) => Q > _),
        ie = ne.filter(Boolean).length,
        ge = ie / P,
        Xe = Z.filter((Q) => Q < Y).length / P,
        Ae = [],
        Me = [],
        le = Math.max(3, Math.round(0.35 * H)),
        ue = Math.max(1, Math.round(0.04 * H)),
        ze = quantile(S, 0.995) || 1,
        Ee = Math.max(1, Math.round(0.06 * H));
      for (let Q = 1; Q < P - 1; Q++) {
        const re = S[Q];
        if (re < ze * 0.07 || !ne[Q]) continue;
        let pe = !0;
        for (let ye = Math.max(0, Q - ue); ye <= Math.min(P - 1, Q + ue); ye++) S[ye] > re && (pe = !1);
        if (!pe) continue;
        const de = [];
        for (let ye = Math.max(0, Q - le); ye <= Math.min(P - 1, Q + le); ye++) de.push(S[ye]);
        const He = mediane(de) * 1.5 + ze * 0.05;
        re < He ||
          (Me.length && Q - Me[Me.length - 1].f < Ee) ||
          Me.push({ t: y[Q], f: Q, strength: borner(re / ze) });
      }
      Me.forEach((Q) => {
        let re = Q.f;
        for (let ye = Q.f; ye < Math.min(P, Q.f + Math.round(0.08 * H)); ye++) D[ye] > D[re] && (re = ye);
        const pe = Z[re];
        let de = 0;
        for (
          let ye = re;
          ye < Math.min(P, re + Math.round(4 * H)) &&
          ((de = (ye - re) / H), !(Z[ye] < pe - 20 || (ye > re + 2 && S[ye] > S[Q.f] * 0.8)));
          ye++
        );
        const He = Q.strength > 0.45 || (re - Q.f) / H < 0.02;
        (Ae.push({
          t: Q.t,
          kind: "attack",
          intensity: borner(Q.strength * 0.8 + borner((pe + 50) / 50) * 0.3),
          label: He ? "Attaque franche" : "Attaque douce",
          note: `${pe.toFixed(0)} dB · déclin ${de < 4 ? de.toFixed(2) + " s" : "> 4 s"}`,
        }),
          de > 1.1 &&
            pe > _ + 10 &&
            Ae.push({
              t: Q.t + 0.05,
              kind: "resonance",
              intensity: borner(de / 4),
              label: "Résonance longue",
              note: `déclin de 20 dB en ${de.toFixed(1)} s`,
            }));
      });
      const Ve = Me.length / Math.max(1, n.duration * Math.max(0.15, ge)),
        De = Math.max(0.5, quantile(z, 0.985));
      let Be = -1e9;
      for (let Q = 1; Q < P - 1; Q++)
        z[Q] >= De &&
          z[Q] >= z[Q - 1] &&
          z[Q] >= z[Q + 1] &&
          y[Q] - Be > 0.5 &&
          (Ae.push({
            t: y[Q],
            kind: "peak",
            intensity: borner(z[Q]),
            label: z[Q] > 0.98 ? "Crête à la limite" : "Crête",
            note: `${enDecibels(z[Q]).toFixed(1)} dBFS`,
          }),
          (Be = y[Q]));
      const Re = [];
      {
        const Q = Math.round(300);
        let re = -1,
          pe = 0,
          de = "silence";
        const He = new Float32Array(m);
        for (let ye = 0; ye < m; ye++) {
          let Oe = -120;
          for (let Ie = Math.max(0, ye - Q); Ie < Math.min(m, ye + Q); Ie += 10) Oe = Math.max(Oe, u[Ie]);
          He[ye] = Oe;
        }
        for (let ye = 0; ye <= m; ye++) {
          const Oe = ye < m ? u[ye] : 0,
            Ie = Oe < Y,
            nt = Oe < He[Math.min(m - 1, ye)] - 24 && Oe < _ + 6,
            $e = ye < m && (Ie || nt);
          ($e && re < 0 && ((re = ye), (pe = 0), (de = Ie ? "silence" : "dip")),
            $e && ((pe = Math.max(pe, He[ye] - Oe)), Ie && (de = "silence")),
            !$e &&
              re >= 0 &&
              ((ye - re) / 100 >= 0.12 &&
                Re.push({ start: re / 100, end: ye / 100, depth: borner(pe / 50), kind: de }),
              (re = -1)));
        }
      }
      Re.forEach((Q) => {
        Q.end - Q.start > 0.6 &&
          Ae.push({
            t: Q.start,
            kind: "silence",
            intensity: 0.2,
            label: Q.kind === "silence" ? "Silence" : "Respiration",
            note: `${(Q.end - Q.start).toFixed(1)} s`,
          });
      });
      const Se = estimerTempo(A, 100, 0, m, Me.length),
        Qe = [],
        Ge = 6;
      if (n.duration >= 8)
        for (let Q = 0; Q + Ge <= n.duration + 0.01; Q += 2) {
          const re = Math.floor(Q * 100),
            pe = Math.min(m, Math.floor((Q + Ge) * 100)),
            de = Me.filter((ye) => ye.t >= Q && ye.t < Q + Ge).length,
            He = estimerTempo(A, 100, re, pe, de);
          Qe.push({ start: Q, end: Q + Ge, bpm: He.bpm, confidence: He.confidence });
        }
      const Ue = Qe.filter((Q) => Q.bpm);
      let Te = { bpm: Se.bpm, confidence: Se.confidence, alternatives: [], variable: !1 };
      if (Ue.length >= 2) {
        const Q = [];
        (Ue.forEach((de) => {
          const He = Q.find((ye) => Math.abs(Math.log2(de.bpm / ye.bpm)) < 0.07);
          He ? ((He.bpm = (He.bpm * He.n + de.bpm) / (He.n + 1)), He.n++) : Q.push({ bpm: de.bpm, n: 1 });
        }),
          Q.sort((de, He) => He.n - de.n));
        const re = Q[0],
          pe = Q.length > 1 && Q[1].n >= 2;
        ((Te = {
          bpm: Math.round(re.bpm * 2) / 2,
          confidence: borner(
            moyenne(Ue.map((de) => de.confidence)) * (re.n / Math.max(Ue.length, Qe.length * 0.6)),
          ),
          alternatives: Q.slice(1, 3).map((de) => Math.round(de.bpm)),
          variable: pe,
        }),
          Te.confidence < 0.2 &&
            !Se.bpm &&
            (Te = { bpm: null, confidence: Te.confidence, alternatives: [], variable: !1 }));
      } else
        Qe.length > 2 &&
          !Ue.length &&
          (Te = { bpm: null, confidence: Math.min(Se.confidence, 0.15), alternatives: [], variable: !1 });
      for (let Q = 1; Q < Qe.length; Q++) {
        const re = Qe[Q - 1],
          pe = Qe[Q];
        if (re.bpm && pe.bpm) {
          const de = Math.abs(Math.log2(pe.bpm / re.bpm));
          de > 0.09 &&
            Math.abs(de - 1) > 0.06 &&
            (Ae.some((ye) => ye.kind === "rupture" && Math.abs(ye.t - (pe.start + 4)) < 4) ||
              Ae.push({
                t: pe.start + 4,
                kind: "rupture",
                intensity: 0.85,
                label: "Changement de rythme",
                note: `${Math.round(re.bpm)} → ${Math.round(pe.bpm)} BPM`,
              }));
        }
      }
      const dt = [];
      {
        const Q = [];
        Qe.length
          ? Qe.forEach((re) => {
              if (!re.bpm) return;
              const pe = Q[Q.length - 1];
              pe && Math.abs(Math.log2(re.bpm / pe.bpm)) < 0.05 && re.start <= pe.end
                ? (pe.end = re.end)
                : Q.push({ start: pe ? Math.max(re.start, pe.end - 2) : re.start, end: re.end, bpm: re.bpm });
            })
          : Te.bpm && Q.push({ start: 0, end: n.duration, bpm: Te.bpm });
        for (let re = 0; re < Q.length; re++) {
          const pe = Q[re],
            de = re > 0 ? Math.max(pe.start, Q[re - 1].end - 3) : pe.start,
            He = 60 / pe.bpm;
          let ye = 0,
            Oe = -1;
          for (let Ie = 0; Ie < He; Ie += 0.01) {
            let nt = 0;
            for (let $e = de + Ie; $e < pe.end; $e += He) nt += A[Math.min(m - 1, Math.round($e * 100))] ?? 0;
            nt > Oe && ((Oe = nt), (ye = Ie));
          }
          for (let Ie = de + ye; Ie < pe.end; Ie += He)
            (!dt.length || Ie - dt[dt.length - 1] > He * 0.6) && dt.push(Ie);
        }
      }
      const Ht = [];
      for (let Q = 0; Q < P; Q++) ne[Q] && F[Q] > 0.9 && q[Q] > 0 && Ht.push(Q);
      const Dt = ie ? Ht.length / ie : 0,
        Vt = Ht.map((Q) => q[Q]);
      let Qt = { medianHz: null, rangeSemitones: 0, label: null, confidence: Dt };
      if (Dt > 0.25 && Vt.length > 8) {
        const Q = mediane(Vt),
          re = quantile(Vt, 0.1),
          pe = quantile(Vt, 0.9);
        Qt = {
          medianHz: Q,
          rangeSemitones: 12 * Math.log2(pe / re),
          label: nomDeNote(Q)?.note ?? null,
          confidence: borner(Dt * 1.4),
        };
      }
      let vn = 0,
        en = 0;
      for (let Q = 1; Q < Ht.length; Q++)
        Ht[Q] - Ht[Q - 1] === 1 && ((vn += Math.abs(12 * Math.log2(q[Ht[Q]] / q[Ht[Q - 1]]))), en++);
      const tn = en ? (vn / en) * H : 0,
        ht = new Array(12).fill(0);
      let Ze = 0;
      for (let Q = 0; Q < P; Q++)
        if (!(!ne[Q] || X[Q] > 0.3)) {
          Ze++;
          for (let re = 0; re < 12; re++) ht[re] += U[Q * 12 + re];
        }
      let ke = { label: null, confidence: 0, mode: null };
      const nn = new Array(12).fill(0);
      Vt.forEach((Q) => {
        const re = Math.round(69 + 12 * Math.log2(Q / 440));
        nn[((re % 12) + 12) % 12]++;
      });
      const ga = nn.filter((Q) => Q >= H * 0.3).length;
      if (Ze > H * 2.5 && ga >= 3) {
        const Q = Math.max(...ht),
          re = ht.filter((Oe) => Oe >= Q * 0.5).length;
        let pe = { r: -1, label: "", mode: "" },
          de = -1;
        for (let Oe = 0; Oe < 12; Oe++)
          for (const Ie of ["majeur", "mineur"]) {
            const nt = Ie === "majeur" ? PROFIL_MAJEUR : PROFIL_MINEUR,
              $e = ht.map((ra, Ua) => ht[(Oe + Ua) % 12]),
              Xt = correlation($e, nt);
            Xt > pe.r
              ? ((de = pe.r), (pe = { r: Xt, label: `${NOMS_NOTES[Oe]} ${Ie}`, mode: Ie }))
              : Xt > de && (de = Xt);
          }
        const He = borner((Dt - 0.2) / 0.3),
          ye =
            borner((pe.r - 0.55) / 0.3) *
            borner((pe.r - de) / 0.08) *
            He *
            (re >= 3 && re <= 8 ? 1 : 0.25) *
            (tn > 25 ? 0.4 : 1);
        ke =
          ye >= 0.2
            ? { label: pe.label, confidence: ye, mode: pe.mode }
            : { label: null, confidence: ye, mode: null };
      }
      let Vn = 0;
      {
        const Q = [];
        for (let He = 0; He < m; He++) Q.push(Math.max(0, u[He] - Y));
        const re = moyenne(Q);
        let pe = 0,
          de = 0;
        for (let He = 0.5; He <= 15; He += 0.25) {
          let ye = 0,
            Oe = 0;
          for (let nt = 0; nt < Q.length; nt += 1) {
            const $e = (2 * Math.PI * He * nt) / 100;
            ((ye += (Q[nt] - re) * Math.cos($e)), (Oe += (Q[nt] - re) * Math.sin($e)));
          }
          const Ie = ye * ye + Oe * Oe;
          ((de += Ie), He >= 2.5 && He <= 7 && (pe += Ie));
        }
        Vn = de ? pe / de : 0;
      }
      {
        const Q = Re.filter((re) => re.end - re.start < 1).length / Math.max(1, n.duration / 10);
        ke.label && !Se.bpm && Q > 3 && (ke = { label: null, confidence: ke.confidence * 0.3, mode: null });
      }
      const on = 0.5,
        It = Math.max(1, Math.ceil(n.duration / on)),
        Mr = Math.max(1, Math.round(on * H)),
        Dn = 18,
        Wn = [],
        Xn = [],
        ba = [],
        or = [],
        ta = [],
        sr = [],
        Gt = [];
      for (let Q = 0; Q < It; Q++) {
        const re = Math.min(P - 1, Q * Mr),
          pe = Math.min(P, re + Mr);
        let de = 0,
          He = 0,
          ye = 0,
          Oe = 0,
          Ie = 0;
        const nt = new Array(12).fill(0);
        for (let Yt = re; Yt < pe; Yt++) {
          ((de += D[Yt] ** 2),
            (He += X[Yt]),
            (ye += Math.log2(Math.max(50, T[Yt]))),
            F[Yt] > 0.9 && Oe++,
            (Ie += E[Yt]));
          for (let zr = 1; zr <= 12; zr++) nt[zr - 1] += C[Yt * NB_MFCC + zr];
        }
        const $e = Math.max(1, pe - re),
          Xt = enDecibels(Math.sqrt(de / $e)),
          ra = Q * on,
          Ua = Me.filter((Yt) => Yt.t >= ra - 0.75 && Yt.t < ra + on + 0.75).length / (on + 1.5);
        (Xn.push(Xt),
          ba.push(Ua),
          or.push(He / $e),
          ta.push(ye / $e),
          sr.push(Oe / $e),
          Gt.push(Xt < Y + 2),
          Wn.push([
            ...nt.map((Yt) => Yt / $e),
            Xt / 6,
            (He / $e) * 8,
            ye / $e,
            Math.sqrt(Ua) * 2,
            (Oe / $e) * 3,
            (Ie / $e) * 3,
          ]));
      }
      const mo = Wn.filter((Q, re) => !Gt[re]),
        On = new Array(Dn).fill(0),
        Sn = new Array(Dn).fill(1);
      if (mo.length > 1)
        for (let Q = 0; Q < Dn; Q++)
          ((On[Q] = moyenne(mo.map((re) => re[Q]))), (Sn[Q] = ecartType(mo.map((re) => re[Q])) || 1));
      const po = [...new Array(12).fill(0.55), 1.2, 1, 1, 1.2, 0.9, 0.7],
        Zn = Wn.map((Q) => Q.map((re, pe) => ((re - On[pe]) / Sn[pe]) * po[pe])),
        Ra = (Q, re) => {
          let pe = 0;
          for (let de = 0; de < Dn; de++) pe += (Q[de] - re[de]) ** 2;
          return Math.sqrt(pe / Dn);
        },
        Aa = 4,
        ya = new Float32Array(It);
      for (let Q = Aa; Q < It - Aa; Q++) {
        let re = 0,
          pe = 0,
          de = 0,
          He = 0;
        for (let ye = Q - Aa; ye < Q + Aa; ye++)
          for (let Oe = ye + 1; Oe < Q + Aa; Oe++) {
            const Ie = Gt[ye] !== Gt[Oe] ? 2 : Ra(Zn[ye], Zn[Oe]);
            ye < Q != Oe < Q ? ((re += Ie), de++) : ((pe += Ie), He++);
          }
        ya[Q] = Math.max(0, re / de - pe / He);
      }
      const yn = moyenne(ya),
        an = ecartType(ya),
        Et = [0];
      for (let Q = 2; Q < It - 2; Q++) {
        let re = !0;
        for (let pe = Q - 3; pe <= Q + 3; pe++) pe !== Q && ya[pe] > ya[Q] && (re = !1);
        re && ya[Q] > Math.max(0.12, yn + an * 0.9) && Q - Et[Et.length - 1] >= 4 && Et.push(Q);
      }
      Et.push(It);
      const Bn = [];
      for (let Q = 0; Q < Et.length - 1; Q++) {
        const re = Et[Q],
          pe = Et[Q + 1],
          de = moyenne(Xn.slice(re, pe)),
          He = moyenne(or.slice(re, pe)),
          ye = moyenne(ba.slice(re, pe)),
          Oe = moyenne(sr.slice(re, pe)),
          Ie = Gt.slice(re, pe).filter(Boolean).length / (pe - re);
        let nt = "Nappe calme",
          $e = "calme",
          Xt = 0.6;
        if (
          (Ie > 0.7
            ? ((nt = "Silence habité"), ($e = "silence"), (Xt = 0.6 + Ie * 0.35))
            : ye > 1.6 && He < 0.35
              ? ((nt = "Motif rythmique"), ($e = "rythmique"), (Xt = borner(0.5 + ye / 8)))
              : He > 0.3
                ? ((nt = "Matière bruitée"), ($e = "bruité"), (Xt = borner(0.5 + He)))
                : Oe > 0.35
                  ? ((nt = "Ligne harmonique"), ($e = "mélodique"), (Xt = borner(0.45 + Oe * 0.6)))
                  : de > -20 && ((nt = "Corps dense"), ($e = "dense"), (Xt = 0.65)),
          Bn.push({
            start: re * on,
            end: Math.min(n.duration, pe * on),
            label: nt,
            character: $e,
            confidence: Xt,
            color: {
              silence: "#6c716b",
              rythmique: "#ffbb82",
              bruité: "#9adfc7",
              dense: "#e8ddc2",
              mélodique: "#b6cf8c",
              calme: "#77a9a1",
            }[$e],
          }),
          Q > 0)
        ) {
          const ra = Bn[Q - 1],
            Ua = ya[re];
          Ae.push({
            t: re * on,
            kind: ra.character !== $e ? "texture" : "rupture",
            intensity: borner(Ua / (yn + an * 3 || 1)),
            label: ra.character !== $e ? "Changement de texture" : "Rupture de matière",
            note: `${ra.label} → ${nt}`,
          });
        }
      }
      const go = [];
      for (let Q = 1; Q < It; Q++) !Gt[Q] && !Gt[Q - 1] && go.push(Ra(Zn[Q], Zn[Q - 1]));
      const Ci = borner(quantile(go, 0.75) * 2.1, 0.55, 1.25),
        tt = [
          {
            id: 0,
            label: "Silence",
            color: COULEURS_CHAPITRES[0],
            count: 0,
            centroid: new Array(Dn).fill(0),
            level: Y,
            flatness: 0,
            onsetRate: 0,
            harmonic: 0,
            firstAt: -1,
            visits: 0,
          },
        ],
        qa = new Int8Array(It),
        Jn = [new Array(Dn).fill(0)];
      for (let Q = 0; Q < It; Q++) {
        if (Gt[Q]) {
          ((qa[Q] = 0), tt[0].count++, tt[0].firstAt < 0 && (tt[0].firstAt = Q * on));
          continue;
        }
        let re = -1,
          pe = 1 / 0;
        for (let He = 1; He < tt.length; He++) {
          const ye = Ra(Zn[Q], tt[He].centroid);
          ye < pe && ((pe = ye), (re = He));
        }
        (re < 0 || (pe > Ci && tt.length < 10)) &&
          ((re = tt.length),
          tt.push({
            id: re,
            label: "",
            color: COULEURS_CHAPITRES[re % COULEURS_CHAPITRES.length],
            count: 0,
            centroid: Zn[Q].slice(),
            level: 0,
            flatness: 0,
            onsetRate: 0,
            harmonic: 0,
            firstAt: Q * on,
            visits: 0,
          }),
          Jn.push(new Array(Dn).fill(0)));
        const de = tt[re];
        de.count++;
        for (let He = 0; He < Dn; He++)
          ((Jn[re][He] += Zn[Q][He]), (de.centroid[He] = Jn[re][He] / de.count));
        ((de.level += Xn[Q]),
          (de.flatness += or[Q]),
          (de.onsetRate += ba[Q]),
          (de.harmonic += sr[Q]),
          (qa[Q] = re));
      }
      for (let Q = 1; Q < tt.length; Q++) {
        if (tt[Q].count >= 3 || tt[Q].count === 0) continue;
        let re = -1,
          pe = 1 / 0;
        for (let de = 1; de < tt.length; de++) {
          if (de === Q || tt[de].count < 3) continue;
          const He = Ra(tt[Q].centroid, tt[de].centroid);
          He < pe && ((pe = He), (re = de));
        }
        if (re > 0) {
          for (let de = 0; de < It; de++) qa[de] === Q && (qa[de] = re);
          ((tt[re].count += tt[Q].count),
            (tt[re].level += tt[Q].level),
            (tt[re].flatness += tt[Q].flatness),
            (tt[re].onsetRate += tt[Q].onsetRate),
            (tt[re].harmonic += tt[Q].harmonic),
            (tt[Q].count = 0));
        }
      }
      tt.forEach((Q) => {
        Q.id === 0 ||
          !Q.count ||
          ((Q.level /= Q.count),
          (Q.flatness /= Q.count),
          (Q.onsetRate /= Q.count),
          (Q.harmonic /= Q.count),
          (Q.label =
            Q.onsetRate > 1.6
              ? Q.level > -22
                ? "Pulsé dense"
                : "Pulsé léger"
              : Q.flatness > 0.3
                ? "Grain bruité"
                : Q.harmonic > 0.35
                  ? tn > 25
                    ? "Voix / glissement"
                    : "Tenue harmonique"
                  : Q.level > -22
                    ? "Masse sonore"
                    : "Fond calme"));
      });
      const na = [];
      {
        let Q = -1,
          re = 0;
        const pe = new Map();
        for (let de = 0; de <= It; de++) {
          const He = de < It ? qa[de] : -2;
          if (He !== Q) {
            if (Q >= 0 && de - re >= 2) {
              tt[Q].visits++;
              const ye = pe.get(Q);
              (ye !== void 0 &&
                Q !== 0 &&
                re * on - ye > 3 &&
                na.push({
                  from: tt[Q].firstAt,
                  to: re * on,
                  similarity: 0.85,
                  label: `Retour : ${tt[Q].label.toLowerCase()}`,
                }),
                pe.set(Q, (de - 1) * on));
            }
            ((Q = He), (re = de));
          }
        }
      }
      na.forEach((Q) =>
        Ae.push({
          t: Q.to,
          kind: "return",
          intensity: 0.6,
          label: "Retour d’un état",
          note: Q.label.replace("Retour : ", ""),
        }),
      );
      let ka = null;
      {
        const re = [];
        for (let de = 0; de + 4 <= It; de += 2) {
          if (Gt.slice(de, de + 4).some(Boolean)) continue;
          const He = moyenne(Xn.slice(de, de + 4));
          if (He < _ + 6) continue;
          const ye = moyenne(ba.slice(de, de + 4)),
            Oe = moyenne(or.slice(de, de + 4)),
            Ie = moyenne(sr.slice(de, de + 4)),
            nt = moyenne(ta.slice(de, de + 4));
          re.push({
            start: de * on,
            level: He,
            v: [Math.sqrt(ye), Oe * 4, Ie * 2, nt / 2],
            od: ye,
            fl: Oe,
            hm: Ie,
            ce: nt,
          });
        }
        let pe = 0;
        for (let de = 0; de < re.length; de++)
          for (let He = de + 1; He < re.length; He++) {
            const ye = re[de],
              Oe = re[He];
            if (Math.abs(ye.level - Oe.level) > 2 || Oe.start - ye.start < 4) continue;
            let Ie = 0;
            for (let nt = 0; nt < 4; nt++) Ie += (ye.v[nt] - Oe.v[nt]) ** 2;
            if (Ie > pe) {
              pe = Ie;
              const nt = (Xt) =>
                  `${Xt.od.toFixed(1)} attaques/s · ${Xt.fl > 0.3 ? "bruitée" : Xt.hm > 0.35 ? "harmonique" : "mixte"} · centre ${Math.round(2 ** Xt.ce)} Hz`,
                $e = [];
              (Math.abs(ye.od - Oe.od) > 0.8 &&
                $e.push(
                  ye.od > Oe.od
                    ? "A est découpé en attaques, B s’écoule"
                    : "B est découpé en attaques, A s’écoule",
                ),
                Math.abs(ye.fl - Oe.fl) > 0.1 &&
                  $e.push(
                    ye.fl > Oe.fl
                      ? "A est plus granuleux (bruit large)"
                      : "B est plus granuleux (bruit large)",
                  ),
                Math.abs(ye.hm - Oe.hm) > 0.15 &&
                  $e.push(ye.hm > Oe.hm ? "A porte une hauteur nette" : "B porte une hauteur nette"),
                Math.abs(ye.ce - Oe.ce) > 0.5 &&
                  $e.push(ye.ce > Oe.ce ? "A est plus clair" : "B est plus clair"),
                (ka = {
                  a: { start: ye.start, end: ye.start + 2, level: ye.level, description: nt(ye) },
                  b: { start: Oe.start, end: Oe.start + 2, level: Oe.level, description: nt(Oe) },
                  distance: Math.sqrt(Ie),
                  differences: $e,
                }));
            }
          }
        pe < 0.25 && (ka = null);
      }
      const Na = moyenne(X.filter((Q, re) => ne[re])),
        aa = Math.sqrt(
          moyenne(
            Array.from(D)
              .filter((Q, re) => ne[re])
              .map((Q) => Q * Q),
          ),
        ),
        Pa = quantile(z, 0.999),
        wt = enDecibels(Pa) - enDecibels(aa || 1e-9),
        ir = Te.bpm ? Te.confidence : 0,
        lr = Re.filter((Q) => Q.end - Q.start < 1).length / Math.max(1, n.duration / 10),
        Ln = {
          Silence: borner((0.1 - ge) * 12) + borner((-55 - enDecibels(aa || 1e-9)) / 10) * 0.5,
          Impacts:
            (borner((wt - 12) / 12) * 0.45 + borner((1.5 - Ve) / 1.5) * 0.25 + borner(1 - ir * 2) * 0.1) *
              borner((1 - ge) * 2.5) +
            borner((0.85 - ge) * 1.4) * 0.3,
          Voix:
            borner(Dt * 4) * borner((Vn - 0.2) / 0.3) * 0.35 +
            borner(Dt * 1.6) * 0.2 +
            borner(tn / 30) * 0.15 +
            borner(lr / 4) * 0.3 -
            ir * 0.3,
          Musique:
            (ir * 0.6 +
              borner(Dt * 1.5) * 0.2 * borner(1 - tn / 50) +
              (ke.label ? 0.2 : 0) +
              borner((0.25 - Na) * 3) * 0.1) *
            (ir < 0.2 && lr > 3 ? 0.55 : 1),
          Ambiance:
            borner((Na - 0.05) / 0.2) * 0.4 +
            (ge > 0.85 && Ve < 1 ? 0.25 : 0) +
            borner((14 - wt) / 10) * 0.15 +
            borner(1 - ir * 2) * 0.15 +
            borner(1 - Dt * 3) * 0.2 -
            borner(Dt * 2) * 0.15,
        };
      ge < 0.05 && ((Ln.Impacts *= 0.2), (Ln.Voix *= 0.1), (Ln.Musique *= 0.1), (Ln.Ambiance *= 0.3));
      const wr = {
          Silence: "presque aucune trame au-dessus du plancher",
          Impacts: `crête ${wt.toFixed(0)} dB au-dessus du corps, attaques isolées`,
          Voix: `modulation syllabique ${(Vn * 100).toFixed(0)} %, hauteur glissante`,
          Musique: Te.bpm
            ? `pulsation ${Math.round(Te.bpm)} BPM${ke.label ? ", tonalité lisible" : ""}`
            : "organisation harmonique",
          Ambiance: `planéité ${(Na * 100).toFixed(0)} %, pas de pouls stable`,
        },
        Xs = Object.entries(Ln).map(([Q, re]) => ({ label: Q, v: Math.max(0.01, re) })),
        xa = Xs.reduce((Q, re) => Q + re.v, 0),
        bo = Xs.map((Q) => ({
          label: Q.label,
          confidence: Math.round((Q.v / xa) * 100),
          note: wr[Q.label],
        })).sort((Q, re) => re.confidence - Q.confidence);
      Ae.sort((Q, re) => Q.t - re.t);
      const Ia = [];
      for (let Q = 0; Q < m; Q += 50) {
        let re = 0,
          pe = 0;
        for (let He = Math.max(0, Q - 150); He < Math.min(m, Q + 150); He++)
          ((re += 10 ** (u[He] / 10)), pe++);
        const de = 10 * Math.log10(re / Math.max(1, pe) + 1e-12);
        de > _ && Ia.push(de);
      }
      const fr = Math.sqrt(moyenne(Array.from(D, (Q) => Q * Q))),
        Qn = [];
      (Te.bpm || Qn.push("Pouls trop irrégulier ou trop faible : tempo laissé indéterminé."),
        Te.variable &&
          Qn.push(
            `Tempo variable : ${Te.bpm} BPM dominant, autres régions à ${Te.alternatives.join(", ")} BPM.`,
          ),
        ke.label || Qn.push("Pas assez de notes stables : tonalité laissée indéterminée."),
        Qt.medianHz || Qn.push("Hauteur rarement nette : fondamentale globale indéterminée."),
        enDecibels(Pa) > -0.3 && Qn.push("Crêtes à 0 dBFS : écrêtage possible dans la source."),
        P >= 8950 &&
          Qn.push(
            "Fichier long : trames spectrales espacées pour rester fluide (tempo calculé à pleine résolution).",
          ),
        n.numberOfChannels < 2 && Qn.push("Source mono : largeur stéréo nulle par construction."));
      const Gn = bo[0],
        In = [
          ge < 0.05
            ? `Le fichier se tient presque entièrement sous ${Y.toFixed(0)} dB : un silence habité par un fond de ${G.toFixed(0)} dB.`
            : `${Gn.label} probable (${Gn.confidence} %) — ${Gn.note}.`,
          Te.bpm
            ? `Pouls ${Te.variable ? "dominant" : "estimé"} à ${Math.round(Te.bpm)} BPM (${Math.round(Te.confidence * 100)} %).`
            : "Aucun pouls assez stable.",
          Qt.medianHz
            ? `Fondamentale médiane ${Math.round(Qt.medianHz)} Hz (${Qt.label}), étendue ${Qt.rangeSemitones.toFixed(0)} demi-tons.`
            : "",
          ke.label ? `Couleur tonale : ${ke.label}.` : "",
          `${Bn.length} section${Bn.length > 1 ? "s" : ""}, ${tt.filter((Q) => Q.count && Q.id).length} états distincts, ${na.length} retour${na.length > 1 ? "s" : ""}, ${Re.length} pause${Re.length > 1 ? "s" : ""}.`,
        ]
          .filter(Boolean)
          .join(" ");
      return (
        i?.(1),
        {
          duration: n.duration,
          sampleRate: o,
          channels: n.numberOfChannels,
          frameTime: y,
          rmsCurve: D,
          peaks: z,
          centroidCurve: T,
          flatnessCurve: X,
          pitchCurve: q,
          clarityCurve: F,
          widthCurve: k,
          fluxCurve: S,
          chromaCurve: U,
          bandFrames: B,
          bandCount: NB_BANDES,
          frameCount: P,
          fps: H,
          events: Ae.slice(0, 500),
          sections: Bn,
          recurrences: na.slice(0, 8),
          classes: bo,
          tempo: Te,
          tempoMap: Qe,
          beats: Float32Array.from(dt),
          key: ke,
          pitch: Qt,
          pauses: Re,
          states: tt.filter((Q) => Q.count > 0 || Q.id === 0),
          stateSeq: qa,
          stateWindow: on,
          contrast: ka,
          metrics: {
            peakDb: enDecibels(Pa),
            rmsDb: enDecibels(fr),
            crestDb: wt,
            dynamicDb: Ia.length ? quantile(Ia, 0.95) - quantile(Ia, 0.1) : 0,
            silenceRatio: Xe,
            brightness: moyenne(T.filter((Q, re) => ne[re])),
            harmonicity: Dt,
            stereoWidth: moyenne(k),
            attackRate: Ve,
            noiseFloorDb: G,
            syllabic: Vn,
            glideRate: tn,
          },
          summary: In,
          warnings: Qn,
        }
      );
    }
    let fileAnalyses = Promise.resolve();
    function analyserMorceau(n, i, r) {
      const o = fileAnalyses.then(() => analyserMorceauDirect(n, i, r));
      return ((fileAnalyses = o.catch(() => {})), o);
    }
    function nomDeNote(n) {
      if (!n || n <= 0) return null;
      const i = Math.round(69 + 12 * Math.log2(n / 440)),
        r = Math.round(1200 * Math.log2(n / (440 * 2 ** ((i - 69) / 12))));
      return { note: `${NOMS_NOTES[((i % 12) + 12) % 12]}${Math.floor(i / 12) - 1}`, cents: r };
    }
    function imageDepuisTemps(n, i) {
      return Math.max(
        0,
        Math.min(n.frameCount - 1, Math.round(i * n.fps - ((TAILLE_FFT / 2) * n.fps) / n.sampleRate)),
      );
    }
    return { COULEURS_CHAPITRES, analyserMorceau, imageDepuisTemps };
  }

  const Meyda = fabriquerMeyda();
  const { PitchDetector: DetecteurHauteur } = fabriquerPitchy(fabriquerFFT());
  const analyse = fabriquerAnalyse(Meyda, DetecteurHauteur);

  // --- Worker d'analyse : exactement le même code, assemblé à partir des fabriques (aucune copie à part).
  const SOURCE_TRAVAILLEUR = `(function () {
"use strict";
const Meyda = (${fabriquerMeyda})();
const FFT = (${fabriquerFFT})();
const Pitchy = (${fabriquerPitchy})(FFT);
const analyse = (${fabriquerAnalyse})(Meyda, Pitchy.PitchDetector);
self.onmessage = async ({ data }) => {
  try {
    const resultat = await analyse.analyserMorceau({ ...data, getChannelData: (voie) => data.audio[voie] }, (avancement) => postMessage({ progress: avancement }));
    postMessage({ a: resultat });
  } catch {
    postMessage({ fail: true });
  }
};
})();`;
  const BLOB_TRAVAILLEUR = typeof self !== "undefined" && self.Blob && new Blob([SOURCE_TRAVAILLEUR], { type: "text/javascript;charset=utf-8" });
  function TravailleurAnalyse() {
    let adresse;
    try {
      adresse = BLOB_TRAVAILLEUR && (self.URL || self.webkitURL).createObjectURL(BLOB_TRAVAILLEUR);
      if (!adresse) throw "";
      const travailleur = new Worker(adresse);
      travailleur.addEventListener("error", () => (self.URL || self.webkitURL).revokeObjectURL(adresse));
      return travailleur;
    } catch {
      return new Worker("data:text/javascript;charset=utf-8," + encodeURIComponent(SOURCE_TRAVAILLEUR));
    }
  }

  Object.assign(R, analyse, { Meyda, DetecteurHauteur, fabriquerAnalyse, TravailleurAnalyse });
})(window.Resonance);
