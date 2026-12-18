/* Sillage — visions de l'observatoire : instruments (VU, oscilloscope, spectre, spectrogramme, stéréo) et questions
   (L'attente, Le vide, La largeur, Le grain, Les états, Les vitesses), avec leurs variantes. Chaque fabrique renvoie { draw(contexte) }. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { BANDES_SPECTRE, BANDES_STEREO, FREQ_MAX, FREQ_MIN, HISTORIQUE_PAR_SECONDE, borner } = interne;
  // depuis sillage-analyse.js
  const { noteDepuisFrequence } = interne;
  // depuis sillage-visions-commun.js
  const {
    COULEURS,
    DEUX_PI,
    etiquette,
    fondDegrade,
    fondSombre,
    hexVersRgba,
    indexHistorique,
    melanger,
    niveauHistorique,
    poussiereGraine,
    presetCourant,
    repereCentral,
    reperesDeCoin,
    sortieCubique,
    spectreHistorique,
    spectreHistoriqueCourt,
  } = interne;

  function rectangleArrondi(i, f, l, s, m, r) {
    const b = Math.min(r, s / 2, m / 2);
    i.beginPath();
    i.moveTo(f + b, l);
    i.arcTo(f + s, l, f + s, l + m, b);
    i.arcTo(f + s, l + m, f, l + m, b);
    i.arcTo(f, l + m, f, l, b);
    i.arcTo(f, l, f + s, l, b);
    i.closePath();
  }
  const amplitudeDb = (i) => (i > 0 ? Math.log10(i) * 20 : -90);
  const niveauDbNormalise = (i) => borner((i + 48) / 51);
  function grilleTraits(i, f, l, s, m, r, b, h = 0.14) {
    i.strokeStyle = `rgba(188, 205, 188, ${h})`;
    i.lineWidth = 1;
    i.beginPath();
    for (let v = 0; v <= r; v++) {
      const p = f + (v / r) * s;
      i.moveTo(p, l);
      i.lineTo(p, l + m);
    }
    for (let v = 0; v <= b; v++) {
      const p = l + (v / b) * m;
      i.moveTo(f, p);
      i.lineTo(f + s, p);
    }
    i.stroke();
  }
  function creerVuMetres() {
    let i = 0;
    let f = 0;
    let l = 0;
    let s = 0;
    let m = -48;
    let r = -48;
    let b = 0;
    let h = 0;
    let v = 0;
    let p = 0;
    const A = (c, o, g, y) => {
      const E = Math.PI * 0.78 + y * Math.PI * 1.44;
      return {
        x: c + Math.cos(E) * g,
        y: o + Math.sin(E) * g,
        angle: E,
      };
    };
    const u = (c, o, g, y, E, N, L, M, D) => {
      const { ctx: O, intensity: R } = c;
      O.save();
      O.lineCap = "round";
      const _ = O.createRadialGradient(o, g, y * 0.2, o, g, y * 1.22);
      _.addColorStop(0, "rgba(255,255,255,0.002)");
      _.addColorStop(0.75, "rgba(120,155,135,0.03)");
      _.addColorStop(1, "rgba(0,0,0,0)");
      O.fillStyle = _;
      O.beginPath();
      O.arc(o, g, y * 1.25, 0, Math.PI * 2);
      O.fill();
      for (let q = 0; q <= 48; q++) {
        const w = q / 48;
        const C = A(o, g, y * 1.015, w);
        const S = q % 4 === 0;
        O.beginPath();
        O.strokeStyle = `rgba(226, 231, 216, ${S ? 0.33 : 0.12})`;
        O.lineWidth = S ? 1.1 : 0.6;
        O.moveTo(C.x, C.y);
        const U = A(o, g, y * (S ? 0.93 : 0.965), w);
        O.lineTo(U.x, U.y);
        O.stroke();
      }
      const P = 46;
      for (let q = 0; q < P; q++) {
        const w = q / P;
        if (w > N + 0.005) {
          break;
        }
        const C = Math.min(N, (q + 0.78) / P);
        const S = A(o, g, y * 0.885, w);
        const U = A(o, g, y * 0.885, C);
        O.beginPath();
        O.strokeStyle =
          w < 0.68
            ? hexVersRgba(presetCourant.colors[0], 0.28 + R * 0.58)
            : w < 0.88
              ? hexVersRgba(presetCourant.colors[1], 0.4 + R * 0.5)
              : hexVersRgba(COULEURS.red, 0.55 + R * 0.42);
        O.lineWidth = Math.max(2, y * 0.018);
        O.shadowColor = w > 0.86 ? COULEURS.red : w > 0.68 ? presetCourant.colors[1] : presetCourant.colors[0];
        O.shadowBlur = R * 10;
        O.arc(o, g, y * (0.8 + presetCourant.gain * 0.12), S.angle, U.angle);
        O.stroke();
      }
      O.shadowBlur = 0;
      const B = [
        {
          db: -48,
          text: "−48",
        },
        {
          db: -36,
          text: "−36",
        },
        {
          db: -24,
          text: "−24",
        },
        {
          db: -12,
          text: "−12",
        },
        {
          db: -6,
          text: "−6",
        },
        {
          db: 0,
          text: "0",
        },
      ];
      O.font = '9px "Helvetica Neue", Avenir, sans-serif';
      O.textAlign = "center";
      O.fillStyle = "rgba(218, 225, 210, 0.34)";
      B.forEach((q) => {
        const w = A(o, g, y * 1.12, niveauDbNormalise(q.db));
        O.fillText(q.text, w.x, w.y + 3);
      });
      const W = A(o, g, y * 0.78, N);
      O.beginPath();
      O.strokeStyle = hexVersRgba(presetCourant.colors[0], 0.72);
      O.lineWidth = 1.1;
      O.moveTo(o, g);
      O.lineTo(W.x, W.y);
      O.stroke();
      O.beginPath();
      O.fillStyle = presetCourant.colors[0];
      O.arc(W.x, W.y, 2.3, 0, Math.PI * 2);
      O.fill();
      const j = A(o, g, y * 0.84, niveauDbNormalise(M));
      O.beginPath();
      O.fillStyle = M > -3 ? COULEURS.red : hexVersRgba(presetCourant.colors[1], 0.85);
      O.arc(j.x, j.y, 2.2, 0, Math.PI * 2);
      O.fill();
      if (D > R * 0.2) {
        O.beginPath();
        O.strokeStyle = hexVersRgba(presetCourant.colors[1], D * 0.45);
        O.lineWidth = 1;
        O.arc(j.x, j.y, 5 + D * 4, 0, Math.PI * 2);
        O.stroke();
      }
      O.beginPath();
      O.fillStyle = "rgba(229, 232, 218, 0.12)";
      O.arc(o, g, y * 0.16, 0, Math.PI * 2);
      O.fill();
      O.strokeStyle = "rgba(229, 232, 218, 0.2)";
      O.arc(o, g, y * 0.16, 0, Math.PI * 2);
      O.stroke();
      etiquette(O, E, o, g + y * 0.42, 10, "rgba(230,232,219,0.6)", "center", 2.4);
      O.textAlign = "center";
      O.fillStyle = presetCourant.colors[0];
      O.font = '300 27px "Helvetica Neue", Avenir, sans-serif';
      const F = L <= -47 ? "−∞" : L.toFixed(1);
      O.fillText(F, o, g + y * 0.59);
      etiquette(O, "dBFS", o, g + y * 0.68, 7, "rgba(225,230,216,0.3)", "center", 1.6);
      O.restore();
    };
    return {
      draw(c) {
        const { ctx: o, w: g, h: y, frame: E, time: N } = c;
        fondSombre(o, g, y, {
          warm: 0.055,
          cool: 0.025,
        });
        const L = Math.min(0.05, v ? Math.max(0.001, N - v) : 0.016);
        v = N;
        l = amplitudeDb(E.rmsL * 1.9);
        s = amplitudeDb(E.rmsR * 1.9);
        const M = 1 - Math.exp(-L * (l > i ? 16 : 5.2));
        i = melanger(i, borner(niveauDbNormalise(l), 0, 0.995), M);
        const D = 1 - Math.exp(-L * (s > f ? 16 : 5.2));
        f = melanger(f, borner(niveauDbNormalise(s), 0, 0.995), D);
        const O = amplitudeDb(E.peakL);
        const R = amplitudeDb(E.peakR);
        if (O > m) {
          m = O;
          b = N;
        } else if (N - b > 2.1) {
          m = Math.max(-48, m - L * 17);
        }
        if (R > r) {
          r = R;
          h = N;
        } else if (N - h > 2.1) {
          r = Math.max(-48, r - L * 17);
        }
        if (E.peakL > 0.985 || E.peakR > 0.985) {
          p = N + 0.35;
        }
        const _ = y * 0.5;
        const P = Math.min(g * 0.18, y * 0.3);
        const B = g * (g < 620 ? 0.3 : 0.34);
        const W = g * (g < 620 ? 0.7 : 0.66);
        u(c, B, _, P, "L", i, l, m, borner(1 - (N - b) / 2.1));
        u(c, W, _, P, "R", f, s, r, borner(1 - (N - h) / 2.1));
        {
          const F = y - 54;
          const q = Math.max(30, g * 0.08);
          const w = g - q * 2;
          const C = c.history;
          o.strokeStyle = "rgba(220,228,212,0.08)";
          o.beginPath();
          o.moveTo(q, F + 22);
          o.lineTo(q + w, F + 22);
          o.stroke();
          o.beginPath();
          const S = C.count;
          for (let H = 0; H < S; H++) {
            const Y = indexHistorique(C, S - 1 - H);
            const K = borner((C.loudness[Y] + 60) / 60);
            const Z = q + w - ((S - 1 - H) / (C.max - 1)) * w;
            const J = F + 22 - K * 20;
            if (H === 0) {
              o.moveTo(Z, J);
            } else {
              o.lineTo(Z, J);
            }
          }
          o.strokeStyle = hexVersRgba(presetCourant.colors[2], 0.55);
          o.lineWidth = 1;
          o.stroke();
          const U = E.momentary;
          const k = E.shortTerm;
          const G = amplitudeDb(Math.max(E.peakL, E.peakR)) - amplitudeDb(E.rms);
          const X = (H) => (H < -69 ? "−∞" : H.toFixed(1));
          etiquette(o, `momentané ${X(U)} LUFS`, q, F - 6, 8.5, "rgba(236,234,222,0.62)");
          etiquette(o, `court terme ${X(k)}`, q + w / 2, F - 6, 8.5, "rgba(236,234,222,0.5)", "center");
          etiquette(
            o,
            `crête/RMS ${E.silence ? "—" : G.toFixed(1) + " dB"}`,
            q + w,
            F - 6,
            8.5,
            hexVersRgba(presetCourant.colors[1], 0.7),
            "right",
          );
          etiquette(o, "sonie K · 12 s", q, F + 34, 7, "rgba(220,225,211,0.28)");
          etiquette(o, "crête tenue 2 s", q + w, F + 34, 7, "rgba(220,225,211,0.28)", "right");
        }
        const j = N < p;
        o.beginPath();
        o.fillStyle = j ? COULEURS.red : "rgba(170,182,166,0.13)";
        o.arc(g / 2, 30, 3, 0, Math.PI * 2);
        o.fill();
        etiquette(o, j ? "limite" : "marge", g / 2 + 10, 30, 7, j ? COULEURS.red : "rgba(220,225,211,0.28)");
        reperesDeCoin(o, g, y, 16);
        if (E.silence && niveauHistorique(c.history) < 0.01) {
          etiquette(
            o,
            "aucun signal · les aiguilles reposent",
            g / 2,
            y * 0.9,
            8,
            "rgba(210,220,205,0.27)",
            "center",
            1.8,
          );
        }
      },
    };
  }
  function creerOscilloscope() {
    const i = [];
    let f = null;
    let l = 560;
    const s = (r, b) => {
      let v = 0;
      if (b) {
        const A = Math.max(16, r.length - l - 1);
        let u = -1;
        let c = 0;
        for (let o = 1; o < Math.min(A, Math.max(64, l * 0.5)); o++) {
          if (r[o] > u) {
            u = r[o];
            c = o;
          }
        }
        for (let o = c; o > 1; o--) {
          if (r[o - 1] <= 0 && r[o] > 0) {
            v = o;
            break;
          }
        }
      }
      const p = new Float32Array(720);
      for (let A = 0; A < 720; A++) {
        p[A] = r[Math.min(r.length - 1, v + Math.floor((A / 720) * l))] ?? 0;
      }
      return p;
    };
    const m = (r, b, h, v, p, A, u, c, o) => {
      r.beginPath();
      for (let g = 0; g < b.length; g++) {
        const y = h + (g / (b.length - 1)) * p;
        const E = v + A / 2 - b[g] * A * 0.43;
        if (g === 0) {
          r.moveTo(y, E);
        } else {
          r.lineTo(y, E);
        }
      }
      r.strokeStyle = hexVersRgba(u, c);
      r.lineWidth = 1.35;
      r.shadowColor = u;
      r.shadowBlur = o;
      r.stroke();
      r.shadowBlur = 0;
    };
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, frame: p, time: A, intensity: u } = r;
        fondSombre(b, h, v, {
          warm: 0.03,
          cool: 0.04,
        });
        const c = Math.max(28, h * 0.055);
        const o = Math.max(32, v * 0.12);
        const g = h - c * 2;
        const y = v - o * 2;
        grilleTraits(b, c, o, g, y, 12, 6, 0.09);
        b.strokeStyle = "rgba(220,230,214,0.2)";
        b.lineWidth = 0.8;
        b.beginPath();
        b.moveTo(c, o + y / 2);
        b.lineTo(c + g, o + y / 2);
        b.stroke();
        let E = p.waveL;
        let N = p.waveR;
        const L = p.sampleRate || 48000;
        l =
          p.pitch && p.pitchConfidence > 0.9 ? Math.round(borner((L * 3) / p.pitch, 240, 1500)) : Math.round(L * 0.012);
        if (p.silence) {
          const O = Math.sin(A * 1.3) * 0.0018;
          E = new Float32Array(720).fill(O);
          N = new Float32Array(720).fill(-O);
        } else if (f !== p) {
          i.push(s(p.waveL, true));
          i.push(s(p.waveR, true));
          if (i.length > 10) {
            i.splice(0, 2);
          }
          f = p;
        }
        const M = s(E, !p.silence);
        const D = s(N, !p.silence);
        for (let O = 0; O < i.length; O += 2) {
          const R = (O + 2) / i.length;
          m(b, i[O], c, o, g, y, presetCourant.colors[1], R * 0.08 * u * (0.4 + presetCourant.texture), 0);
          m(b, i[O + 1], c, o, g, y, presetCourant.colors[0], R * 0.07 * u, 0);
        }
        m(b, M, c, o, g, y, presetCourant.colors[1], p.silence ? 0.12 : 0.72, u * 7);
        m(b, D, c, o, g, y, presetCourant.colors[0], p.silence ? 0.12 : 0.62, u * 7);
        if (p.silence) {
          repereCentral(b, h, v, A, 0.7);
        }
        etiquette(b, "canal gauche", c, o - 15, 8, hexVersRgba(presetCourant.colors[1], 0.65));
        etiquette(b, "canal droit", c + 92, o - 15, 8, hexVersRgba(presetCourant.colors[0], 0.7));
        etiquette(b, "amplitude ±1", h - c, o - 15, 8, "rgba(225,230,214,0.3)", "right");
        etiquette(
          b,
          `${(((l / L) * 1000) / 12).toFixed(2)} ms / division${p.pitch && p.pitchConfidence > 0.9 ? " · 3 périodes" : ""}`,
          h - c,
          o + y + 16,
          8,
          "rgba(225,230,214,0.36)",
          "right",
        );
        etiquette(
          b,
          p.silence ? "repos" : `${p.peakL > 0.9 ? "crête proche de la limite" : "forme stable"}`,
          c,
          o + y + 16,
          8,
          "rgba(225,230,214,0.32)",
        );
        reperesDeCoin(b, h, v, 16);
      },
    };
  }
  function creerSpectre() {
    const f = new Float32Array(96);
    const l = new Float32Array(96);
    let s = new Float32Array(96);
    let m = 0;
    const r = (b) => {
      const h = b / 95;
      if (h < 0.35) {
        return presetCourant.colors[1];
      } else if (h < 0.7) {
        return presetCourant.colors[2];
      } else {
        return presetCourant.colors[0];
      }
    };
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, intensity: c } = b;
        fondSombre(h, v, p, {
          warm: 0.04,
          cool: 0.035,
        });
        const o = Math.max(26, v * 0.06);
        const g = p * 0.78;
        const y = p * 0.19;
        const E = v - o * 2;
        const N = g - y;
        const L = Math.min(0.05, m ? u - m : 0.016);
        m = u;
        const M = A.freq.length;
        const D = A.nyquist || 24000;
        for (let j = 0; j < 96; j++) {
          const F = FREQ_MIN * (FREQ_MAX / FREQ_MIN) ** (j / 96);
          const q = FREQ_MIN * (FREQ_MAX / FREQ_MIN) ** ((j + 1) / 96);
          const w = Math.floor((F / D) * M);
          const C = Math.max(w + 1, Math.ceil((q / D) * M));
          let S = 0;
          for (let G = w; G < Math.min(M, C); G++) {
            S = Math.max(S, A.freq[G]);
          }
          const U = S;
          const k = U > f[j] ? 0.46 : 1 - Math.exp(-L * 3.4);
          f[j] = melanger(f[j], U, k);
          if (f[j] >= l[j]) {
            l[j] = f[j];
            s[j] = u;
          } else if (u - s[j] > 0.8) {
            l[j] = Math.max(f[j], l[j] - L * 0.28);
          }
        }
        const O = Math.max(1, E * 0.0024);
        const R = E / 96 - O;
        const _ = h.createLinearGradient(0, g, 0, p);
        _.addColorStop(0, "rgba(98, 153, 132, 0.12)");
        _.addColorStop(1, "rgba(0,0,0,0)");
        h.fillStyle = _;
        h.fillRect(o, g, E, p - g);
        grilleTraits(h, o, y, E, N, 8, 4, 0.07);
        for (let j = 0; j < 96; j++) {
          const F = o + (j / 96) * E + O / 2;
          const q = f[j] ** (0.75 + presetCourant.gain * 0.5);
          const w = Math.max(1.2, q * N);
          const C = r(j);
          const S = h.createLinearGradient(0, g, 0, g - w);
          S.addColorStop(0, hexVersRgba(C, 0.16));
          S.addColorStop(0.45, hexVersRgba(C, 0.74));
          S.addColorStop(1, hexVersRgba(C, 0.98));
          h.fillStyle = S;
          h.shadowColor = C;
          h.shadowBlur = c * 5;
          rectangleArrondi(h, F, g - w, Math.max(1.5, R), w, R * 0.3);
          h.fill();
          h.shadowBlur = 0;
          const U = Math.min(p - g - 8, w * 0.32);
          if (U > 1) {
            const G = h.createLinearGradient(0, g, 0, g + U);
            G.addColorStop(0, hexVersRgba(C, 0.13));
            G.addColorStop(1, hexVersRgba(C, 0));
            h.fillStyle = G;
            h.fillRect(F, g + 1, Math.max(1.5, R), U);
          }
          const k = g - l[j] * N;
          if (l[j] > 0.025) {
            h.fillStyle = hexVersRgba(C, 0.38);
            h.fillRect(F + R * 0.16, k, Math.max(1, R * 0.68), 1.4);
          }
        }
        h.beginPath();
        const P = A.silence ? 0.16 : 0.25;
        h.strokeStyle = `rgba(211, 221, 201, ${P})`;
        h.lineWidth = 0.8;
        h.moveTo(o, g + 0.5);
        h.lineTo(v - o, g + 0.5);
        h.stroke();
        [
          {
            f: 60,
            text: "60",
          },
          {
            f: 250,
            text: "250",
          },
          {
            f: 1000,
            text: "1 k",
          },
          {
            f: 4000,
            text: "4 k",
          },
          {
            f: 12000,
            text: "12 k",
          },
        ].forEach((j) => {
          const F = o + (Math.log(j.f / FREQ_MIN) / Math.log(FREQ_MAX / FREQ_MIN)) * E;
          h.strokeStyle = "rgba(220,228,213,0.12)";
          h.beginPath();
          h.moveTo(F, g);
          h.lineTo(F, g + 5);
          h.stroke();
          etiquette(h, j.text, F, g + 16, 7.5, "rgba(220,225,211,0.36)", "center", 0.8);
        });
        etiquette(h, "fréquence", v - o, g + 16, 7, "rgba(220,225,211,0.22)", "right");
        etiquette(h, "graves", o, y - 14, 8, hexVersRgba(presetCourant.colors[1], 0.6));
        etiquette(h, "médiums", o + E * 0.42, y - 14, 8, hexVersRgba(presetCourant.colors[2], 0.6));
        etiquette(h, "aigus", v - o, y - 14, 8, hexVersRgba(presetCourant.colors[0], 0.65), "right");
        etiquette(h, "matière instantanée", o, p - 18, 8, "rgba(225,230,214,0.31)");
        const W = o + borner(Math.log((A.centroid || 40) / FREQ_MIN) / Math.log(FREQ_MAX / FREQ_MIN)) * E;
        h.setLineDash([2, 5]);
        h.strokeStyle = "rgba(240,238,225,0.28)";
        h.beginPath();
        h.moveTo(W, y);
        h.lineTo(W, g);
        h.stroke();
        h.setLineDash([]);
        etiquette(h, "centre spectral", W - 6, y + 10, 7, "rgba(240,238,225,0.34)", "right");
        {
          let j = 2;
          for (let U = 3; U < M - 2; U++) {
            if (A.freq[U] > A.freq[j]) {
              j = U;
            }
          }
          const F = A.freq[j - 1];
          const q = A.freq[j];
          const w = A.freq[j + 1];
          const C = (F - w) / ((F - q * 2 + w) * 2 || 1);
          const S = ((j + borner(C, -0.5, 0.5)) / M) * D;
          if (q > 0.18 && !A.silence && S > FREQ_MIN) {
            const U = o + borner(Math.log(S / FREQ_MIN) / Math.log(FREQ_MAX / FREQ_MIN)) * E;
            const k = g - q * N;
            h.beginPath();
            h.fillStyle = presetCourant.colors[0];
            h.arc(U, k - 6, 2, 0, Math.PI * 2);
            h.fill();
            const G = noteDepuisFrequence(S);
            const X = A.flatness < 0.2;
            etiquette(
              h,
              `${S >= 1000 ? (S / 1000).toFixed(2) + " kHz" : Math.round(S) + " Hz"}${X && G ? " · " + G.note + (G.cents >= 0 ? " +" : " ") + G.cents + "¢" : ""}`,
              Math.min(v - o, Math.max(o, U)),
              k - 18,
              8.5,
              "rgba(244,240,226,0.78)",
              "center",
              0.6,
            );
          }
        }
        if (A.silence) {
          repereCentral(h, v, p, u, 0.35);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }
  function creerSpectrogramme() {
    let i = null;
    let f = null;
    let l = null;
    let s = null;
    const m = 360;
    const r = BANDES_SPECTRE;
    const b = [];
    const h = [
      {
        at: 0,
        c: [7, 10, 9],
      },
      {
        at: 0.16,
        c: [11, 25, 25],
      },
      {
        at: 0.36,
        c: [30, 68, 63],
      },
      {
        at: 0.56,
        c: [93, 143, 107],
      },
      {
        at: 0.72,
        c: [195, 183, 124],
      },
      {
        at: 0.86,
        c: [249, 160, 106],
      },
      {
        at: 1,
        c: [255, 246, 218],
      },
    ];
    for (let v = 0; v < 256; v++) {
      const p = v / 255;
      let A = h[0];
      let u = h[h.length - 1];
      for (let o = 0; o < h.length - 1; o++) {
        if (p >= h[o].at && p <= h[o + 1].at) {
          A = h[o];
          u = h[o + 1];
          break;
        }
      }
      const c = (p - A.at) / (u.at - A.at || 1);
      b.push({
        r: melanger(A.c[0], u.c[0], c),
        g: melanger(A.c[1], u.c[1], c),
        b: melanger(A.c[2], u.c[2], c),
      });
    }
    return {
      draw(v) {
        const { ctx: p, w: A, h: u, frame: c, time: o, history: g, intensity: y } = v;
        fondSombre(p, A, u, {
          warm: 0.035,
          cool: 0.055,
        });
        if (!i) {
          i = document.createElement("canvas");
          i.width = m;
          i.height = r;
          f = i.getContext("2d")?.createImageData(m, r) ?? null;
          l = document.createElement("canvas");
          l.width = m;
          l.height = r;
          s = l.getContext("2d");
        }
        const E = Math.max(24, A * 0.055);
        const N = u * 0.19;
        const L = A - E * 2;
        const M = u * 0.54;
        etiquette(p, "temps", E + L, N - 17, 8, "rgba(222,229,214,0.35)", "right");
        etiquette(p, "passé", E, N - 17, 8, "rgba(222,229,214,0.26)");
        etiquette(p, "maintenant", E + L, N - 17, 8, hexVersRgba(presetCourant.colors[1], 0.7), "right");
        if (f && l && s) {
          const D = Math.min(g.count, m);
          for (let O = 0; O < m; O++) {
            const R = O >= m - D && D > 0;
            const _ = D - 1 - (O - (m - D));
            for (let P = 0; P < r; P++) {
              const B = R
                ? Math.pow(spectreHistorique(g, Math.max(0, _), r - 1 - P), 0.5 + presetCourant.gain * 0.55)
                : 0;
              const W = b[Math.min(255, Math.max(0, Math.round(B * 255)))];
              const j = (P * m + O) * 4;
              f.data[j] = W.r;
              f.data[j + 1] = W.g;
              f.data[j + 2] = W.b;
              f.data[j + 3] = 255;
            }
          }
          s.putImageData(f, 0, 0);
          p.imageSmoothingEnabled = false;
          p.globalAlpha = 0.72 + y * 0.28;
          p.drawImage(l, E, N, L, M);
          p.globalAlpha = 1;
        }
        p.strokeStyle = "rgba(222,230,214,0.1)";
        p.lineWidth = 1;
        for (let D = 1; D < 8; D++) {
          const O = N + (D / 8) * M;
          p.beginPath();
          p.moveTo(E, O);
          p.lineTo(E + L, O);
          p.stroke();
        }
        c.nyquist;
        [
          {
            f: 80,
            text: "80",
          },
          {
            f: 400,
            text: "400",
          },
          {
            f: 1600,
            text: "1,6 k",
          },
          {
            f: 5000,
            text: "5 k",
          },
          {
            f: 11000,
            text: "11 k",
          },
        ].forEach(({ f: D, text: O }) => {
          const R = Math.log(D / FREQ_MIN) / Math.log(FREQ_MAX / FREQ_MIN);
          const _ = N + M - R * M;
          p.strokeStyle = "rgba(215,225,210,0.12)";
          p.beginPath();
          p.moveTo(E - 5, _);
          p.lineTo(E, _);
          p.stroke();
          etiquette(p, O, E - 10, _, 7, "rgba(219,226,210,0.31)", "right", 0.7);
        });
        for (let D = 0; D <= 4; D++) {
          const O = E + L - (D / 4) * L;
          const R = (D / 4) * Math.min(12, g.count / HISTORIQUE_PAR_SECONDE);
          p.strokeStyle = "rgba(222,230,214,0.16)";
          p.beginPath();
          p.moveTo(O, N + M);
          p.lineTo(O, N + M + 5);
          p.stroke();
          etiquette(
            p,
            R === 0 ? "0 s" : `−${R.toFixed(0)} s`,
            O,
            N + M + 16,
            7,
            "rgba(220,227,212,0.32)",
            "center",
            0.7,
          );
        }
        p.strokeStyle = hexVersRgba(presetCourant.colors[0], 0.36);
        p.beginPath();
        p.moveTo(E + L, N);
        p.lineTo(E + L, N + M);
        p.stroke();
        for (let D = 0; D < 10; D++) {
          const O = g.flux[indexHistorique(g, D)] ?? 0;
          if (O > 0.11) {
            const R =
              E + L - (D / HISTORIQUE_PAR_SECONDE) * (L / Math.max(1, Math.min(12, g.count / HISTORIQUE_PAR_SECONDE)));
            p.fillStyle = `rgba(255, 238, 205, ${O * 0.6})`;
            p.fillRect(R, N, 1, M);
          }
        }
        etiquette(p, "fréquence", E - 10, N - 17, 7, "rgba(220,227,212,0.25)", "right");
        etiquette(p, "le temps glisse vers la gauche", E, u - 19, 8, "rgba(220,227,210,0.31)");
        etiquette(
          p,
          `mémoire ${(g.count / HISTORIQUE_PAR_SECONDE).toFixed(1)} s`,
          E + L,
          u - 19,
          8,
          "rgba(220,227,210,0.31)",
          "right",
        );
        if (!g.count || c.silence) {
          repereCentral(p, A, u, o, 0.22);
        }
        reperesDeCoin(p, A, u, 16);
      },
    };
  }
  function creerStereo() {
    const i = [];
    let f = 0;
    let l = 1;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, intensity: A } = m;
        fondSombre(r, b, h, {
          warm: 0.025,
          cool: 0.05,
        });
        const u = b / 2;
        const c = h * 0.47;
        const o = Math.min(b * 0.26, h * 0.34);
        const g = Math.min(0.05, s ? p - s : 0.016);
        s = p;
        f = melanger(f, v.width, 1 - Math.exp(-g * 5));
        l = melanger(l, borner(v.correlation, -1, 1), 1 - Math.exp(-g * 5));
        r.strokeStyle = "rgba(205,220,206,0.11)";
        r.lineWidth = 0.8;
        r.beginPath();
        r.arc(u, c, o, 0, Math.PI * 2);
        r.arc(u, c, o * 0.56, 0, Math.PI * 2);
        r.moveTo(u - o * 1.08, c);
        r.lineTo(u + o * 1.08, c);
        r.moveTo(u, c - o * 1.08);
        r.lineTo(u, c + o * 1.08);
        r.moveTo(u - o * 0.77, c - o * 0.77);
        r.lineTo(u + o * 0.77, c + o * 0.77);
        r.moveTo(u + o * 0.77, c - o * 0.77);
        r.lineTo(u - o * 0.77, c + o * 0.77);
        r.stroke();
        const y = 0.76;
        const E = 5;
        const N = new Float32Array(Math.floor(v.waveL.length / E) * 2);
        for (let B = 0, W = 0; B < v.waveL.length; B += E, W += 2) {
          N[W] = (v.waveL[B] - v.waveR[B]) * 0.707;
          N[W + 1] = -(v.waveL[B] + v.waveR[B]) * 0.707;
        }
        i.push(N);
        if (i.length > Math.round(2 + presetCourant.texture * 8)) {
          i.shift();
        }
        for (let B = 0; B < i.length; B++) {
          const W = (B + 1) / i.length;
          const j = i[B];
          r.beginPath();
          for (let F = 0; F < j.length; F += 2) {
            const q = u + borner(j[F] / y, -1.3, 1.3) * o;
            const w = c + borner(j[F + 1] / y, -1.3, 1.3) * o;
            if (F === 0) {
              r.moveTo(q, w);
            } else {
              r.lineTo(q, w);
            }
          }
          r.strokeStyle = `rgba(164, 230, 203, ${v.silence ? 0.055 : W * 0.035})`;
          r.lineWidth = 0.7;
          r.stroke();
          if (B === i.length - 1) {
            r.strokeStyle = `rgba(196, 239, 215, ${v.silence ? 0.13 : 0.34})`;
            r.shadowColor = presetCourant.colors[0];
            r.shadowBlur = A * 7;
            r.stroke();
            r.shadowBlur = 0;
          }
        }
        for (let B = 0; B < N.length; B += 2) {
          const W = u + borner(N[B] / y, -1.25, 1.25) * o;
          const j = c + borner(N[B + 1] / y, -1.25, 1.25) * o;
          const F = N[B] > 0;
          r.fillStyle = hexVersRgba(F ? presetCourant.colors[1] : presetCourant.colors[0], v.silence ? 0.12 : 0.22);
          r.fillRect(W, j, 1.2, 1.2);
        }
        const L = o * (0.1 + f * 0.85);
        const M = o * Math.max(0.04, 1 - f * 0.72);
        r.strokeStyle = hexVersRgba(presetCourant.colors[2], 0.34);
        r.lineWidth = 0.8;
        r.setLineDash([3, 5]);
        r.beginPath();
        r.ellipse(u, c, Math.max(2, L), Math.max(2, M), (1 - l) * 0.32, 0, Math.PI * 2);
        r.stroke();
        r.setLineDash([]);
        etiquette(r, "L", u - o * 0.82, c - o * 0.82, 10, hexVersRgba(presetCourant.colors[0], 0.65), "center", 1.4);
        etiquette(r, "R", u + o * 0.82, c - o * 0.82, 10, hexVersRgba(presetCourant.colors[1], 0.65), "center", 1.4);
        etiquette(r, "M", u, c - o * 1.13, 7, "rgba(220,227,212,0.3)", "center", 1.4);
        etiquette(r, "ouverture stéréo", u, c + o * 1.18, 8, "rgba(210,223,207,0.3)", "center", 1.6);
        const D = h * 0.89;
        const O = Math.min(b * 0.7, 640);
        const R = (b - O) / 2;
        r.fillStyle = "rgba(216,227,210,0.1)";
        rectangleArrondi(r, R, D, O, 2, 1);
        r.fill();
        const _ = R + O / 2;
        r.fillStyle = "rgba(216,227,210,0.35)";
        r.fillRect(_, D - 4, 1, 10);
        const P = R + ((l + 1) / 2) * O;
        r.strokeStyle = presetCourant.colors[1];
        r.lineWidth = 1.5;
        r.beginPath();
        r.moveTo(_, D - 6);
        r.lineTo(P, D - 6);
        r.stroke();
        etiquette(r, "L − R", R, D + 15, 7, "rgba(214,225,208,0.3)");
        etiquette(r, "M + S", R + O, D + 15, 7, "rgba(214,225,208,0.3)", "right");
        etiquette(
          r,
          `corrélation ${l >= 0 ? "+" : ""}${l.toFixed(2)}`,
          _,
          D - 17,
          7.5,
          "rgba(230,234,219,0.45)",
          "center",
          0.8,
        );
        etiquette(
          r,
          `largeur ${Math.round(f * 100)} %`,
          b - R,
          D + 15,
          7.5,
          hexVersRgba(presetCourant.colors[2], 0.65),
          "right",
        );
        if (!v.silence && l > 0.985 && f < 0.03) {
          etiquette(
            r,
            "mono · les deux canaux sont identiques",
            u,
            c - o * 1.3,
            8.5,
            "rgba(244,240,226,0.7)",
            "center",
          );
        } else if (!v.silence && l < -0.2) {
          etiquette(
            r,
            "attention · opposition de phase",
            u,
            c - o * 1.3,
            8.5,
            hexVersRgba(COULEURS.red, 0.85),
            "center",
          );
        }
        if (v.silence) {
          repereCentral(r, b, h, p, 0.45);
        }
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  const Y_LEGENDE = 76;
  function legendeBasse(i, f, l, s, m) {
    etiquette(i, s, f * 0.05, l - 20, 8, "rgba(226,230,214,0.4)");
    etiquette(i, m, f * 0.95, l - 20, 8, "rgba(226,230,214,0.32)", "right");
  }
  function creerAttente() {
    let i = -1;
    let f = 0;
    let l = 0;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, engine: p, intensity: A, time: u } = m;
        const c = b / 2;
        const o = h * 0.47;
        const g = Math.min(b * 0.36, h * 0.38);
        fondDegrade(r, b, h, "#0a0907", "#050505", {
          x: c,
          y: o,
          r: g * 1.6,
          color: "rgba(217,199,163,0.055)",
        });
        if (m.revision !== i) {
          i = m.revision;
          l = p.onsets.length;
        }
        const y = v.time;
        const E = p.getBeat();
        const N = p.onsets;
        if (N.length !== l) {
          const D = N[N.length - 1];
          if (D && D.dev !== null && Math.abs(D.dev) < 0.08) {
            f = 1;
          }
          l = N.length;
        }
        f *= 0.9;
        const L = Math.round(6 + presetCourant.density * 6);
        const M = (D) => g * (1 - D * 0.085);
        for (let D = 0; D < L; D++) {
          r.strokeStyle = `rgba(217,199,163,${0.13 - D * 0.012})`;
          r.lineWidth = D === 0 ? 1.2 : 0.6;
          r.beginPath();
          r.arc(c, o, M(D), 0, DEUX_PI);
          r.stroke();
        }
        for (let D = 0; D < 16; D++) {
          const O = -Math.PI / 2 + (D / 16) * DEUX_PI;
          const R = D % 4 === 0;
          r.strokeStyle = `rgba(217,199,163,${R ? 0.35 : 0.12})`;
          r.lineWidth = R ? 1 : 0.6;
          r.beginPath();
          r.moveTo(c + Math.cos(O) * g * 1.02, o + Math.sin(O) * g * 1.02);
          r.lineTo(c + Math.cos(O) * g * (R ? 1.09 : 1.05), o + Math.sin(O) * g * (R ? 1.09 : 1.05));
          r.stroke();
        }
        r.fillStyle = hexVersRgba(presetCourant.colors[0], 0.8);
        r.beginPath();
        r.moveTo(c, o - g * 1.13);
        r.lineTo(c - 5, o - g * 1.21);
        r.lineTo(c + 5, o - g * 1.21);
        r.fill();
        etiquette(r, "en avance", c - g * 0.42, o - g * 1.14, 7.5, hexVersRgba(presetCourant.colors[0], 0.6), "center");
        etiquette(
          r,
          "en retard",
          c + g * 0.42,
          o - g * 1.14,
          7.5,
          hexVersRgba(presetCourant.colors[1], 0.65),
          "center",
        );
        if (E.bpm) {
          const D = E.period;
          const O = (y - E.ref) / D;
          const R = O - Math.floor(O);
          const _ = Math.floor(O + 0.5);
          const P = R > 0.5 ? ((R - 0.5) / 0.5) ** 3 : 0;
          const B = c;
          const W = o - g;
          const j = r.createRadialGradient(B, W, 0, B, W, 40 + P * 30);
          j.addColorStop(0, `rgba(255,236,200,${(0.08 + P * 0.35 + f * 0.5) * A})`);
          j.addColorStop(1, "rgba(0,0,0,0)");
          r.fillStyle = j;
          r.fillRect(B - 80, W - 80, 160, 160);
          const F = [];
          const q = new Set();
          N.forEach((H) => {
            const Y = (H.t - E.ref) / D;
            const K = Math.round(Y);
            const Z = Y - K;
            const J = _ - K;
            if (J < 0 || J >= L) {
              return;
            }
            if (Math.abs(Z) < 0.18) {
              q.add(K);
            }
            F.push(Z);
            const oe = -Math.PI / 2 + Z * DEUX_PI;
            const te = M(J);
            const de = 6 + H.strength * 16;
            const Ae = Math.abs(Z) < 0.05 || Z < 0 ? presetCourant.colors[0] : presetCourant.colors[1];
            const Te = (1 - J / L) * (0.45 + H.strength * 0.5);
            r.strokeStyle = hexVersRgba(Ae, Te);
            r.lineWidth = 1.6;
            r.shadowColor = Ae;
            r.shadowBlur = J === 0 ? A * 10 : 0;
            r.beginPath();
            r.moveTo(c + Math.cos(oe) * (te - de / 2), o + Math.sin(oe) * (te - de / 2));
            r.lineTo(c + Math.cos(oe) * (te + de / 2), o + Math.sin(oe) * (te + de / 2));
            r.stroke();
            r.shadowBlur = 0;
          });
          for (let H = 1; H < L; H++) {
            const Y = _ - H;
            if (q.has(Y)) {
              continue;
            }
            const K = M(H);
            r.strokeStyle = `rgba(217,199,163,${(1 - H / L) * 0.45})`;
            r.lineWidth = 0.9;
            r.beginPath();
            r.arc(c, o - K, 3.5, 0, DEUX_PI);
            r.stroke();
          }
          const w = -Math.PI / 2 + R * DEUX_PI;
          const C = r.createLinearGradient(c, o, c + Math.cos(w) * g, o + Math.sin(w) * g);
          C.addColorStop(0, "rgba(217,199,163,0)");
          C.addColorStop(1, `rgba(244,236,214,${borner(E.confidence * 1.4) * 0.75})`);
          r.strokeStyle = C;
          r.lineWidth = 1.4;
          r.beginPath();
          r.moveTo(c, o);
          r.lineTo(c + Math.cos(w) * g * 1.04, o + Math.sin(w) * g * 1.04);
          r.stroke();
          r.fillStyle = `rgba(217,199,163,${A * 0.035})`;
          r.beginPath();
          r.moveTo(c, o);
          r.arc(c, o, g, -Math.PI / 2, w);
          r.fill();
          const S = new Array(24).fill(0);
          F.forEach((H) => S[Math.min(23, Math.max(0, Math.floor((H + 0.5) * 24)))]++);
          const U = Math.max(1, ...S);
          S.forEach((H, Y) => {
            if (!H) {
              return;
            }
            const K = -Math.PI / 2 + ((Y + 0.5) / 24 - 0.5) * DEUX_PI;
            const Z = (H / U) * g * 0.12;
            r.strokeStyle = hexVersRgba(presetCourant.colors[2], 0.5);
            r.lineWidth = 3;
            r.beginPath();
            r.moveTo(c + Math.cos(K) * g * 1.12, o + Math.sin(K) * g * 1.12);
            r.lineTo(c + Math.cos(K) * (g * 1.12 + Z), o + Math.sin(K) * (g * 1.12 + Z));
            r.stroke();
          });
          const k = F.filter((H) => Math.abs(H) < 0.25);
          const X = (k.length ? k.reduce((H, Y) => H + Y, 0) / k.length : 0) * D * 1000;
          r.fillStyle = presetCourant.colors[0];
          r.textAlign = "center";
          r.font = '300 34px "Iowan Old Style", Palatino, Georgia, serif';
          r.fillText(`${Math.round(E.bpm)}`, c, o + 6);
          etiquette(r, "BPM attendus", c, o + 22, 7.5, "rgba(230,222,200,0.5)", "center");
          etiquette(
            r,
            `confiance ${Math.round(E.confidence * 100)} % · ${E.source === "analyse" ? "grille du fichier" : "suivi en direct"}`,
            c,
            o + 36,
            7,
            "rgba(230,222,200,0.32)",
            "center",
          );
          legendeBasse(
            r,
            b,
            h,
            k.length >= 3
              ? `écart moyen ${X >= 0 ? "+" : ""}${X.toFixed(0)} ms · ${Math.abs(X) < 12 ? "pile à l’heure" : X > 0 ? "posé derrière le temps" : "pressé devant le temps"}`
              : "l’oreille attend les prochaines attaques",
            `${
              L -
              1 -
              Array.from(
                {
                  length: L - 1,
                },
                (H, Y) => Y + 1,
              ).filter((H) => !q.has(_ - H)).length
            }/${L - 1} rendez-vous tenus`,
          );
        } else {
          s += 0.002;
          const D = 0.5 + Math.sin(u * 0.6) * 0.5;
          r.strokeStyle = `rgba(217,199,163,${0.06 + D * 0.05})`;
          r.setLineDash([2, 6]);
          r.beginPath();
          r.arc(c, o, g * (0.55 + D * 0.02), 0, DEUX_PI);
          r.stroke();
          r.setLineDash([]);
          N.forEach((O) => {
            const R = y - O.t;
            if (R < 0 || R > 8) {
              return;
            }
            const _ = ((O.t * 2.399) % 1) * DEUX_PI + s;
            const P = g * (0.25 + (R / 8) * 0.7);
            r.fillStyle = `rgba(200,200,190,${(1 - R / 8) * 0.5})`;
            r.beginPath();
            r.arc(c + Math.cos(_) * P, o + Math.sin(_) * P, 1 + O.strength * 2.5, 0, DEUX_PI);
            r.fill();
          });
          r.fillStyle = "rgba(240,234,214,0.8)";
          r.textAlign = "center";
          r.font = '300 24px "Iowan Old Style", Palatino, Georgia, serif';
          r.fillText("rien à attendre", c, o + 4);
          etiquette(
            r,
            E.confidence > 0.05
              ? `indice de pouls ${Math.round(E.confidence * 100)} % · insuffisant`
              : "aucun pouls régulier",
            c,
            o + 22,
            7.5,
            "rgba(230,222,200,0.4)",
            "center",
          );
          legendeBasse(r, b, h, `${N.filter((O) => y - O.t < 8).length} attaques libres sur 8 s`, "tempo indéterminé");
        }
      },
    };
  }
  function creerLeVide() {
    const i = 24 + presetCourant.density * 26;
    const f = 15;
    const l = [];
    let s = -1;
    let m = -1;
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, frame: p, engine: A, time: u, intensity: c } = r;
        fondDegrade(b, h, v, "#070a12", "#04050a");
        const o = p.time;
        if (r.revision !== s) {
          s = r.revision;
          l.length = 0;
          const w = A.getAnalysis();
          if (w && !A.isMic()) {
            for (let C = Math.max(0, o - i); C <= o; C += 1 / f) {
              const S = Math.max(0, Math.min(w.frameCount - 1, Math.round(C * w.fps)));
              l.push({
                t: C,
                v: w.rmsCurve[S],
              });
            }
          }
          m = o;
        }
        for (
          (o - m >= 1 / f || o < m) &&
          (l.push({
            t: o,
            v: p.rms,
          }),
          (m = o));
          l.length && l[0].t < o - i;
        ) {
          l.shift();
        }
        const g = v * 0.48;
        const y = h * 0.04;
        const E = h * 0.96;
        const N = (w) => E - ((o - w) / i) * (E - y);
        const L = A.pauses.filter((w) => w.end > o - i);
        const M = A.openPause();
        const D = M
          ? [
              ...L,
              {
                start: M.start,
                end: o,
                depth: M.depth,
                kind: M.kind,
              },
            ]
          : L;
        D.forEach((w, C) => {
          const S = N(Math.max(w.start, o - i));
          const U = N(w.end);
          const k = w.end - w.start;
          const G = Math.max(2, U - S);
          const X = M && C === D.length - 1;
          const H = (S + U) / 2;
          const Y = X ? 0.85 + Math.sin(u * 2.2) * 0.15 : 1;
          if (w.kind === "silence" && k > 0.6) {
            const K = Math.min(v * 0.38, 30 + Math.sqrt(k) * v * 0.11) * Y;
            const Z = b.createLinearGradient(0, g - K, 0, g + K * 0.25);
            Z.addColorStop(0, `rgba(236,232,214,${c * 0.05})`);
            Z.addColorStop(0.55, `rgba(214,222,236,${(0.2 + w.depth * 0.25) * c})`);
            Z.addColorStop(1, "rgba(150,170,210,0)");
            b.fillStyle = Z;
            const J = Math.min(G / 2, K);
            b.beginPath();
            b.moveTo(S, g + K * 0.25);
            b.lineTo(S, g - K + J);
            b.quadraticCurveTo(S, g - K, S + J, g - K);
            b.lineTo(U - J, g - K);
            b.quadraticCurveTo(U, g - K, U, g - K + J);
            b.lineTo(U, g + K * 0.25);
            b.closePath();
            b.fill();
            b.strokeStyle = `rgba(236,232,214,${Y * 0.35})`;
            b.lineWidth = 0.8;
            b.stroke();
            if (G > 40) {
              etiquette(b, `${k.toFixed(1)} s`, H, g - K - 10, 7.5, "rgba(236,232,214,0.55)", "center", 0.8);
            }
          } else {
            const K = (6 + Math.sqrt(k) * 26 + w.depth * 14) * Y;
            const Z = b.createRadialGradient(H, g, 0, H, g, Math.max(G / 2, K));
            const J = w.kind === "dip" ? "200,214,236" : "236,232,214";
            Z.addColorStop(0, `rgba(${J},${c * 0.55})`);
            Z.addColorStop(0.7, `rgba(${J},${c * 0.14})`);
            Z.addColorStop(1, `rgba(${J},0)`);
            b.fillStyle = Z;
            b.beginPath();
            b.ellipse(H, g, Math.max(2, G / 2) + 3, K, 0, 0, DEUX_PI);
            b.fill();
          }
        });
        b.beginPath();
        l.forEach((w, C) => {
          const S = N(w.t);
          const U = g - Math.sqrt(w.v) * 30;
          if (C === 0) {
            b.moveTo(S, U);
          } else {
            b.lineTo(S, U);
          }
        });
        for (let w = l.length - 1; w >= 0; w--) {
          b.lineTo(N(l[w].t), g + Math.sqrt(l[w].v) * 30);
        }
        b.closePath();
        b.fillStyle = "rgba(120,130,150,0.22)";
        b.fill();
        b.strokeStyle = "rgba(160,170,190,0.25)";
        b.lineWidth = 0.6;
        b.stroke();
        b.strokeStyle = "rgba(200,210,230,0.18)";
        b.beginPath();
        b.moveTo(y, g);
        b.lineTo(E, g);
        b.stroke();
        b.fillStyle = presetCourant.colors[0];
        b.beginPath();
        b.arc(E, g, 2.2, 0, DEUX_PI);
        b.fill();
        for (let w = 10; w < i; w += 10) {
          etiquette(b, `−${w} s`, N(o - w), g + 48, 7, "rgba(200,210,230,0.25)", "center", 0.6);
        }
        const O = v * 0.82;
        const R = h * 0.18;
        const _ = h * 0.82;
        const P = new Array(20).fill(0);
        const B = (w) => borner(Math.log(w / 0.1) / Math.log(100));
        D.forEach((w) => P[Math.min(19, Math.floor(B(w.end - w.start) * 20))]++);
        const W = Math.max(1, ...P);
        P.forEach((w, C) => {
          const S = R + (C / 20) * (_ - R);
          const U = (w / W) * v * 0.08;
          b.fillStyle = C < 5.6 ? "rgba(200,214,236,0.45)" : "rgba(236,232,214,0.55)";
          b.fillRect(S + 1, O - U, (_ - R) / 20 - 2, U);
        });
        b.strokeStyle = "rgba(200,210,230,0.2)";
        b.beginPath();
        b.moveTo(R, O + 0.5);
        b.lineTo(_, O + 0.5);
        b.stroke();
        ["0,1 s", "1 s", "10 s"].forEach((w, C) =>
          etiquette(b, w, R + (C / 2) * (_ - R), O + 11, 7, "rgba(200,210,230,0.3)", "center", 0.5),
        );
        etiquette(b, "hésitations", R + (_ - R) * 0.14, O - v * 0.1, 7.5, "rgba(200,214,236,0.5)", "center");
        etiquette(b, "coupures", R + (_ - R) * 0.7, O - v * 0.1, 7.5, "rgba(236,232,214,0.5)", "center");
        const j = D.reduce((w, C) => w + (Math.min(C.end, o) - Math.max(C.start, o - i)), 0) / i;
        const F = D.filter((w) => w.end - w.start < 0.6).length;
        const q = D.length - F;
        legendeBasse(
          b,
          h,
          v,
          `${F} hésitation${F > 1 ? "s" : ""} · ${q} coupure${q > 1 ? "s" : ""} · ${Math.round(borner(j) * 100)} % de vide sur 40 s`,
          M ? `pause en cours · ${(o - M.start).toFixed(1)} s` : "le son passe",
        );
      },
    };
  }
  function creerLargeur() {
    const i = new Float32Array(BANDES_STEREO);
    const f = new Float32Array(BANDES_STEREO);
    const l = [];
    let s = 0;
    let m = 0;
    let r = 0;
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, intensity: c } = b;
        const o = borner(r ? u - r : 0.016, 0, 0.1);
        r = u;
        m += o * (0.18 + A.width * 0.4);
        fondDegrade(h, v, p, "#080b0b", "#040606", {
          x: v / 2,
          y: p * 0.5,
          r: p * 0.7,
          color: "rgba(138,184,200,0.045)",
        });
        for (let P = 0; P < BANDES_STEREO; P++) {
          const B = A.silence ? 0.04 : 0.25;
          i[P] = melanger(i[P], A.midBands[P], B);
          f[P] = melanger(f[P], A.sideBands[P], B);
        }
        if (u - s > 0.35) {
          l.push({
            mid: i.slice(),
            side: f.slice(),
          });
          if (l.length > 7) {
            l.shift();
          }
          s = u;
        }
        const g = v / 2;
        const y = p * 0.13;
        const E = p * 0.82;
        const N = Math.min(v * 0.36, p * 0.42);
        const L = (P, B, W, j, F) => {
          const q = E - (W / (BANDES_STEREO - 1)) * (E - y);
          const w = P[W] ** 1.6;
          const C = B[W] ** 1.6;
          const S = borner(C / (w + C + 0.0001));
          const U = N * (0.02 + S * 1.6) * (0.25 + w * 0.75 + C * 0.6);
          const k = N * 0.55 * w;
          h.beginPath();
          for (let X = 0; X <= 48; X++) {
            const H = (X / 48) * DEUX_PI;
            const Y = U * Math.cos(H);
            const K = k * Math.sin(H);
            const Z = Y * Math.cos(m) - K * Math.sin(m);
            const J = Y * Math.sin(m) + K * Math.cos(m);
            const oe = g + Z;
            const te = q + J * 0.3;
            if (X === 0) {
              h.moveTo(oe, te);
            } else {
              h.lineTo(oe, te);
            }
          }
          const G = S > 0.62 ? "#ff866d" : S > 0.25 ? presetCourant.colors[0] : presetCourant.colors[2];
          if (F) {
            h.strokeStyle = hexVersRgba(G, j);
            h.lineWidth = 0.9;
            h.stroke();
          } else {
            h.fillStyle = hexVersRgba(G, j);
            h.fill();
          }
          return S;
        };
        l.forEach((P, B) => {
          for (let W = 0; W < BANDES_STEREO; W += 2) {
            L(P.mid, P.side, W, (B / l.length) * 0.035 * c, true);
          }
        });
        const M = h.createLinearGradient(0, y, 0, E);
        M.addColorStop(0, "rgba(217,199,163,0.05)");
        M.addColorStop(1, "rgba(217,199,163,0.3)");
        h.strokeStyle = M;
        h.lineWidth = 1;
        h.beginPath();
        h.moveTo(g, y - 10);
        h.lineTo(g, E + 10);
        h.stroke();
        let D = 0;
        let O = 0;
        for (let P = 0; P < BANDES_STEREO; P++) {
          L(i, f, P, c * 0.05, false);
          const B = L(i, f, P, (0.25 + i[P] * 0.6) * (0.6 + c * 0.4), true);
          D += B * i[P];
          O += i[P];
        }
        const R = O > 0.01 ? D / O : 0;
        const _ = !A.silence && R < 0.06;
        etiquette(h, "16 kHz", g + N * 1.05, y, 7, "rgba(220,228,214,0.3)");
        etiquette(h, "40 Hz", g + N * 1.05, E, 7, "rgba(220,228,214,0.3)");
        etiquette(h, "profondeur = commun (L+R)", v * 0.05, Y_LEGENDE, 7.5, hexVersRgba(presetCourant.colors[2], 0.6));
        etiquette(
          h,
          "envergure = différence (L−R)",
          v * 0.05,
          Y_LEGENDE + 14,
          7.5,
          hexVersRgba(presetCourant.colors[0], 0.6),
        );
        etiquette(h, "rouge = opposition de phase", v * 0.05, Y_LEGENDE + 28, 7.5, hexVersRgba("#ff866d", 0.55));
        if (_) {
          h.fillStyle = "rgba(240,236,222,0.85)";
          h.textAlign = "center";
          h.font = '300 22px "Iowan Old Style", Palatino, Georgia, serif';
          h.fillText("mono — une lame", v * 0.82, p * 0.16);
        }
        legendeBasse(
          h,
          v,
          p,
          A.silence
            ? "silence · le vaisseau se replie sur son axe"
            : `largeur ${Math.round(R * 100)} % · corrélation ${A.correlation >= 0 ? "+" : ""}${A.correlation.toFixed(2)}`,
          _ ? "rien ne distingue les deux canaux" : R > 0.4 ? "image très ouverte" : "image centrée avec ailes",
        );
      },
    };
  }
  function creerGrain() {
    const i = Math.round(900 + presetCourant.density * 1300);
    const f = new Float32Array(i);
    const l = new Float32Array(i);
    for (let u = 0; u < i; u++) {
      f[u] = Math.random();
      l[u] = Math.random();
    }
    const s = [];
    let m = 2;
    let r = 3;
    let b = 0;
    let h = 0;
    let v = 0;
    let p = 0;
    let A = 0;
    return {
      draw(u) {
        const { ctx: c, w: o, h: g, frame: y, time: E, engine: N, intensity: L } = u;
        const M = borner(A ? E - A : 0.016, 0, 0.05);
        A = E;
        fondDegrade(c, o, g, "#0b0a08", "#050504", {
          x: o / 2,
          y: g * 0.25,
          r: g,
          color: "rgba(255,240,210,0.04)",
        });
        const D = borner(y.rms * 5);
        const O = y.silence ? 0 : borner((y.pitchConfidence - 0.85) / 0.12) * borner(1 - y.flatness * 3);
        const R = y.silence ? 0 : borner((y.flatness - 0.05) / 0.35);
        b = melanger(b, O, 0.08);
        h = melanger(h, R, 0.1);
        v = melanger(v, y.silence ? 0 : y.roughness, 0.12);
        if (y.pitch && O > 0.4) {
          const K = Math.log2(y.pitch / 55) * 12;
          const Z = 1 + (Math.floor(K / 7) % 5);
          const J = Z + 1 + (Math.floor(K) % 3);
          if (Z !== m || J !== r) {
            m = Z;
            r = J;
          }
        }
        if (N.onsets.length !== p) {
          const K = N.onsets[N.onsets.length - 1];
          if (K && N.onsets.length > p) {
            s.push({
              x: borner(
                0.1 + borner(Math.log2(Math.max(100, y.centroid) / 100) / 7) * 0.8 + (Math.random() - 0.5) * 0.3,
              ),
              y: 0.1 + Math.random() * 0.8,
              t: E,
              s: K.strength,
            });
            if (s.length > 24) {
              s.shift();
            }
          }
          p = N.onsets.length;
        }
        const _ = m * Math.PI;
        const P = r * Math.PI;
        const B = b * (0.08 + D * 0.4);
        const W = h * (0.004 + D * 0.02);
        for (let K = 0; K < i; K++) {
          let Z = f[K];
          let J = l[K];
          if (B > 0.002) {
            const oe = Math.cos(_ * Z) * Math.cos(P * J) - Math.cos(P * Z) * Math.cos(_ * J);
            const te = -_ * Math.sin(_ * Z) * Math.cos(P * J) + P * Math.sin(P * Z) * Math.cos(_ * J);
            const de = -P * Math.cos(_ * Z) * Math.sin(P * J) + _ * Math.cos(P * Z) * Math.sin(_ * J);
            Z -= oe * te * B * M * 0.6;
            J -= oe * de * B * M * 0.6;
            Z += (Math.random() - 0.5) * B * 0.01 * Math.abs(oe);
            J += (Math.random() - 0.5) * B * 0.01 * Math.abs(oe);
          }
          if (W > 0.0005) {
            Z += (Math.random() - 0.5) * W;
            J += (Math.random() - 0.5) * W;
          }
          for (const oe of s) {
            const te = E - oe.t;
            if (te > 0.25) {
              continue;
            }
            const de = Z - oe.x;
            const Se = J - oe.y;
            const Ae = de * de + Se * Se;
            const Te = 0.02 + oe.s * 0.05;
            if (Ae < Te * Te * 4) {
              const re = Math.sqrt(Ae) + 0.0001;
              const ue = (1 - te / 0.25) * oe.s * 0.012 * (1 - re / (Te * 2));
              Z += (de / re) * ue;
              J += (Se / re) * ue;
            }
          }
          f[K] = Z < 0 ? -Z : Z > 1 ? 2 - Z : Z;
          l[K] = J < 0 ? -J : J > 1 ? 2 - J : J;
        }
        const j = g * 0.2;
        const F = g * 0.86;
        const q = o * 0.27;
        const w = o * 0.45;
        const C = (K, Z) => {
          const J = j + Z * (F - j);
          const oe = melanger(q, w, Z);
          return [o / 2 + (K - 0.5) * 2 * oe, J];
        };
        c.fillStyle = "rgba(255,245,225,0.022)";
        c.beginPath();
        const S = C(0, 0);
        const U = C(1, 0);
        const k = C(1, 1);
        const G = C(0, 1);
        c.moveTo(S[0], S[1]);
        c.lineTo(U[0], U[1]);
        c.lineTo(k[0], k[1]);
        c.lineTo(G[0], G[1]);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(255,245,225,0.08)";
        c.stroke();
        const X = v * (1.5 + D * 4);
        const H = E * 47;
        for (let K = 0; K < i; K++) {
          const [Z, J] = C(f[K], l[K]);
          const oe = 0.55 + l[K] * 0.45;
          const te = X ? Math.sin(H + K * 1.7) * X * oe : 0;
          const de = 0.35 + oe * 0.45 + (K % 7 === 0 ? 0.15 : 0);
          c.fillStyle = `rgba(236,226,204,${de * (0.55 + L * 0.45)})`;
          const Se = 0.8 + oe * 0.9;
          if (X > 1.2 && K % 3 === 0) {
            c.fillRect(Z - Math.abs(te), J, Math.abs(te) * 2 + Se, Se * 0.7);
          } else {
            c.fillRect(Z + te, J, Se, Se);
          }
        }
        s.forEach((K) => {
          const Z = E - K.t;
          if (Z > 1.6) {
            return;
          }
          const [J, oe] = C(K.x, K.y);
          const te = (6 + K.s * 26) * (0.4 + Z) * (0.6 + K.y * 0.6);
          c.strokeStyle = hexVersRgba(presetCourant.colors[1], (1 - Z / 1.6) * 0.5);
          c.lineWidth = 0.8;
          c.beginPath();
          c.ellipse(J, oe, te, te * 0.4, 0, 0, DEUX_PI);
          c.stroke();
        });
        const Y = y.silence
          ? "repos · la dernière figure reste imprimée"
          : b > 0.45
            ? `résonnant · figure ${m}×${r}${y.pitch ? ` (${Math.round(y.pitch)} Hz)` : ""}`
            : v > 0.35
              ? "rugueux · le plateau vibre"
              : h > 0.4
                ? s.filter((K) => E - K.t < 2).length > 3
                  ? "granuleux · criblé d’impacts"
                  : "granuleux · sable en suspension"
                : "lisse";
        etiquette(
          c,
          `résonance ${Math.round(b * 100)}`,
          o * 0.05,
          Y_LEGENDE,
          7.5,
          hexVersRgba(presetCourant.colors[0], 0.55),
        );
        etiquette(
          c,
          `bruit ${Math.round(h * 100)}`,
          o * 0.05,
          Y_LEGENDE + 13,
          7.5,
          hexVersRgba(presetCourant.colors[2], 0.55),
        );
        etiquette(
          c,
          `rugosité ${Math.round(v * 100)}`,
          o * 0.05,
          Y_LEGENDE + 26,
          7.5,
          hexVersRgba(presetCourant.colors[1], 0.55),
        );
        legendeBasse(c, o, g, Y, `${s.filter((K) => E - K.t < 2).length} impacts / 2 s`);
      },
    };
  }
  function creerEtats() {
    let i = 0.5;
    let f = 0.5;
    let l = -1;
    const s = [];
    const m = [];
    let r = -1;
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, engine: A, time: u, intensity: c, frame: o } = b;
        fondDegrade(h, v, p, "#07090a", "#040505", {
          x: v * 0.5,
          y: p * 0.45,
          r: p * 0.8,
          color: "rgba(120,170,150,0.04)",
        });
        const g = A.getStateMap();
        if (b.revision !== r) {
          r = b.revision;
          m.length = 0;
          l = -1;
        }
        const y = g.states.filter((S) => S.count > 0 || S.id === 0);
        const E = {
          x0: v * 0.1,
          x1: v * 0.9,
          y0: p * 0.12,
          y1: p * 0.72,
        };
        const N = new Map();
        const L = Math.max(1, ...y.map((S) => S.count));
        y.forEach((S) => {
          let U;
          let k;
          if (S.id === 0) {
            U = 0.5;
            k = 0.92;
          } else {
            U = borner(0.5 + S.harmonic * 0.9 - S.flatness * 1.4 + Math.sin(S.id * 2.4) * 0.12, 0.06, 0.94);
            k = borner(
              0.75 - Math.sqrt(S.onsetRate) * 0.28 - borner((S.level + 50) / 40) * 0.25 + Math.cos(S.id * 1.7) * 0.08,
              0.05,
              0.85,
            );
          }
          N.set(S.id, {
            x: U,
            y: k,
            r: 0.035 + Math.sqrt(S.count / L) * 0.07,
          });
        });
        for (let S = 0; S < 30; S++) {
          y.forEach((U) =>
            y.forEach((k) => {
              if (U.id >= k.id) {
                return;
              }
              const G = N.get(U.id);
              const X = N.get(k.id);
              const H = X.x - G.x;
              const Y = X.y - G.y;
              const K = Math.hypot(H, Y) + 0.0001;
              const Z = G.r + X.r + 0.04;
              if (K < Z) {
                const J = (Z - K) / 2;
                if (U.id) {
                  G.x = borner(G.x - (H / K) * J, 0.05, 0.95);
                  G.y = borner(G.y - (Y / K) * J, 0.05, 0.95);
                }
                if (k.id) {
                  X.x = borner(X.x + (H / K) * J, 0.05, 0.95);
                  X.y = borner(X.y + (Y / K) * J, 0.05, 0.95);
                }
              }
            }),
          );
        }
        const M = (S) => [E.x0 + S.x * (E.x1 - E.x0), E.y0 + S.y * (E.y1 - E.y0)];
        const D = Math.min(E.x1 - E.x0, (E.y1 - E.y0) * 1.6);
        g.transitions.forEach((S, U) => {
          const [k, G] = U.split(">").map(Number);
          const X = N.get(k);
          const H = N.get(G);
          if (!X || !H) {
            return;
          }
          const [Y, K] = M(X);
          const [Z, J] = M(H);
          const oe = (Y + Z) / 2 + (J - K) * 0.18;
          const te = (K + J) / 2 - (Z - Y) * 0.18;
          h.strokeStyle = `rgba(220,226,212,${Math.min(0.35, 0.06 + S * 0.04)})`;
          h.lineWidth = Math.min(4, 0.6 + S * 0.35);
          h.beginPath();
          h.moveTo(Y, K);
          h.quadraticCurveTo(oe, te, Z, J);
          h.stroke();
        });
        y.forEach((S) => {
          const U = N.get(S.id);
          const [k, G] = M(U);
          const X = U.r * D;
          const H = S.id === g.current;
          const Y = s
            .filter((K) => K.s === S.id && u - K.t < 2.5)
            .reduce((K, Z) => Math.max(K, 1 - (u - Z.t) / 2.5), 0);
          if (S.id === 0) {
            h.fillStyle = "rgba(0,0,0,0.6)";
            h.beginPath();
            h.arc(k, G, X, 0, DEUX_PI);
            h.fill();
            h.strokeStyle = `rgba(200,206,196,${H ? 0.5 : 0.18})`;
            h.setLineDash([2, 4]);
            h.stroke();
            h.setLineDash([]);
          } else {
            const K = h.createRadialGradient(k, G, 0, k, G, X * 1.6);
            K.addColorStop(0, hexVersRgba(S.color, (H ? 0.55 : 0.22) * (0.6 + c * 0.4)));
            K.addColorStop(0.6, hexVersRgba(S.color, H ? 0.18 : 0.07));
            K.addColorStop(1, hexVersRgba(S.color, 0));
            h.fillStyle = K;
            h.beginPath();
            for (let Z = 0; Z <= 40; Z++) {
              const J = (Z / 40) * DEUX_PI;
              const oe = X * (1 + Math.sin(J * 3 + S.id) * 0.12 + Math.sin(J * 5 + u * 0.3 + S.id) * 0.06);
              const te = k + Math.cos(J) * oe * 1.3;
              const de = G + Math.sin(J) * oe;
              if (Z === 0) {
                h.moveTo(te, de);
              } else {
                h.lineTo(te, de);
              }
            }
            h.fill();
            h.strokeStyle = hexVersRgba(S.color, H ? 0.75 : 0.3);
            h.lineWidth = 0.8;
            h.stroke();
          }
          if (Y > 0) {
            h.strokeStyle = hexVersRgba(presetCourant.colors[0], Y * 0.7);
            h.lineWidth = 1.2;
            h.beginPath();
            h.arc(k, G, X * (1.2 + (1 - Y) * 1.2), 0, DEUX_PI);
            h.stroke();
          }
          etiquette(
            h,
            S.label || "État",
            k,
            G - X - 10,
            7.5,
            H ? "rgba(244,240,226,0.85)" : "rgba(220,226,212,0.42)",
            "center",
            0.8,
          );
          if (S.id) {
            etiquette(
              h,
              `${(S.count * g.window).toFixed(0)} s · ${S.visits}×`,
              k,
              G + X + 10,
              6.5,
              "rgba(220,226,212,0.3)",
              "center",
              0.5,
            );
          }
        });
        const O = g.trail.slice(-3);
        let R = 0.5;
        let _ = 0.92;
        if (O.length) {
          R = 0;
          _ = 0;
          O.forEach((U, k) => {
            const G = N.get(U.s) ?? {
              x: 0.5,
              y: 0.92,
            };
            const X = k + 1;
            R += G.x * X;
            _ += G.y * X;
          });
          const S = (O.length * (O.length + 1)) / 2;
          R /= S;
          _ /= S;
        }
        if (g.current !== l && l !== -1) {
          const S = g.trail.slice(0, -1).some((U) => U.s === g.current);
          s.push({
            s: g.current,
            t: u,
            kind: S ? "retour" : "bifurcation",
          });
          if (s.length > 20) {
            s.shift();
          }
        }
        l = g.current;
        i = melanger(i, R, 0.12);
        f = melanger(f, _, 0.12);
        const [P, B] = M({
          x: i,
          y: f,
        });
        for (
          m.push({
            x: P,
            y: B,
            t: u,
          });
          m.length && m[0].t < u - 6;
        ) {
          m.shift();
        }
        h.beginPath();
        m.forEach((S, U) => (U ? h.lineTo(S.x, S.y) : h.moveTo(S.x, S.y)));
        h.strokeStyle = "rgba(255,236,205,0.35)";
        h.lineWidth = 1;
        h.stroke();
        const W = h.createRadialGradient(P, B, 0, P, B, 16);
        W.addColorStop(0, "rgba(255,240,215,0.9)");
        W.addColorStop(1, "rgba(255,240,215,0)");
        h.fillStyle = W;
        h.beginPath();
        h.arc(P, B, 16, 0, DEUX_PI);
        h.fill();
        const j = p * 0.82;
        const F = v * 0.06;
        const q = v * 0.94;
        const w = A.getAnalysis();
        if (g.source === "analyse" && w) {
          const S = w.stateSeq.length;
          for (let k = 0; k < S; k++) {
            const G = g.states.find((H) => H.id === w.stateSeq[k]);
            const X = k <= g.trail.length - 1;
            h.fillStyle = hexVersRgba(G?.color ?? "#555555", X ? 0.8 : 0.16);
            h.fillRect(F + (k / S) * (q - F), j, Math.max(1, (q - F) / S + 0.5), 6);
          }
          const U = F + (g.trail.length / S) * (q - F);
          h.fillStyle = presetCourant.colors[0];
          h.fillRect(U, j - 4, 1.2, 14);
        } else {
          g.trail.slice(-120).forEach((U, k) => {
            const G = g.states.find((X) => X.id === U.s);
            h.fillStyle = hexVersRgba(G?.color ?? "#555555", 0.8);
            h.fillRect(F + (k / 120) * (q - F), j, (q - F) / 120 + 0.5, 6);
          });
        }
        etiquette(h, "bruité", E.x0, E.y1 + 12, 7, "rgba(220,226,212,0.25)");
        etiquette(h, "tonal", E.x1, E.y1 + 12, 7, "rgba(220,226,212,0.25)", "right");
        etiquette(h, "pulsé / fort", v * 0.5, E.y0 - 8, 7, "rgba(220,226,212,0.25)", "center");
        const C = s[s.length - 1];
        legendeBasse(
          h,
          v,
          p,
          `${y.filter((S) => S.id && S.count).length} états · ${g.source === "analyse" ? "carte du fichier entier" : "carte construite à l’écoute"}`,
          C && u - C.t < 3
            ? C.kind === "retour"
              ? "retour à un état déjà entendu"
              : "bifurcation vers un état nouveau"
            : o.silence
              ? "le voyageur se pose dans le silence"
              : "passage en cours",
        );
      },
    };
  }
  function creerVitesses() {
    let i = null;
    let f = null;
    let l = 0;
    let s = 0;
    const m = {
      fx: 0.5,
      fy: 0.8,
      mx: 0.5,
      my: 0.8,
      sx: 0.5,
      sy: 0.8,
    };
    const r = {
      fx: 0.5,
      fy: 0.8,
      mx: 0.5,
      my: 0.8,
      sx: 0.5,
      sy: 0.8,
    };
    const b = {
      f: 0,
      m: 0,
      s: 0,
    };
    let h = -1;
    let v = 0;
    let p = 0;
    return {
      draw(A) {
        const { ctx: u, w: c, h: o, frame: g, time: y, engine: E, intensity: N } = A;
        const L = borner(v ? y - v : 0.016, 0.001, 0.08);
        v = y;
        const M = Math.min(2, window.devicePixelRatio || 1);
        if (!i || !f || l !== c || s !== o || A.revision !== h) {
          i = i ?? document.createElement("canvas");
          f = f ?? document.createElement("canvas");
          i.width = f.width = Math.round(c * M);
          i.height = f.height = Math.round(o * M);
          l = c;
          s = o;
          h = A.revision;
        }
        const D = i.getContext("2d");
        const O = f.getContext("2d");
        D.setTransform(M, 0, 0, M, 0, 0);
        O.setTransform(M, 0, 0, M, 0, 0);
        const R = g.silence;
        const _ = R ? 0.08 : borner(Math.log2(Math.max(150, g.centroid) / 150) / Math.log2(60));
        const P = R ? 0.94 : borner(1 - (g.momentary + 60) / 54);
        const B = (k) => 1 - Math.exp(-L / k);
        Object.assign(r, m);
        m.fx = melanger(m.fx, _, B(0.05));
        m.fy = melanger(m.fy, P, B(0.05));
        m.mx = melanger(m.mx, _, B(0.6));
        m.my = melanger(m.my, P, B(0.6));
        m.sx = melanger(m.sx, _, B(6));
        m.sy = melanger(m.sy, P, B(6));
        const W = (k, G, X, H) => Math.hypot(k - X, G - H) / L;
        b.f = melanger(b.f, W(m.fx, m.fy, r.fx, r.fy), 0.2);
        b.m = melanger(b.m, W(m.mx, m.my, r.mx, r.my), 0.2);
        b.s = melanger(b.s, W(m.sx, m.sy, r.sx, r.sy), 0.2);
        const j = (k) => c * 0.08 + k * c * 0.78;
        const F = (k) => o * 0.12 + k * o * 0.7;
        D.globalCompositeOperation = "destination-out";
        D.fillStyle = "rgba(0,0,0,0.0035)";
        D.fillRect(0, 0, c, o);
        D.globalCompositeOperation = "lighter";
        const q = D.createRadialGradient(j(m.sx), F(m.sy), 0, j(m.sx), F(m.sy), 46);
        q.addColorStop(0, `rgba(80,150,160,${N * 0.05})`);
        q.addColorStop(1, "rgba(80,150,160,0)");
        D.fillStyle = q;
        D.beginPath();
        D.arc(j(m.sx), F(m.sy), 46, 0, DEUX_PI);
        D.fill();
        D.strokeStyle = `rgba(217,199,163,${N * 0.06})`;
        D.lineWidth = 2;
        D.beginPath();
        D.moveTo(j(r.mx), F(r.my));
        D.lineTo(j(m.mx), F(m.my));
        D.stroke();
        D.globalCompositeOperation = "source-over";
        O.globalCompositeOperation = "destination-out";
        O.fillStyle = "rgba(0,0,0,0.2)";
        O.fillRect(0, 0, c, o);
        O.globalCompositeOperation = "lighter";
        if (!R) {
          O.strokeStyle = `rgba(255,214,170,${borner(0.25 + b.f * 0.2) * N})`;
          O.lineWidth = 1.2;
          O.beginPath();
          O.moveTo(j(m.mx), F(m.my));
          O.lineTo(j(m.fx), F(m.fy));
          O.stroke();
        }
        if (E.onsets.length !== p) {
          const k = E.onsets[E.onsets.length - 1];
          if (k && E.onsets.length > p) {
            for (let G = 0; G < 10; G++) {
              const X = Math.random() * DEUX_PI;
              const H = 6 + Math.random() * 30 * k.strength;
              O.strokeStyle = `rgba(255,236,205,${N * 0.5})`;
              O.lineWidth = 0.8;
              O.beginPath();
              O.moveTo(j(m.fx), F(m.fy));
              O.lineTo(j(m.fx) + Math.cos(X) * H, F(m.fy) + Math.sin(X) * H);
              O.stroke();
            }
          }
          p = E.onsets.length;
        }
        O.globalCompositeOperation = "source-over";
        fondDegrade(u, c, o, "#061013", "#030708");
        u.drawImage(i, 0, 0, c, o);
        u.drawImage(f, 0, 0, c, o);
        const w = (k, G, X, H) => {
          u.fillStyle = H;
          u.beginPath();
          u.arc(j(k), F(G), X, 0, DEUX_PI);
          u.fill();
        };
        u.strokeStyle = "rgba(160,215,220,0.5)";
        u.lineWidth = 0.8;
        u.beginPath();
        u.arc(j(m.sx), F(m.sy), 14 + Math.sin(y * 0.8) * 2, 0, DEUX_PI);
        u.stroke();
        w(m.mx, m.my, 3, "rgba(217,199,163,0.85)");
        if (!R) {
          w(m.fx, m.fy, 1.8, "rgba(255,240,220,0.95)");
        }
        etiquette(u, "sombre", j(0), F(1) + 16, 7, "rgba(190,215,215,0.3)");
        etiquette(u, "clair", j(1), F(1) + 16, 7, "rgba(190,215,215,0.3)", "right");
        etiquette(u, "fort", j(0) - 8, F(0), 7, "rgba(190,215,215,0.3)", "right");
        etiquette(u, "doux", j(0) - 8, F(1), 7, "rgba(190,215,215,0.3)", "right");
        const C = c * 0.92;
        [
          ["instant", b.f, "rgba(255,226,190,0.8)", 6],
          ["geste", b.m, "rgba(217,199,163,0.8)", 1.2],
          ["climat", b.s, "rgba(140,200,210,0.8)", 0.12],
        ].forEach(([k, G, X, H], Y) => {
          const K = o * 0.18 + Y * o * 0.2;
          const Z = o * 0.14;
          const J = borner(G / H);
          u.fillStyle = "rgba(190,215,215,0.08)";
          u.fillRect(C, K, 3, Z);
          u.fillStyle = X;
          u.fillRect(C, K + Z * (1 - J), 3, Z * J);
          etiquette(u, k, C + 1.5, K + Z + 11, 7, "rgba(200,220,220,0.45)", "center", 0.8);
        });
        const U = b.f / 6 / (b.f / 6 + b.s / 0.12 + 0.000001);
        legendeBasse(
          u,
          c,
          o,
          R
            ? "silence · la rivière garde la mémoire, plus rien ne jaillit"
            : U > 0.7
              ? "l’instant domine : syllabes, frappes, éclats"
              : U < 0.3
                ? "le climat domine : une lente dérive"
                : "le geste et le climat cohabitent",
          "rivière = moyenne 6 s · trait = 0,6 s · étincelle = 50 ms",
        );
      },
    };
  }
  function creerVarianteVu() {
    let i = 0;
    let f = 0;
    let l = 0;
    let s = 0;
    let m = -48;
    let r = -48;
    let b = 0;
    let h = 0;
    let v = 0;
    let p = 0;
    const A = (c, o, g, y) => {
      const E = Math.PI * 0.78 + y * Math.PI * 1.44;
      return {
        x: c + Math.cos(E) * g,
        y: o + Math.sin(E) * g,
        angle: E,
      };
    };
    const u = (c, o, g, y, E, N, L, M, D) => {
      const { ctx: O, intensity: R } = c;
      O.save();
      O.lineCap = "round";
      const _ = O.createRadialGradient(o, g, y * 0.2, o, g, y * 1.22);
      _.addColorStop(0, "rgba(255,255,255,0.002)");
      _.addColorStop(0.75, "rgba(120,155,135,0.03)");
      _.addColorStop(1, "rgba(0,0,0,0)");
      O.fillStyle = _;
      O.beginPath();
      O.arc(o, g, y * 1.25, 0, Math.PI * 2);
      O.fill();
      for (let q = 0; q <= 48; q++) {
        const w = q / 48;
        const C = A(o, g, y * 1.015, w);
        const S = q % 4 === 0;
        O.beginPath();
        O.strokeStyle = `rgba(226, 231, 216, ${S ? 0.33 : 0.12})`;
        O.lineWidth = S ? 1.1 : 0.6;
        O.moveTo(C.x, C.y);
        const U = A(o, g, y * (S ? 0.93 : 0.965), w);
        O.lineTo(U.x, U.y);
        O.stroke();
      }
      const P = 46;
      for (let q = 0; q < P; q++) {
        const w = q / P;
        if (w > N + 0.005) {
          break;
        }
        const C = Math.min(N, (q + 0.78) / P);
        const S = A(o, g, y * 0.885, w);
        const U = A(o, g, y * 0.885, C);
        O.beginPath();
        O.strokeStyle =
          w < 0.68
            ? hexVersRgba(COULEURS.mint, 0.28 + R * 0.58)
            : w < 0.88
              ? hexVersRgba(COULEURS.ember, 0.4 + R * 0.5)
              : hexVersRgba(COULEURS.red, 0.55 + R * 0.42);
        O.lineWidth = Math.max(2, y * 0.018);
        O.shadowColor = w > 0.86 ? COULEURS.red : w > 0.68 ? COULEURS.ember : COULEURS.mint;
        O.shadowBlur = R * 10;
        O.arc(o, g, y * 0.885, S.angle, U.angle);
        O.stroke();
      }
      O.shadowBlur = 0;
      const B = [
        {
          db: -48,
          text: "−48",
        },
        {
          db: -36,
          text: "−36",
        },
        {
          db: -24,
          text: "−24",
        },
        {
          db: -12,
          text: "−12",
        },
        {
          db: -6,
          text: "−6",
        },
        {
          db: 0,
          text: "0",
        },
      ];
      O.font = '9px "Helvetica Neue", Avenir, sans-serif';
      O.textAlign = "center";
      O.fillStyle = "rgba(218, 225, 210, 0.34)";
      B.forEach((q) => {
        const w = A(o, g, y * 1.12, niveauDbNormalise(q.db));
        O.fillText(q.text, w.x, w.y + 3);
      });
      const W = A(o, g, y * 0.78, N);
      O.beginPath();
      O.strokeStyle = hexVersRgba(COULEURS.bone, 0.72);
      O.lineWidth = 1.1;
      O.moveTo(o, g);
      O.lineTo(W.x, W.y);
      O.stroke();
      O.beginPath();
      O.fillStyle = COULEURS.bone;
      O.arc(W.x, W.y, 2.3, 0, Math.PI * 2);
      O.fill();
      const j = A(o, g, y * 0.84, niveauDbNormalise(M));
      O.beginPath();
      O.fillStyle = M > -3 ? COULEURS.red : hexVersRgba(COULEURS.ember, 0.85);
      O.arc(j.x, j.y, 2.2, 0, Math.PI * 2);
      O.fill();
      if (D > R * 0.2) {
        O.beginPath();
        O.strokeStyle = hexVersRgba(COULEURS.ember, D * 0.45);
        O.lineWidth = 1;
        O.arc(j.x, j.y, 5 + D * 4, 0, Math.PI * 2);
        O.stroke();
      }
      O.beginPath();
      O.fillStyle = "rgba(229, 232, 218, 0.12)";
      O.arc(o, g, y * 0.16, 0, Math.PI * 2);
      O.fill();
      O.strokeStyle = "rgba(229, 232, 218, 0.2)";
      O.arc(o, g, y * 0.16, 0, Math.PI * 2);
      O.stroke();
      etiquette(O, E, o, g + y * 0.42, 10, "rgba(230,232,219,0.6)", "center", 2.4);
      O.textAlign = "center";
      O.fillStyle = COULEURS.bone;
      O.font = '300 27px "Helvetica Neue", Avenir, sans-serif';
      const F = L <= -47 ? "−∞" : L.toFixed(1);
      O.fillText(F, o, g + y * 0.59);
      etiquette(O, "dBFS", o, g + y * 0.68, 7, "rgba(225,230,216,0.3)", "center", 1.6);
      O.restore();
    };
    return {
      draw(c) {
        const { ctx: o, w: g, h: y, frame: E, time: N } = c;
        fondSombre(o, g, y, {
          warm: 0.055,
          cool: 0.025,
        });
        const L = Math.min(0.05, v ? Math.max(0.001, N - v) : 0.016);
        v = N;
        l = amplitudeDb(E.rmsL * 1.9);
        s = amplitudeDb(E.rmsR * 1.9);
        const M = 1 - Math.exp(-L * (l > i ? 16 : 5.2));
        i = melanger(i, borner(niveauDbNormalise(l), 0, 0.995), M);
        const D = 1 - Math.exp(-L * (s > f ? 16 : 5.2));
        f = melanger(f, borner(niveauDbNormalise(s), 0, 0.995), D);
        const O = amplitudeDb(E.peakL);
        const R = amplitudeDb(E.peakR);
        if (O > m) {
          m = O;
          b = N;
        } else if (N - b > 2.1) {
          m = Math.max(-48, m - L * 17);
        }
        if (R > r) {
          r = R;
          h = N;
        } else if (N - h > 2.1) {
          r = Math.max(-48, r - L * 17);
        }
        if (E.peakL > 0.985 || E.peakR > 0.985) {
          p = N + 0.35;
        }
        const _ = y * 0.61;
        const P = Math.min(g * 0.185, y * 0.38);
        const B = g * (g < 620 ? 0.3 : 0.34);
        const W = g * (g < 620 ? 0.7 : 0.66);
        u(c, B, _, P, "L", i, l, m, borner(1 - (N - b) / 2.1));
        u(c, W, _, P, "R", f, s, r, borner(1 - (N - h) / 2.1));
        etiquette(o, "crête · tenue 2 s", g / 2, y - 24, 8, "rgba(220,225,211,0.3)", "center", 1.8);
        const j = N < p;
        o.beginPath();
        o.fillStyle = j ? COULEURS.red : "rgba(170,182,166,0.13)";
        o.arc(g / 2, 30, 3, 0, Math.PI * 2);
        o.fill();
        etiquette(o, j ? "limite" : "marge", g / 2 + 10, 30, 7, j ? COULEURS.red : "rgba(220,225,211,0.28)");
        reperesDeCoin(o, g, y, 16);
        if (E.silence && niveauHistorique(c.history) < 0.01) {
          etiquette(
            o,
            "aucun signal · les aiguilles reposent",
            g / 2,
            y * 0.9,
            8,
            "rgba(210,220,205,0.27)",
            "center",
            1.8,
          );
        }
      },
    };
  }
  function creerVarianteOscilloscope() {
    const i = [];
    let f = null;
    const l = (m, r) => {
      let h = 0;
      if (r) {
        for (let p = 8; p < m.length / 2; p++) {
          if (m[p - 1] <= 0 && m[p] > 0) {
            h = p;
            break;
          }
        }
      }
      const v = new Float32Array(720);
      for (let p = 0; p < 720; p++) {
        v[p] = m[Math.min(m.length - 1, h + Math.floor((p / 720) * 560))] ?? 0;
      }
      return v;
    };
    const s = (m, r, b, h, v, p, A, u, c) => {
      m.beginPath();
      for (let o = 0; o < r.length; o++) {
        const g = b + (o / (r.length - 1)) * v;
        const y = h + p / 2 - r[o] * p * 0.43;
        if (o === 0) {
          m.moveTo(g, y);
        } else {
          m.lineTo(g, y);
        }
      }
      m.strokeStyle = hexVersRgba(A, u);
      m.lineWidth = 1.35;
      m.shadowColor = A;
      m.shadowBlur = c;
      m.stroke();
      m.shadowBlur = 0;
    };
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, intensity: A } = m;
        fondSombre(r, b, h, {
          warm: 0.03,
          cool: 0.04,
        });
        const u = Math.max(28, b * 0.055);
        const c = Math.max(32, h * 0.12);
        const o = b - u * 2;
        const g = h - c * 2;
        grilleTraits(r, u, c, o, g, 12, 6, 0.09);
        r.strokeStyle = "rgba(220,230,214,0.2)";
        r.lineWidth = 0.8;
        r.beginPath();
        r.moveTo(u, c + g / 2);
        r.lineTo(u + o, c + g / 2);
        r.stroke();
        let y = v.waveL;
        let E = v.waveR;
        if (v.silence) {
          const M = Math.sin(p * 1.3) * 0.0018;
          y = new Float32Array(720).fill(M);
          E = new Float32Array(720).fill(-M);
        } else if (f !== v) {
          i.push(l(v.waveL, true));
          i.push(l(v.waveR, true));
          while (i.length > 10) {
            i.splice(0, 2);
          }
          f = v;
        }
        const N = l(y, !v.silence);
        const L = l(E, !v.silence);
        for (let M = 0; M + 1 < i.length; M += 2) {
          const D = (M + 2) / i.length;
          if (!!i[M] && !!i[M + 1]) {
            s(r, i[M], u, c, o, g, COULEURS.ember, D * 0.08 * A, 0);
            s(r, i[M + 1], u, c, o, g, COULEURS.mint, D * 0.07 * A, 0);
          }
        }
        s(r, N, u, c, o, g, COULEURS.ember, v.silence ? 0.12 : 0.72, A * 7);
        s(r, L, u, c, o, g, COULEURS.mint, v.silence ? 0.12 : 0.62, A * 7);
        if (v.silence) {
          repereCentral(r, b, h, p, 0.7);
        }
        etiquette(r, "canal gauche", u, c - 15, 8, hexVersRgba(COULEURS.ember, 0.65));
        etiquette(r, "canal droit", u + 92, c - 15, 8, hexVersRgba(COULEURS.mint, 0.7));
        etiquette(r, "amplitude ±1", b - u, c - 15, 8, "rgba(225,230,214,0.3)", "right");
        etiquette(r, "10 ms / division", b - u, c + g + 16, 8, "rgba(225,230,214,0.3)", "right");
        etiquette(
          r,
          v.silence ? "repos" : `${v.peakL > 0.9 ? "crête proche de la limite" : "forme stable"}`,
          u,
          c + g + 16,
          8,
          "rgba(225,230,214,0.32)",
        );
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  function creerVarianteSpectre() {
    const f = new Float32Array(78);
    const l = new Float32Array(78);
    let s = new Float32Array(78);
    let m = 0;
    const r = (b) => {
      const h = b / 77;
      if (h < 0.35) {
        return COULEURS.ember;
      } else if (h < 0.7) {
        return COULEURS.sand;
      } else {
        return COULEURS.mint;
      }
    };
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, intensity: c } = b;
        fondSombre(h, v, p, {
          warm: 0.04,
          cool: 0.035,
        });
        const o = Math.max(26, v * 0.06);
        const g = p * 0.78;
        const y = p * 0.19;
        const E = v - o * 2;
        const N = g - y;
        const L = Math.min(0.05, m ? u - m : 0.016);
        m = u;
        const M = A.freq.length;
        const D = A.nyquist || 24000;
        for (let j = 0; j < 78; j++) {
          const F = 421.05263157894734 ** (j / 78) * 38;
          const q = (16000 / 38) ** ((j + 1) / 78) * 38;
          const w = Math.floor((F / D) * M);
          const C = Math.max(w + 1, Math.ceil((q / D) * M));
          let S = 0;
          for (let G = w; G < Math.min(M, C); G++) {
            S = Math.max(S, A.freq[G]);
          }
          const U = S;
          const k = U > f[j] ? 0.46 : 1 - Math.exp(-L * 3.4);
          f[j] = melanger(f[j], U, k);
          if (f[j] >= l[j]) {
            l[j] = f[j];
            s[j] = u;
          } else if (u - s[j] > 0.8) {
            l[j] = Math.max(f[j], l[j] - L * 0.28);
          }
        }
        const O = Math.max(1, E * 0.0024);
        const R = E / 78 - O;
        const _ = h.createLinearGradient(0, g, 0, p);
        _.addColorStop(0, "rgba(98, 153, 132, 0.12)");
        _.addColorStop(1, "rgba(0,0,0,0)");
        h.fillStyle = _;
        h.fillRect(o, g, E, p - g);
        grilleTraits(h, o, y, E, N, 8, 4, 0.07);
        for (let j = 0; j < 78; j++) {
          const F = o + (j / 78) * E + O / 2;
          const q = f[j] ** 1.12;
          const w = Math.max(1.2, q * N);
          const C = r(j);
          const S = h.createLinearGradient(0, g, 0, g - w);
          S.addColorStop(0, hexVersRgba(C, 0.16));
          S.addColorStop(0.45, hexVersRgba(C, 0.74));
          S.addColorStop(1, hexVersRgba(C, 0.98));
          h.fillStyle = S;
          h.shadowColor = C;
          h.shadowBlur = c * 5;
          rectangleArrondi(h, F, g - w, Math.max(1.5, R), w, R * 0.3);
          h.fill();
          h.shadowBlur = 0;
          const U = Math.min(p - g - 8, w * 0.32);
          if (U > 1) {
            const G = h.createLinearGradient(0, g, 0, g + U);
            G.addColorStop(0, hexVersRgba(C, 0.13));
            G.addColorStop(1, hexVersRgba(C, 0));
            h.fillStyle = G;
            h.fillRect(F, g + 1, Math.max(1.5, R), U);
          }
          const k = g - l[j] * N;
          if (l[j] > 0.025) {
            h.fillStyle = hexVersRgba(C, 0.38);
            h.fillRect(F + R * 0.16, k, Math.max(1, R * 0.68), 1.4);
          }
        }
        h.beginPath();
        const P = A.silence ? 0.16 : 0.25;
        h.strokeStyle = `rgba(211, 221, 201, ${P})`;
        h.lineWidth = 0.8;
        h.moveTo(o, g + 0.5);
        h.lineTo(v - o, g + 0.5);
        h.stroke();
        [
          {
            f: 60,
            text: "60",
          },
          {
            f: 250,
            text: "250",
          },
          {
            f: 1000,
            text: "1 k",
          },
          {
            f: 4000,
            text: "4 k",
          },
          {
            f: 12000,
            text: "12 k",
          },
        ].forEach((j) => {
          const F = o + (Math.log(j.f / 38) / Math.log(421.05263157894734)) * E;
          h.strokeStyle = "rgba(220,228,213,0.12)";
          h.beginPath();
          h.moveTo(F, g);
          h.lineTo(F, g + 5);
          h.stroke();
          etiquette(h, j.text, F, g + 16, 7.5, "rgba(220,225,211,0.36)", "center", 0.8);
        });
        etiquette(h, "fréquence", v - o, g + 16, 7, "rgba(220,225,211,0.22)", "right");
        etiquette(h, "graves", o, y - 14, 8, hexVersRgba(COULEURS.ember, 0.6));
        etiquette(h, "médiums", o + E * 0.42, y - 14, 8, hexVersRgba(COULEURS.sand, 0.6));
        etiquette(h, "aigus", v - o, y - 14, 8, hexVersRgba(COULEURS.mint, 0.65), "right");
        etiquette(h, "matière instantanée", o, p - 18, 8, "rgba(225,230,214,0.31)");
        const W = o + borner(Math.log((A.centroid || 40) / 38) / Math.log(16000 / 38)) * E;
        h.setLineDash([2, 5]);
        h.strokeStyle = "rgba(240,238,225,0.28)";
        h.beginPath();
        h.moveTo(W, y);
        h.lineTo(W, g);
        h.stroke();
        h.setLineDash([]);
        etiquette(h, "centre spectral", W - 6, y + 10, 7, "rgba(240,238,225,0.34)", "right");
        if (A.silence) {
          repereCentral(h, v, p, u, 0.35);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }
  function creerVarianteSpectrogramme() {
    let i = null;
    let f = null;
    let l = null;
    let s = null;
    const m = 360;
    const r = 64;
    const b = [];
    const h = [
      {
        at: 0,
        c: [7, 10, 9],
      },
      {
        at: 0.16,
        c: [11, 25, 25],
      },
      {
        at: 0.36,
        c: [30, 68, 63],
      },
      {
        at: 0.56,
        c: [93, 143, 107],
      },
      {
        at: 0.72,
        c: [195, 183, 124],
      },
      {
        at: 0.86,
        c: [249, 160, 106],
      },
      {
        at: 1,
        c: [255, 246, 218],
      },
    ];
    for (let v = 0; v < 256; v++) {
      const p = v / 255;
      let A = h[0];
      let u = h[h.length - 1];
      for (let o = 0; o < h.length - 1; o++) {
        if (p >= h[o].at && p <= h[o + 1].at) {
          A = h[o];
          u = h[o + 1];
          break;
        }
      }
      const c = (p - A.at) / (u.at - A.at || 1);
      b.push({
        r: melanger(A.c[0], u.c[0], c),
        g: melanger(A.c[1], u.c[1], c),
        b: melanger(A.c[2], u.c[2], c),
      });
    }
    return {
      draw(v) {
        const { ctx: p, w: A, h: u, frame: c, time: o, history: g, intensity: y } = v;
        fondSombre(p, A, u, {
          warm: 0.035,
          cool: 0.055,
        });
        if (!i) {
          i = document.createElement("canvas");
          i.width = m;
          i.height = r;
          f = i.getContext("2d")?.createImageData(m, r) ?? null;
          l = document.createElement("canvas");
          l.width = m;
          l.height = r;
          s = l.getContext("2d");
        }
        const E = Math.max(24, A * 0.055);
        const N = u * 0.19;
        const L = A - E * 2;
        const M = u * 0.54;
        etiquette(p, "temps", E + L, N - 17, 8, "rgba(222,229,214,0.35)", "right");
        etiquette(p, "passé", E, N - 17, 8, "rgba(222,229,214,0.26)");
        etiquette(p, "maintenant", E + L, N - 17, 8, hexVersRgba(COULEURS.ember, 0.7), "right");
        if (f && l && s) {
          const D = Math.min(g.count, m);
          for (let O = 0; O < m; O++) {
            const R = O >= m - D && D > 0;
            const _ = D - 1 - (O - (m - D));
            for (let P = 0; P < r; P++) {
              const B = R ? Math.pow(spectreHistoriqueCourt(g, Math.max(0, _), P), 0.82) : 0;
              const W = b[Math.min(255, Math.max(0, Math.round(B * 255)))];
              const j = (P * m + O) * 4;
              f.data[j] = W.r;
              f.data[j + 1] = W.g;
              f.data[j + 2] = W.b;
              f.data[j + 3] = 255;
            }
          }
          s.putImageData(f, 0, 0);
          p.imageSmoothingEnabled = false;
          p.globalAlpha = 0.72 + y * 0.28;
          p.drawImage(l, E, N, L, M);
          p.globalAlpha = 1;
        }
        p.strokeStyle = "rgba(222,230,214,0.1)";
        p.lineWidth = 1;
        for (let D = 1; D < 8; D++) {
          const O = N + (D / 8) * M;
          p.beginPath();
          p.moveTo(E, O);
          p.lineTo(E + L, O);
          p.stroke();
        }
        c.nyquist;
        [
          {
            f: 80,
            text: "80",
          },
          {
            f: 400,
            text: "400",
          },
          {
            f: 1600,
            text: "1,6 k",
          },
          {
            f: 5000,
            text: "5 k",
          },
          {
            f: 11000,
            text: "11 k",
          },
        ].forEach(({ f: D, text: O }) => {
          const R = Math.log(D / 30) / Math.log(533.3333333333334);
          const _ = N + M - R * M;
          p.strokeStyle = "rgba(215,225,210,0.12)";
          p.beginPath();
          p.moveTo(E - 5, _);
          p.lineTo(E, _);
          p.stroke();
          etiquette(p, O, E - 10, _, 7, "rgba(219,226,210,0.31)", "right", 0.7);
        });
        for (let D = 0; D <= 4; D++) {
          const O = E + L - (D / 4) * L;
          const R = (D / 4) * Math.min(12, g.count / 30);
          p.strokeStyle = "rgba(222,230,214,0.16)";
          p.beginPath();
          p.moveTo(O, N + M);
          p.lineTo(O, N + M + 5);
          p.stroke();
          etiquette(
            p,
            R === 0 ? "0 s" : `−${R.toFixed(0)} s`,
            O,
            N + M + 16,
            7,
            "rgba(220,227,212,0.32)",
            "center",
            0.7,
          );
        }
        p.strokeStyle = hexVersRgba(COULEURS.bone, 0.36);
        p.beginPath();
        p.moveTo(E + L, N);
        p.lineTo(E + L, N + M);
        p.stroke();
        for (let D = 0; D < 10; D++) {
          const O = g.flux[indexHistorique(g, D)] ?? 0;
          if (O > 0.11) {
            const R = E + L - (D / 30) * (L / Math.max(1, Math.min(12, g.count / 30)));
            p.fillStyle = `rgba(255, 238, 205, ${O * 0.6})`;
            p.fillRect(R, N, 1, M);
          }
        }
        etiquette(p, "fréquence", E - 10, N - 17, 7, "rgba(220,227,212,0.25)", "right");
        etiquette(p, "le temps glisse vers la gauche", E, u - 19, 8, "rgba(220,227,210,0.31)");
        etiquette(p, `mémoire ${(g.count / 30).toFixed(1)} s`, E + L, u - 19, 8, "rgba(220,227,210,0.31)", "right");
        if (!g.count || c.silence) {
          repereCentral(p, A, u, o, 0.22);
        }
        reperesDeCoin(p, A, u, 16);
      },
    };
  }
  function creerVarianteStereo() {
    const i = [];
    let f = 0;
    let l = 1;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, intensity: A } = m;
        fondSombre(r, b, h, {
          warm: 0.025,
          cool: 0.05,
        });
        const u = b / 2;
        const c = h * 0.47;
        const o = Math.min(b * 0.26, h * 0.34);
        const g = Math.min(0.05, s ? p - s : 0.016);
        s = p;
        f = melanger(f, v.width, 1 - Math.exp(-g * 5));
        l = melanger(l, borner(v.correlation, -1, 1), 1 - Math.exp(-g * 5));
        r.strokeStyle = "rgba(205,220,206,0.11)";
        r.lineWidth = 0.8;
        r.beginPath();
        r.arc(u, c, o, 0, Math.PI * 2);
        r.arc(u, c, o * 0.56, 0, Math.PI * 2);
        r.moveTo(u - o * 1.08, c);
        r.lineTo(u + o * 1.08, c);
        r.moveTo(u, c - o * 1.08);
        r.lineTo(u, c + o * 1.08);
        r.moveTo(u - o * 0.77, c - o * 0.77);
        r.lineTo(u + o * 0.77, c + o * 0.77);
        r.moveTo(u + o * 0.77, c - o * 0.77);
        r.lineTo(u - o * 0.77, c + o * 0.77);
        r.stroke();
        const y = 0.76;
        const E = 5;
        const N = new Float32Array(Math.floor(v.waveL.length / E) * 2);
        for (let B = 0, W = 0; B < v.waveL.length; B += E, W += 2) {
          N[W] = (v.waveL[B] - v.waveR[B]) * 0.707;
          N[W + 1] = -(v.waveL[B] + v.waveR[B]) * 0.707;
        }
        i.push(N);
        if (i.length > 5) {
          i.shift();
        }
        for (let B = 0; B < i.length; B++) {
          const W = (B + 1) / i.length;
          const j = i[B];
          r.beginPath();
          for (let F = 0; F < j.length; F += 2) {
            const q = u + borner(j[F] / y, -1.3, 1.3) * o;
            const w = c + borner(j[F + 1] / y, -1.3, 1.3) * o;
            if (F === 0) {
              r.moveTo(q, w);
            } else {
              r.lineTo(q, w);
            }
          }
          r.strokeStyle = `rgba(164, 230, 203, ${v.silence ? 0.055 : W * 0.035})`;
          r.lineWidth = 0.7;
          r.stroke();
          if (B === i.length - 1) {
            r.strokeStyle = `rgba(196, 239, 215, ${v.silence ? 0.13 : 0.34})`;
            r.shadowColor = COULEURS.mint;
            r.shadowBlur = A * 7;
            r.stroke();
            r.shadowBlur = 0;
          }
        }
        for (let B = 0; B < N.length; B += 2) {
          const W = u + borner(N[B] / y, -1.25, 1.25) * o;
          const j = c + borner(N[B + 1] / y, -1.25, 1.25) * o;
          const F = N[B] > 0;
          r.fillStyle = hexVersRgba(F ? COULEURS.ember : COULEURS.mint, v.silence ? 0.12 : 0.22);
          r.fillRect(W, j, 1.2, 1.2);
        }
        const L = o * (0.1 + f * 0.85);
        const M = o * Math.max(0.04, 1 - f * 0.72);
        r.strokeStyle = hexVersRgba(COULEURS.sand, 0.34);
        r.lineWidth = 0.8;
        r.setLineDash([3, 5]);
        r.beginPath();
        r.ellipse(u, c, Math.max(2, L), Math.max(2, M), (1 - l) * 0.32, 0, Math.PI * 2);
        r.stroke();
        r.setLineDash([]);
        etiquette(r, "L", u - o * 0.82, c - o * 0.82, 10, hexVersRgba(COULEURS.mint, 0.65), "center", 1.4);
        etiquette(r, "R", u + o * 0.82, c - o * 0.82, 10, hexVersRgba(COULEURS.ember, 0.65), "center", 1.4);
        etiquette(r, "M", u, c - o * 1.13, 7, "rgba(220,227,212,0.3)", "center", 1.4);
        etiquette(r, "ouverture stéréo", u, c + o * 1.18, 8, "rgba(210,223,207,0.3)", "center", 1.6);
        const D = h * 0.89;
        const O = Math.min(b * 0.7, 640);
        const R = (b - O) / 2;
        r.fillStyle = "rgba(216,227,210,0.1)";
        rectangleArrondi(r, R, D, O, 2, 1);
        r.fill();
        const _ = R + O / 2;
        r.fillStyle = "rgba(216,227,210,0.35)";
        r.fillRect(_, D - 4, 1, 10);
        const P = R + ((l + 1) / 2) * O;
        r.strokeStyle = COULEURS.ember;
        r.lineWidth = 1.5;
        r.beginPath();
        r.moveTo(_, D - 6);
        r.lineTo(P, D - 6);
        r.stroke();
        etiquette(r, "L − R", R, D + 15, 7, "rgba(214,225,208,0.3)");
        etiquette(r, "M + S", R + O, D + 15, 7, "rgba(214,225,208,0.3)", "right");
        etiquette(
          r,
          `corrélation ${l >= 0 ? "+" : ""}${l.toFixed(2)}`,
          _,
          D - 17,
          7.5,
          "rgba(230,234,219,0.45)",
          "center",
          0.8,
        );
        etiquette(r, `largeur ${Math.round(f * 100)} %`, b - R, D + 15, 7.5, hexVersRgba(COULEURS.sand, 0.65), "right");
        if (v.silence) {
          repereCentral(r, b, h, p, 0.45);
        }
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  function creerVarianteAttente() {
    const i = [];
    let f = -1;
    return {
      draw(l) {
        const { ctx: s, w: m, h: r, frame: b, history: h, intensity: v } = l;
        const p = l.realTime;
        fondSombre(s, m, r, {
          warm: 0.035,
          cool: 0.04,
        });
        const A = m * 0.065;
        const u = m * 0.935;
        const c = u - A;
        const o = r * 0.43;
        const g = 12;
        if (h.head !== f) {
          f = h.head;
          const O = niveauHistorique(h);
          const R = h.flux[(((h.head - 1) % h.max) + h.max) % h.max] ?? 0;
          if (R > 0.13 && O > 0.012) {
            i.push({
              t: p,
              strength: borner(R * 3.4),
              deviation: b.beat.deviation,
            });
            if (i.length > 40) {
              i.shift();
            }
          }
        }
        const y = b.beat;
        const E = y.bpm ? 60 / y.bpm : 0;
        const N = !!y.bpm && y.confidence > 0.32;
        const L = s.createLinearGradient(A, 0, u, 0);
        L.addColorStop(0, "rgba(215,224,206,0.02)");
        L.addColorStop(0.55, `rgba(215,224,206,${0.07 + y.confidence * 0.12})`);
        L.addColorStop(1, `rgba(255,178,123,${0.12 + y.confidence * 0.18})`);
        s.fillStyle = L;
        s.fillRect(A, o - 0.5, c, 1);
        if (N) {
          for (let O = -20; O < 4; O++) {
            const R = (y.nextBeat ?? 0) + O * E;
            const _ = u - ((p - R) / g) * c;
            if (_ < A - 20 || _ > u + 20) {
              continue;
            }
            const B = (0.42 - borner((u - _) / c) * 0.32) * (0.5 + y.confidence * 0.6);
            s.beginPath();
            s.strokeStyle = `rgba(216,224,206,${B * 0.7})`;
            s.lineWidth = 1;
            s.moveTo(_, o - 46);
            s.lineTo(_, o + 46);
            s.stroke();
            s.beginPath();
            s.strokeStyle = `rgba(255,178,123,${B})`;
            s.lineWidth = 1.1;
            s.arc(_, o, 6.5, 0, Math.PI * 2);
            s.stroke();
            if (O % 4 === 0 && B > 0.18) {
              const W = Math.round(((y.nextBeat ?? 0) + O * E - (y.lastBeat ?? 0)) / E);
              etiquette(s, `${W >= 0 ? "+" : ""}${W}`, _, o + 62, 7, `rgba(216,224,206,${B * 0.55})`, "center", 0.8);
            }
          }
        } else {
          const O = 0.5 + Math.sin(p * 0.8) * 0.5;
          s.setLineDash([2, 9]);
          s.strokeStyle = `rgba(214,222,204,${0.09 + O * 0.05})`;
          s.lineWidth = 1;
          for (let R = -2; R <= 2; R++) {
            s.beginPath();
            s.moveTo(A, o + R * 26 * (0.6 + O * 0.14));
            s.lineTo(u, o + R * 26 * (0.6 + O * 0.14));
            s.stroke();
          }
          s.setLineDash([]);
          etiquette(
            s,
            y.evidence > 0.15
              ? "pouls encore indécis · l’écoute continue de se poser"
              : "aucun pouls assez stable · l’attente reste ouverte",
            m / 2,
            r * 0.245,
            9,
            "rgba(219,226,208,0.4)",
            "center",
            2,
          );
        }
        i.forEach((O, R) => {
          const _ = u - ((p - O.t) / g) * c;
          if (_ < A - 30) {
            return;
          }
          const P = borner(1 - (p - O.t) / g) * (0.4 + O.strength * 0.7);
          const B = O.deviation;
          const W = B === null ? 0 : borner(B / (E * 0.28 + 0.001), -1, 1) * 58;
          const j = o - W * (B !== null && B < 0 ? 1 : -1);
          const F =
            B === null ? COULEURS.bone : B < -0.006 ? COULEURS.mint : B > 0.006 ? COULEURS.ember : COULEURS.sand;
          if (W !== 0) {
            s.beginPath();
            s.strokeStyle = hexVersRgba(F, P * 0.6);
            s.lineWidth = 1.1;
            s.moveTo(_, o);
            s.quadraticCurveTo(_ - W * 0.35, o - W * 0.75, _ + 2, j);
            s.stroke();
            etiquette(
              s,
              `${B && B > 0 ? "+" : ""}${((B ?? 0) * 1000).toFixed(0)} ms`,
              _,
              j + (W > 0 ? -10 : 12),
              6.5,
              hexVersRgba(F, P * 0.55),
              "center",
              0.6,
            );
          }
          s.beginPath();
          s.fillStyle = hexVersRgba(F, P);
          s.arc(_, j, 2.2 + O.strength * 3.4, 0, Math.PI * 2);
          s.fill();
          s.beginPath();
          s.strokeStyle = hexVersRgba(F, P * 0.35);
          s.lineWidth = 0.7;
          s.arc(_, j, 7 + O.strength * 9 + Math.sin(p * 2 + R) * 1.4, 0, Math.PI * 2);
          s.stroke();
        });
        if (N && E > 0) {
          for (let O = -16; O < 2; O++) {
            const R = (y.nextBeat ?? 0) + O * E;
            const _ = u - ((p - R) / g) * c;
            if (_ < A || _ > u || i.some((W) => Math.abs(W.t - R) < E * 0.22)) {
              continue;
            }
            const B = borner(1 - (p - R) / g);
            s.setLineDash([1.5, 3.5]);
            s.beginPath();
            s.strokeStyle = `rgba(214,222,204,${0.16 + B * 0.18})`;
            s.arc(_, o, 9, 0, Math.PI * 2);
            s.stroke();
            s.setLineDash([]);
            etiquette(s, "absent", _, o - 16, 6, `rgba(214,222,204,${0.16 + B * 0.12})`, "center", 0.8);
          }
        }
        const M = s.createLinearGradient(u - 60, 0, u, 0);
        M.addColorStop(0, "rgba(255,178,123,0)");
        M.addColorStop(1, "rgba(255,178,123,0.22)");
        s.fillStyle = M;
        s.fillRect(u - 60, r * 0.16, 60, r * 0.5);
        s.beginPath();
        s.strokeStyle = "rgba(255,215,178,0.5)";
        s.lineWidth = 1;
        s.moveTo(u, r * 0.16);
        s.lineTo(u, r * 0.66);
        s.stroke();
        const D = y.bpm ? `${Math.round(y.bpm)} BPM` : "tempo indéterminé";
        etiquette(s, D, A, r * 0.135, 11, "rgba(235,236,222,0.7)", "left", 1.4, 500);
        etiquette(
          s,
          y.bpm
            ? `confiance ${Math.round(y.confidence * 100)} % · écart moyen ${Math.abs((y.deviation ?? 0) * 1000).toFixed(0)} ms`
            : `indices accumulés : ${Math.round(y.evidence * 100)} %`,
          A,
          r * 0.135 + 16,
          7.5,
          "rgba(215,222,204,0.34)",
        );
        etiquette(s, "temps attendu", A, r * 0.62, 8, "rgba(215,222,204,0.27)");
        etiquette(s, "maintenant", u, r * 0.62, 8, hexVersRgba(COULEURS.ember, 0.55), "right");
        etiquette(s, "en avance", u, r * 0.21, 7, hexVersRgba(COULEURS.mint, 0.42), "right");
        etiquette(s, "en retard", u, r * 0.58, 7, hexVersRgba(COULEURS.ember, 0.42), "right");
        if (b.silence && i.length === 0) {
          repereCentral(s, m, r, p, 0.3);
        }
        reperesDeCoin(s, m, r, 16);
      },
    };
  }
  function creerVarianteVide() {
    let i = [];
    let f = -1;
    let l = 0;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, history: A, intensity: u } = m;
        fondSombre(r, b, h, {
          warm: 0.012,
          cool: 0.022,
        });
        const c = Math.min(A.count, A.max);
        const o = b * 0.075;
        const g = b * 0.925;
        const y = g - o;
        const E = h * 0.19;
        const N = h * 0.56;
        if (c) {
          i = [];
          let O = -1;
          for (let R = 0; R < c; R++) {
            const P = niveauHistorique(A, c - 1 - R) < 0.022;
            if (P && O === -1) {
              O = R;
            }
            if ((!P || R === c - 1) && O !== -1) {
              const B = R - O;
              if (B > 2) {
                let W = 0;
                for (let j = O; j < R; j++) {
                  W += 1 - borner(niveauHistorique(A, c - 1 - j) / 0.022);
                }
                i.push({
                  startOffset: O,
                  length: B,
                  depth: borner(W / B),
                });
              }
              O = -1;
            }
          }
          l = i.reduce((R, _) => R + _.length, 0);
          s = c;
        }
        if (A.head !== f) {
          f = A.head;
        }
        r.beginPath();
        for (let D = 0; D < c; D++) {
          const O = o + (D / Math.max(1, c - 1)) * y;
          const R = niveauHistorique(A, c - 1 - D);
          const _ = N - R * (N - E) * 2.2;
          if (D === 0) {
            r.moveTo(O, Math.min(N, _));
          } else {
            r.lineTo(O, Math.min(N, _));
          }
        }
        r.strokeStyle = "rgba(216,224,206,0.11)";
        r.lineWidth = 0.8;
        r.stroke();
        i.forEach((D) => {
          const O = o + (D.startOffset / Math.max(1, c - 1)) * y;
          const R = Math.max(2.5, (D.length / Math.max(1, c - 1)) * y);
          const _ = (N - E) * (0.2 + D.depth * 0.34);
          const P = 0.06 + D.depth * 0.26 + (v.silence ? 0.08 : 0);
          const B = r.createLinearGradient(0, N, 0, N - _);
          B.addColorStop(0, `rgba(163, 216, 186, ${P * 0.5})`);
          B.addColorStop(0.5, `rgba(126, 180, 152, ${P * 0.3})`);
          B.addColorStop(1, "rgba(126,180,152,0)");
          r.fillStyle = B;
          rectangleArrondi(r, O, N - _, R, _, Math.min(5, R / 2));
          r.fill();
          r.fillStyle = `rgba(206, 230, 210, ${0.16 + D.depth * 0.4})`;
          r.fillRect(O, N - _ - 1, R, 1.2);
          if (D.length > 6 || D.depth > 0.6) {
            r.beginPath();
            r.fillStyle = `rgba(216, 232, 214, ${0.25 + D.depth * 0.45})`;
            r.arc(O + R / 2, N - _ - 7, 1.6, 0, Math.PI * 2);
            r.fill();
            if (R > 26) {
              etiquette(
                r,
                `${(D.length / 30).toFixed(1).replace(".", ",")} s`,
                O + R / 2,
                N - _ - 17,
                6.5,
                `rgba(214,230,210,${0.24 + D.depth * 0.3})`,
                "center",
                0.7,
              );
            }
          }
        });
        poussiereGraine(23, 90, b, h).forEach((D, O) => {
          const R = 0.1 + Math.sin(p * 0.5 + O) * 0.1;
          r.fillStyle = `rgba(186, 214, 184, ${R * (v.silence ? 1.5 : 0.55)})`;
          r.beginPath();
          r.arc(D.x, D.y, D.r * 0.8, 0, Math.PI * 2);
          r.fill();
        });
        const M = s ? l / s : 0;
        etiquette(r, "la matière", o, E - 26, 8, "rgba(214,224,206,0.3)");
        etiquette(r, "les pauses", g, E - 26, 8, hexVersRgba(COULEURS.mint, 0.55), "right");
        etiquette(
          r,
          `${i.length} pause${i.length > 1 ? "s" : ""} · ${Math.round(M * 100)} % du temps tenu`,
          o,
          N + 18,
          8,
          "rgba(214,226,208,0.34)",
        );
        etiquette(
          r,
          i.length
            ? `la plus longue : ${(Math.max(...i.map((D) => D.length)) / 30).toFixed(1).replace(".", ",")} s`
            : "aucune pause dans la mémoire",
          g,
          N + 18,
          8,
          "rgba(214,226,208,0.28)",
          "right",
        );
        etiquette(
          r,
          "un silence court est une respiration · un long est une phrase",
          b / 2,
          N + 40,
          7.5,
          "rgba(214,226,208,0.2)",
          "center",
          1.2,
        );
        if (v.silence) {
          repereCentral(r, b, h, p, 0.85);
        }
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  function creerVarianteLargeur() {
    let i = [];
    let f = 0;
    let l = 0;
    let s = 1;
    let m = 0;
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, frame: p, time: A, history: u, intensity: c } = r;
        fondSombre(b, h, v, {
          warm: 0.022,
          cool: 0.058,
        });
        const o = Math.min(0.05, m ? A - m : 0.016);
        m = A;
        const g = h / 2;
        const y = v * 0.42;
        const E = Math.min(h, v) * 0.27;
        const N = p.rms;
        const L = borner((p.rmsL + p.rmsR) * 0.62 + N * 0.5);
        const M = borner(p.width * 1.15 + Math.abs(p.rmsL - p.rmsR) * 0.6);
        f = melanger(f, L, 1 - Math.exp(-o * 4.5));
        l = melanger(l, M, 1 - Math.exp(-o * 2.2));
        s = melanger(s, borner(p.correlation, -1, 1), 1 - Math.exp(-o * 2.4));
        const D = E * (0.24 + f * 0.72);
        const O = E * (0.42 + l * 0.98);
        const R = b.createRadialGradient(g, y, 0, g, y, D);
        R.addColorStop(0, `rgba(246, 231, 206, ${0.34 + c * 0.24})`);
        R.addColorStop(0.42, `rgba(226, 176, 118, ${0.16 + f * 0.16})`);
        R.addColorStop(1, "rgba(180,130,90,0)");
        b.fillStyle = R;
        b.beginPath();
        b.arc(g, y, D, 0, Math.PI * 2);
        b.fill();
        const _ = 7;
        for (let S = 1; S <= _; S++) {
          const U = S / _;
          const k = O * (0.22 + U * 0.86);
          const G = 0.22 + U * 0.42 + l * 0.18;
          const X = A * (0.06 + U * 0.05) * (1 + M * 1.4) + S * 0.7;
          b.beginPath();
          b.strokeStyle = hexVersRgba(
            S % 2 ? COULEURS.sky : COULEURS.mint,
            (0.06 + l * 0.22) * (1 - U * 0.5) * (0.6 + c * 0.5),
          );
          b.lineWidth = 0.85;
          for (let H = 0; H <= 64; H++) {
            const Y = (H / 64) * Math.PI * 2;
            const K = 1 + Math.sin(Y * 3 + X) * 0.05 * (1 + l);
            const Z = g + Math.cos(Y + X) * k * K;
            const J = y + Math.sin(Y + X) * k * K * G;
            if (H === 0) {
              b.moveTo(Z, J);
            } else {
              b.lineTo(Z, J);
            }
          }
          b.stroke();
        }
        if (i.length < 220) {
          for (let S = i.length; S < 220; S++) {
            i.push({
              angle: Math.random() * Math.PI * 2,
              radius: 0.3 + Math.random() * 0.9,
              speed: 0.12 + Math.random() * 0.42,
              size: 0.5 + Math.random() * 1.5,
              side: Math.random() > 0.5 ? 1 : -1,
              offset: Math.random() * Math.PI * 2,
            });
          }
        }
        i.forEach((S, U) => {
          const k = S.angle + A * S.speed * (0.4 + l) * S.side;
          const G = O * S.radius * (0.5 + M * 0.7);
          const X = g + Math.cos(k) * G;
          const H = y + Math.sin(k) * G * (0.36 + Math.abs(s) * 0.42);
          const Y = (0.1 + M * 0.4) * (U % 3 === 0 ? 1.25 : 0.7) * (0.5 + c * 0.6);
          b.fillStyle = hexVersRgba(S.side > 0 ? COULEURS.sky : COULEURS.mint, Y * 0.55);
          b.beginPath();
          b.arc(X, H, S.size * (0.7 + M), 0, Math.PI * 2);
          b.fill();
        });
        const P = D * 1.5;
        const B = b.createLinearGradient(0, y - P, 0, y + P);
        B.addColorStop(0, "rgba(226,232,214,0)");
        B.addColorStop(0.5, `rgba(226,232,214,${0.1 + f * 0.28})`);
        B.addColorStop(1, "rgba(226,232,214,0)");
        b.fillStyle = B;
        b.fillRect(g - 0.5, y - P, 1, P * 2);
        const W = v * 0.655;
        const j = Math.min(h * 0.52, 420);
        const F = (h - j) / 2;
        b.fillStyle = "rgba(216,226,210,0.1)";
        rectangleArrondi(b, F, W, j, 2, 1);
        b.fill();
        const q = F + j / 2;
        const w = F + ((s + 1) / 2) * j;
        b.strokeStyle = hexVersRgba(COULEURS.sand, 0.75);
        b.lineWidth = 1.2;
        b.beginPath();
        b.moveTo(q, W - 7);
        b.lineTo(w, W - 7);
        b.stroke();
        b.beginPath();
        b.fillStyle = hexVersRgba(COULEURS.sand, 0.85);
        b.arc(w, W - 7, 2.4, 0, Math.PI * 2);
        b.fill();
        etiquette(b, "deux canaux contraires", F, W + 13, 7, "rgba(214,224,208,0.28)");
        etiquette(b, "deux canaux identiques", F + j, W + 13, 7, "rgba(214,224,208,0.28)", "right");
        etiquette(b, "le noyau est ce qui est partagé", g, W - 22, 7, "rgba(214,224,208,0.3)", "center", 1.1);
        const C = Math.abs(s - 1) < 0.035 && M < 0.02;
        etiquette(
          b,
          C
            ? "source mono : aucun volume secondaire"
            : `largeur ${Math.round(borner(p.width) * 100)} % · corrélation ${s >= 0 ? "+" : ""}${s.toFixed(2)}`,
          h * 0.065,
          v * 0.125,
          9,
          C ? hexVersRgba(COULEURS.sand, 0.72) : "rgba(222,230,212,0.5)",
        );
        etiquette(
          b,
          "écart L − R autour d’un centre commun",
          h * 0.935,
          v * 0.125,
          7.5,
          "rgba(214,224,208,0.28)",
          "right",
        );
        if (p.silence) {
          repereCentral(b, h, v, A, 0.5);
        }
        reperesDeCoin(b, h, v, 16);
      },
    };
  }
  function creerVarianteGrain() {
    const i = [];
    let f = 0;
    let l = 0;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, history: A, intensity: u } = m;
        fondSombre(r, b, h, {
          warm: 0.062,
          cool: 0.022,
        });
        const c = Math.min(0.05, f ? p - f : 0.016);
        f = p;
        const o = (((A.head - 1) % A.max) + A.max) % A.max;
        const g = (((A.head - 2) % A.max) + A.max) % A.max;
        const y = borner(Math.abs(A.flatness[o] - A.flatness[g]) * 6 + (A.flux[o] ?? 0) * 1.6 + v.flatness * 0.8);
        const E = borner(v.pitchConfidence * 1.4 + (1 - borner(v.flatness * 3)) * 0.5);
        l = melanger(l, y, 1 - Math.exp(-c * 3));
        s = melanger(s, E, 1 - Math.exp(-c * 2.2));
        const N = v.flatness > 0.3 ? "poussière" : s > 0.55 ? "fibre" : l > 0.42 ? "strie" : "cristal";
        const L = 120 + Math.round(borner(v.rms * 4) * 190);
        for (let O = i.length; O < L; O++) {
          i.push({
            x: Math.random() * b,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 12,
            vy: (Math.random() - 0.5) * 12,
            size: 0.5 + Math.random() * 2,
            stretch: 1,
            angle: 0,
            life: 1,
            color: Math.random() > 0.72 ? COULEURS.mint : Math.random() > 0.5 ? COULEURS.sand : COULEURS.ember,
          });
        }
        if (i.length > L) {
          i.length = L;
        }
        const M = 0.22 + u * 0.4;
        i.forEach((O, R) => {
          const _ = Math.sin(O.x * 0.0038 + p * 0.19) * 1.6 + Math.cos(O.y * 0.0042 - p * 0.13) * 1.6;
          const P = (v.silence ? 3 : 8 + v.rms * 70) * (0.5 + l * 0.9);
          O.vx = melanger(O.vx, Math.cos(_) * P, 0.035);
          O.vy = melanger(O.vy, Math.sin(_) * P * 0.72, 0.035);
          O.x += O.vx * c * 2.4;
          O.y += O.vy * c * 2.4;
          if (O.x < -12) {
            O.x = b + 12;
          }
          if (O.x > b + 12) {
            O.x = -12;
          }
          if (O.y < -12) {
            O.y = h + 12;
          }
          if (O.y > h + 12) {
            O.y = -12;
          }
          O.angle = Math.atan2(O.vy, O.vx);
          O.stretch = melanger(O.stretch, 1 + s * 5.2, 0.03);
          const B = O.size * (0.7 + l * 1.3) * (0.6 + v.rms * 1.8);
          const W = (v.silence ? 0.08 : 0.16 + v.rms * 0.5) * M * 1.7;
          r.save();
          r.translate(O.x, O.y);
          r.rotate(O.angle);
          r.fillStyle = hexVersRgba(O.color, W);
          r.beginPath();
          r.ellipse(0, 0, B * O.stretch, B * (1.15 - l * 0.45), 0, 0, Math.PI * 2);
          r.fill();
          if (R % 7 === 0 && !v.silence) {
            r.strokeStyle = hexVersRgba(O.color, W * 0.32);
            r.lineWidth = 0.55;
            r.beginPath();
            r.moveTo(-B * O.stretch * 2.4, 0);
            r.lineTo(B * O.stretch * 2.4, 0);
            r.stroke();
          }
          r.restore();
        });
        const D = l > 0.36 ? (l - 0.36) * 1.6 : 0;
        if (D > 0) {
          r.save();
          r.globalAlpha = D * 0.055 * u;
          const O = h * 0.16;
          const R = h * 0.5;
          for (let _ = 0; _ < 18; _++) {
            const P = O + (((_ / 18) * R + ((p * 18) % (R / 18))) % R);
            r.fillStyle = _ % 3 === 0 ? COULEURS.ember : COULEURS.sand;
            r.fillRect(b * 0.065, P, b * 0.87, 1);
          }
          r.restore();
        }
        etiquette(r, `matière : ${N}`, b * 0.065, h * 0.125, 10, "rgba(233,232,216,0.62)", "left", 1.4, 500);
        etiquette(
          r,
          `rugosité ${Math.round(l * 100)} % · linéarité ${Math.round(s * 100)} % · ${i.length} grains`,
          b * 0.065,
          h * 0.125 + 16,
          7.5,
          "rgba(215,222,204,0.32)",
        );
        etiquette(
          r,
          "une pluie est une poussière continue",
          b * 0.935,
          h * 0.125,
          7.5,
          "rgba(214,224,208,0.26)",
          "right",
        );
        etiquette(
          r,
          "une note tenue étire ses grains en fibres",
          b * 0.935,
          h * 0.125 + 14,
          7.5,
          "rgba(214,224,208,0.26)",
          "right",
        );
        if (v.silence) {
          repereCentral(r, b, h, p, 0.4);
        }
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  function creerVarianteEtats() {
    let i = [];
    let f = null;
    let l = null;
    const s = [];
    let m = -10;
    let r = 0;
    const b = (h) => {
      const [v, p, A, u, c] = h;
      if (c < 0.12) {
        return "silence";
      } else if (p > 0.36) {
        return "bruit continu";
      } else if (A > 0.46) {
        return "corps grave";
      } else if (v > 0.52 && u > 0.3) {
        return "surface claire";
      } else if (v > 0.34) {
        return "matière présente";
      } else {
        return "nappe sourde";
      }
    };
    return {
      draw(h) {
        const { ctx: v, w: p, h: A, frame: u, time: c, history: o, intensity: g } = h;
        fondSombre(v, p, A, {
          warm: 0.03,
          cool: 0.052,
        });
        if (o.count > 4 && c - m > 0.22) {
          m = c;
          const L = (((o.head - 1) % o.max) + o.max) % o.max;
          const M = [o.centroid[L], o.flatness[L], o.low[L], o.high[L], niveauHistorique(o)];
          let D = null;
          let O = Infinity;
          i.forEach((_) => {
            let P = 0;
            for (let W = 0; W < M.length; W++) {
              P += (_.vector[W] - M[W]) ** 2;
            }
            const B = Math.sqrt(P / M.length);
            if (B < O) {
              O = B;
              D = _;
            }
          });
          const R = M[4];
          if (O > 0.115 && i.length < 8) {
            const _ = i.length;
            const P = {
              id: _,
              x: p / 2 + Math.cos(-Math.PI / 2 + _ * 0.92) * Math.min(p, A) * 0.3,
              y: A / 2 + Math.sin(-Math.PI / 2 + _ * 0.92) * Math.min(p, A) * 0.3,
              visits: 1,
              dwell: 0.2,
              lastSeen: c,
              color: R < 0.14 ? "#8d9a8b" : M[1] > 0.32 ? COULEURS.sky : M[2] > 0.42 ? COULEURS.ember : COULEURS.mint,
              label: b(M),
              vector: M,
              born: c,
            };
            i.push(P);
            if (f && f.id !== P.id) {
              s.push({
                from: f.id,
                to: P.id,
                count: 1,
              });
              l = f;
            }
            f = P;
          } else if (D) {
            const _ = D;
            _.dwell += 0.22;
            _.lastSeen = c;
            for (let P = 0; P < M.length; P++) {
              _.vector[P] = melanger(_.vector[P], M[P], 0.08);
            }
            if (!f || f.id !== _.id) {
              if (f) {
                const P = s.find((B) => B.from === f.id && B.to === _.id);
                if (P) {
                  P.count++;
                } else {
                  s.push({
                    from: f.id,
                    to: _.id,
                    count: 1,
                  });
                }
                if (_.visits > 0 && c - _.lastSeen < 4) {
                  r++;
                }
                l = f;
              }
              _.visits++;
              f = _;
            }
          }
        }
        const y = p / 2;
        const E = A * 0.42;
        const N = Math.min(p, A) * 0.25;
        s.forEach((L) => {
          const M = i.find((P) => P.id === L.from);
          const D = i.find((P) => P.id === L.to);
          if (!M || !D) {
            return;
          }
          const O = borner(L.count / 8);
          v.beginPath();
          v.strokeStyle = hexVersRgba(COULEURS.sand, 0.05 + O * 0.22 * g);
          v.lineWidth = 0.6 + O * 1.1;
          v.moveTo(M.x, M.y);
          const R = (M.x + D.x) / 2 + (y - (M.x + D.x) / 2) * 0.45;
          const _ = (M.y + D.y) / 2 + (E - (M.y + D.y) / 2) * 0.45;
          v.quadraticCurveTo(R, _, D.x, D.y);
          v.stroke();
        });
        v.strokeStyle = "rgba(212,222,206,0.07)";
        v.lineWidth = 0.8;
        v.beginPath();
        v.arc(y, E, N, 0, Math.PI * 2);
        v.stroke();
        i.forEach((L) => {
          const M = L.label === "silence";
          const D = f && f.id === L.id;
          const O = borner((c - L.lastSeen) / 9);
          const R = 10 + borner(L.dwell / 22) * 26;
          const _ = D ? 0.72 : (1 - O * 0.7) * 0.22;
          const P = v.createRadialGradient(L.x, L.y, 0, L.x, L.y, R * 2.4);
          P.addColorStop(0, hexVersRgba(L.color, _ * (M ? 0.32 : 0.5)));
          P.addColorStop(1, hexVersRgba(L.color, 0));
          v.fillStyle = P;
          v.beginPath();
          v.arc(L.x, L.y, R * 2.4, 0, Math.PI * 2);
          v.fill();
          v.beginPath();
          v.fillStyle = hexVersRgba(L.color, D ? 0.85 : 0.4);
          v.arc(L.x, L.y, 3.2 + borner(L.dwell / 30) * 4, 0, Math.PI * 2);
          v.fill();
          if (D) {
            v.beginPath();
            v.strokeStyle = hexVersRgba(COULEURS.bone, 0.5);
            v.lineWidth = 1;
            v.arc(L.x, L.y, R * (0.9 + Math.sin(c * 2) * 0.1), 0, Math.PI * 2);
            v.stroke();
          }
          etiquette(v, L.label, L.x, L.y + R + 12, 7, `rgba(222,228,210,${D ? 0.62 : 0.26})`, "center", 0.9);
          if (L.visits > 1) {
            etiquette(v, `×${L.visits}`, L.x, L.y - R - 11, 6.5, "rgba(214,222,204,0.3)", "center", 0.6);
          }
        });
        if (l && f && l.id !== f.id) {
          const L = l;
          const M = f;
          const D = borner((c - M.born) / 1.4);
          const O = melanger(L.x, M.x, sortieCubique(D));
          const R = melanger(L.y, M.y, sortieCubique(D));
          v.beginPath();
          v.fillStyle = hexVersRgba(COULEURS.bone, (1 - D) * 0.7 + 0.2);
          v.arc(O, R, 2.6, 0, Math.PI * 2);
          v.fill();
        }
        etiquette(
          v,
          `${i.length} état${i.length > 1 ? "s" : ""} rencontré${i.length > 1 ? "s" : ""}`,
          p * 0.065,
          A * 0.125,
          10,
          "rgba(232,233,218,0.62)",
          "left",
          1.4,
          500,
        );
        etiquette(
          v,
          f ? `état courant : ${f.label}` : "l’écoute n’a encore rencontré aucun état",
          p * 0.065,
          A * 0.125 + 16,
          7.5,
          "rgba(215,222,204,0.32)",
        );
        etiquette(
          v,
          `retours à un état déjà entendu : ${r}`,
          p * 0.935,
          A * 0.125,
          7.5,
          hexVersRgba(COULEURS.sand, 0.5),
          "right",
        );
        etiquette(
          v,
          "un arc épais = un passage fréquent entre deux états",
          p * 0.935,
          A * 0.665,
          7.5,
          "rgba(214,224,208,0.25)",
          "right",
        );
        if (u.silence) {
          repereCentral(v, p, A, c, 0.35);
        }
        reperesDeCoin(v, p, A, 16);
      },
    };
  }
  function creerVarianteVitesses() {
    const i = {
      fast: [],
      mid: [],
      slow: [],
    };
    let f = 0;
    let l = 0;
    let s = 0;
    let m = 0;
    let r = -1;
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, history: c, intensity: o } = b;
        fondSombre(h, v, p, {
          warm: 0.03,
          cool: 0.045,
        });
        if (c.head !== r && c.count) {
          r = c.head;
          const L = niveauHistorique(c);
          i.fast.push(L);
          if (i.fast.length > 220) {
            i.fast.shift();
          }
          s += L;
          m++;
          f += L;
          l++;
          if (m >= 24) {
            i.mid.push(s / m);
            if (i.mid.length > 120) {
              i.mid.shift();
            }
            s = 0;
            m = 0;
          }
          if (l >= 320) {
            i.slow.push(f / l);
            if (i.slow.length > 90) {
              i.slow.shift();
            }
            f = 0;
            l = 0;
          }
        }
        const g = v * 0.075;
        const y = v * 0.925;
        const E = y - g;
        const N = [
          {
            title: "l’instant",
            scale: "40 ms",
            y: p * 0.26,
            height: p * 0.07,
            data: i.fast,
            color: COULEURS.ember,
            note: "la syllabe, le grain, le clic",
          },
          {
            title: "la phrase",
            scale: "800 ms",
            y: p * 0.44,
            height: p * 0.07,
            data: i.mid,
            color: COULEURS.sand,
            note: "le geste, la houle, l’intention",
          },
          {
            title: "le paysage",
            scale: "12 s",
            y: p * 0.62,
            height: p * 0.07,
            data: i.slow,
            color: COULEURS.mint,
            note: "la nappe qui traverse tout le reste",
          },
        ];
        N.forEach((L, M) => {
          const D = h.createLinearGradient(g, 0, y, 0);
          D.addColorStop(0, hexVersRgba(L.color, 0.02));
          D.addColorStop(1, hexVersRgba(L.color, 0.07));
          h.fillStyle = D;
          h.fillRect(g, L.y - L.height, E, L.height * 2);
          h.beginPath();
          const O = L.data;
          for (let R = 0; R < O.length; R++) {
            const _ = y - ((O.length - 1 - R) / Math.max(1, O.length - 1)) * E;
            const P = O[R] ** (M === 0 ? 1.3 : 1.1);
            const B = L.y - P * L.height * 1.85;
            if (R === 0) {
              h.moveTo(_, B);
            } else {
              h.lineTo(_, B);
            }
          }
          h.strokeStyle = hexVersRgba(L.color, 0.42 + o * 0.34);
          h.lineWidth = M === 0 ? 0.85 : 1.25;
          h.shadowColor = L.color;
          h.shadowBlur = o * 6;
          h.stroke();
          h.shadowBlur = 0;
          h.beginPath();
          for (let R = 0; R < O.length; R++) {
            const _ = y - ((O.length - 1 - R) / Math.max(1, O.length - 1)) * E;
            const P = L.y + O[R] * L.height * 0.7;
            if (R === 0) {
              h.moveTo(_, P);
            } else {
              h.lineTo(_, P);
            }
          }
          h.strokeStyle = hexVersRgba(L.color, 0.1);
          h.lineWidth = 0.7;
          h.stroke();
          h.strokeStyle = "rgba(216,224,206,0.13)";
          h.lineWidth = 1;
          h.beginPath();
          h.moveTo(g, L.y);
          h.lineTo(y, L.y);
          h.stroke();
          etiquette(h, L.title, g - 10, L.y - L.height - 13, 8, hexVersRgba(L.color, 0.6), "left", 1.2);
          etiquette(h, L.scale, y + 2, L.y - L.height - 13, 8, hexVersRgba(L.color, 0.45), "right", 1.2);
          etiquette(h, L.note, g + 96, L.y - L.height - 13, 7, "rgba(214,224,208,0.26)", "left", 0.8);
          h.beginPath();
          h.fillStyle = hexVersRgba(COULEURS.bone, 0.75);
          h.arc(y, L.y - (O[O.length - 1] ?? 0) * L.height * 1.85, 2.1, 0, Math.PI * 2);
          h.fill();
        });
        h.setLineDash([1, 5]);
        h.strokeStyle = "rgba(232,232,216,0.16)";
        h.lineWidth = 0.8;
        h.beginPath();
        h.moveTo(y, p * 0.17);
        h.lineTo(y, p * 0.71);
        h.stroke();
        h.setLineDash([]);
        for (let L = 0; L < 2; L++) {
          const M = N[L].y;
          const D = N[L + 1].y;
          h.strokeStyle = "rgba(232,232,216,0.1)";
          h.beginPath();
          h.moveTo(y - 26, M);
          h.bezierCurveTo(y - 70, M + 8, y - 70, D - 8, y - 26, D);
          h.stroke();
        }
        etiquette(
          h,
          "une seule écoute, trois vitesses",
          v / 2,
          p * 0.135,
          10,
          "rgba(232,233,218,0.6)",
          "center",
          1.8,
          500,
        );
        etiquette(
          h,
          "le haut est ce qui bouge vite · le bas est ce qui dure",
          v / 2,
          p * 0.135 + 16,
          7.5,
          "rgba(214,224,208,0.28)",
          "center",
          1,
        );
        if (A.silence) {
          repereCentral(h, v, p, u, 0.3);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }

  // Identifiant de la vision → fabrique. Les « b… » sont les variantes de la galerie.
  const USINES_OBSERVATOIRE = {
    meters: creerVuMetres,
    scope: creerOscilloscope,
    spectrum: creerSpectre,
    spectrogram: creerSpectrogramme,
    stereo: creerStereo,
    attente: creerAttente,
    vide: creerLeVide,
    largeur: creerLargeur,
    grain: creerGrain,
    etats: creerEtats,
    vitesses: creerVitesses,
    bmeters: creerVarianteVu,
    bscope: creerVarianteOscilloscope,
    bspectrum: creerVarianteSpectre,
    bspectrogram: creerVarianteSpectrogramme,
    bstereo: creerVarianteStereo,
    battente: creerVarianteAttente,
    bvide: creerVarianteVide,
    blargeur: creerVarianteLargeur,
    bgrain: creerVarianteGrain,
    bchangements: creerVarianteEtats,
    bvitesses: creerVarianteVitesses,
  };

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { USINES_OBSERVATOIRE });
})((window.Sillage = window.Sillage || {}));
