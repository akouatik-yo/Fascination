/* Sillage — visions « prodiges » : Voile boréal, Lissajous 3D, Encre, Mandala, Murmure, Éclairs, Sphère harmonique,
   Ondes, Julia, Spirale polaire, et les trois inventions de mémoire (Sédiment, Constellation, Rémanence) avec leurs variantes. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { borner } = interne;
  // depuis sillage-visions-commun.js
  const {
    COULEURS,
    DEUX_PI,
    etiquette,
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

  function chromaHistorique(i, f) {
    const l = indexHistorique(i, Math.min(f, Math.max(0, i.count - 1)));
    return i.chroma.subarray(l * 12, l * 12 + 12);
  }
  function creerSediment() {
    const i = [];
    let f = -1;
    let l = 0;
    const s = (m, r, b, h) => {
      if (i.length > 105) {
        i.shift();
      }
      i.push({
        x: m,
        y: r,
        vx: (Math.random() - 0.5) * 7,
        vy: -7 - Math.random() * 15 * b,
        life: 1,
        max: 2.2 + Math.random() * 3.8,
        size: 0.4 + Math.random() * 1.6,
        color: h,
      });
    };
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, history: A, intensity: u } = m;
        const c = Math.min(0.05, l ? p - l : 0.016);
        l = p;
        fondSombre(r, b, h, {
          warm: 0.04,
          cool: 0.035,
        });
        const o = Math.min(A.count, 220);
        const g = Math.max(1, Math.min(58, o));
        const y = h * 0.28;
        const E = h * 0.85;
        const N = b * 0.055;
        const L = b * 0.945;
        const M = L - N;
        r.strokeStyle = "rgba(205, 220, 203, 0.075)";
        r.lineWidth = 1;
        for (let O = 0; O < 5; O++) {
          const R = O / 4;
          const _ = melanger(y, E, R * R);
          const P = melanger(0.04, 1, R);
          r.beginPath();
          r.moveTo(b / 2 - (b * P) / 2, _);
          r.lineTo(b / 2 + (b * P) / 2, _);
          r.stroke();
        }
        r.beginPath();
        r.moveTo(b / 2, y);
        r.lineTo(N, E);
        r.moveTo(b / 2, y);
        r.lineTo(L, E);
        r.stroke();
        if (!o) {
          repereCentral(r, b, h, p);
          reperesDeCoin(r, b, h, 16);
          return;
        }
        const D = A.head;
        if (D !== f && ((f = D), v.onset > 0.12)) {
          for (let O = 0; O < 4 + Math.round(v.onset * 7); O++) {
            const R = N + Math.random() * M;
            s(
              R,
              E - Math.random() * h * 0.15,
              v.onset,
              v.centroid > 2600 ? presetCourant.colors[0] : presetCourant.colors[1],
            );
          }
        }
        for (let O = 0; O < g; O++) {
          const R = g === 1 ? 1 : O / (g - 1);
          const _ = Math.round((1 - R) * (o - 1));
          const P = 0.22 + R * 0.78;
          const B = melanger(y, E, R * R);
          const W = h * (0.045 + R * 0.15);
          const j = M * (0.25 + R * 0.75);
          const F = b / 2 - j / 2;
          let q = 0;
          const w = [];
          const C = Math.round(38 + presetCourant.density * 32);
          for (let X = 0; X < C; X++) {
            const H = Math.floor((X / (C - 1)) * 95);
            const Y = spectreHistorique(A, Math.max(0, _), H) ** 1.18;
            w.push(Y);
            q += Y;
          }
          q /= C;
          const S = Math.sin(p * 0.15 + R * 2.2) * b * 0.012 * (1 - R);
          const U =
            R > 0.83
              ? presetCourant.colors[0]
              : R > 0.55
                ? presetCourant.colors[1]
                : R > 0.28
                  ? presetCourant.colors[2]
                  : presetCourant.colors[0];
          const k = (0.08 + R * 0.68) * (0.72 + u * 0.28);
          r.beginPath();
          r.moveTo(F + S, B);
          for (let X = 0; X < C; X++) {
            const H = F + (X / (C - 1)) * j + S;
            const Y = w[X] ** 1.04;
            const K = B - Y * W * (0.55 + P * 0.55);
            r.lineTo(H, K);
          }
          r.lineTo(F + j + S, B);
          r.closePath();
          const G = r.createLinearGradient(0, B, 0, B - W);
          G.addColorStop(0, "rgba(8,12,10,0.18)");
          G.addColorStop(0.5, hexVersRgba(U, k * 0.16));
          G.addColorStop(1, hexVersRgba(U, k * 0.42));
          r.fillStyle = G;
          r.fill();
          r.beginPath();
          for (let X = 0; X < C; X++) {
            const H = F + (X / (C - 1)) * j + S;
            const Y = B - w[X] ** 1.04 * W * (0.55 + P * 0.55);
            if (X === 0) {
              r.moveTo(H, Y);
            } else {
              r.lineTo(H, Y);
            }
          }
          r.strokeStyle = hexVersRgba(U, k * (0.28 + q * 1.2));
          r.lineWidth = R > 0.9 ? 1.4 : 0.7;
          if (R > 0.93) {
            r.shadowColor = U;
            r.shadowBlur = u * 11;
          }
          r.stroke();
          r.shadowBlur = 0;
          if (R > 0.7) {
            for (let X = 7; X < C - 4; X += 11) {
              if (w[X] > w[X - 1] && w[X] > w[X + 1] && w[X] > 0.22) {
                const H = F + (X / (C - 1)) * j + S;
                const Y = B - w[X] ** 1.04 * W * (0.55 + P * 0.55);
                r.beginPath();
                r.fillStyle = hexVersRgba(U, R * 0.38 * u);
                r.arc(H, Y, 1.1 + w[X] * 1.5, 0, Math.PI * 2);
                r.fill();
              }
            }
          }
          if (R > 0.96) {
            r.fillStyle = "rgba(240,238,225,0.08)";
            r.fillRect(F, B, j, 1);
          }
        }
        if (v.silence) {
          for (let O = 0; O < 2; O++) {
            if (Math.random() > 0.45) {
              s(N + Math.random() * M, E - Math.random() * h * 0.1, 0.15, presetCourant.colors[2]);
            }
          }
        }
        for (let O = i.length - 1; O >= 0; O--) {
          const R = i[O];
          R.life -= c / R.max;
          if (R.life <= 0) {
            i.splice(O, 1);
            continue;
          }
          R.x += R.vx * c;
          R.y += R.vy * c;
          R.vy += c * (v.silence ? 10 : 1.4);
          r.beginPath();
          r.fillStyle = hexVersRgba(R.color, R.life * 0.34);
          r.arc(R.x, R.y, R.size * (0.7 + R.life * 0.5), 0, Math.PI * 2);
          r.fill();
        }
        etiquette(r, "passé", N, y - 17, 8, "rgba(215,225,210,0.3)");
        etiquette(r, "présent", L, y - 17, 8, hexVersRgba(presetCourant.colors[1], 0.64), "right");
        etiquette(r, "le silence aplatit les crêtes", N, h - 18, 8, "rgba(220,226,211,0.31)");
        etiquette(r, `${(o / 30).toFixed(1)} s de mémoire`, L, h - 18, 8, "rgba(220,226,211,0.31)", "right");
        etiquette(r, "fréquence grave", N, h * 0.17 + 42, 7, "rgba(215,225,210,0.25)");
        etiquette(r, "aigu", L, h * 0.17 + 42, 7, "rgba(215,225,210,0.25)", "right");
        if (v.silence && o) {
          repereCentral(r, b, h, p, 0.25);
        }
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  function creerConstellation() {
    let i = [];
    let f = false;
    let l = -1;
    let s = 0;
    let m = 0;
    const r = (b, h) => {
      const { history: v } = b;
      const p = indexHistorique(v, h);
      const A = borner(v.centroid[p] ?? 0);
      const u = borner(v.flatness[p] ?? 0);
      const c = v.low[p] ?? 0;
      const o = v.mid[p] ?? 0;
      const g = v.high[p] ?? 0;
      const y = v.width[p] ?? 0;
      const E = v.pitch[p] ?? 0;
      const N = chromaHistorique(v, h);
      let L = 0;
      for (let _ = 0; _ < 12; _++) {
        if (N[_] > N[L]) {
          L = _;
        }
      }
      const M = -Math.PI / 2 + u * Math.PI * 1.2 + (o - c) * 0.96 + y * 0.42 + Math.sin((L / 12) * Math.PI * 2) * 0.24;
      const D = 0.16 + Math.sqrt(A) * 0.77 + (1 - borner(niveauHistorique(v, h))) * 0.035;
      const O = (Math.sin((E + 1) * 1.77) + Math.cos((g + 0.1) * 13)) * 0.026;
      const R = borner(niveauHistorique(v, h));
      return {
        nx: Math.cos(M) * (D + O) * 0.94,
        ny: Math.sin(M) * (D + O) * 0.86,
        energy: R,
        color:
          u > 0.24
            ? presetCourant.colors[3]
            : A > 0.47
              ? presetCourant.colors[0]
              : E > 0
                ? presetCourant.colors[2]
                : presetCourant.colors[1],
        size: 0.8 + R * 2.6,
        brightness: 0.18 + R * 0.8,
      };
    };
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, history: c, intensity: o } = b;
        const g = Math.min(0.08, m ? u - m : 0.016);
        m = u;
        fondSombre(h, v, p, {
          warm: 0.032,
          cool: 0.06,
        });
        const y = v / 2;
        const E = p * 0.48;
        const N = Math.min(v * 0.38, p * 0.41);
        poussiereGraine(71, Math.round(36 + presetCourant.density * 80), v, p).forEach((R) => {
          h.fillStyle = `rgba(224, 230, 214, ${R.a * 0.55})`;
          h.beginPath();
          h.arc(R.x, R.y, R.r, 0, Math.PI * 2);
          h.fill();
        });
        h.strokeStyle = "rgba(210,224,207,0.085)";
        h.lineWidth = 0.8;
        for (let R = 1; R <= 4; R++) {
          h.beginPath();
          h.arc(y, E, (N * R) / 4, 0, Math.PI * 2);
          h.stroke();
        }
        for (let R = 0; R < 8; R++) {
          const _ = (R / 8) * Math.PI * 2;
          h.beginPath();
          h.moveTo(y + Math.cos(_) * N * 0.1, E + Math.sin(_) * N * 0.1);
          h.lineTo(y + Math.cos(_) * N, E + Math.sin(_) * N);
          h.stroke();
        }
        if (c.count && !f) {
          f = true;
          const R = Math.min(c.count, 260);
          for (let _ = R - 1; _ >= 0; _ -= 2) {
            const B = {
              ...r(b, _),
              born: u - (_ / 30) * 0.32,
            };
            i.push(B);
          }
          if (i.length > 300) {
            i = i.slice(-300);
          }
          l = c.head;
        } else if (c.head !== l) {
          l = c.head;
          const R = r(b, 0);
          i.push({
            ...R,
            born: u,
          });
          if (i.length > 300) {
            i.shift();
          }
        }
        const M = (R) => ({
          x: y + R.nx * N,
          y: E + R.ny * N,
        });
        s = 0;
        const D = [];
        for (let R = Math.max(0, i.length - 16); R < i.length; R++) {
          const _ = i[R];
          for (let P = 0; P < R - 8; P++) {
            const B = i[P];
            const W = _.nx - B.nx;
            const j = _.ny - B.ny;
            const F = Math.hypot(W, j);
            if (F < 0.085) {
              const q = M(_);
              const w = M(B);
              D.push({
                x1: q.x,
                y1: q.y,
                x2: w.x,
                y2: w.y,
                a: (1 - F / 0.085) * 0.3,
              });
              s++;
            }
            if (s > 90) {
              break;
            }
          }
          if (s > 90) {
            break;
          }
        }
        D.forEach((R) => {
          const _ = h.createLinearGradient(R.x1, R.y1, R.x2, R.y2);
          _.addColorStop(0, hexVersRgba(presetCourant.colors[0], 0.03));
          _.addColorStop(0.5, hexVersRgba(presetCourant.colors[0], R.a));
          _.addColorStop(1, hexVersRgba(presetCourant.colors[2], 0.04));
          h.strokeStyle = _;
          h.lineWidth = 0.65;
          h.beginPath();
          h.moveTo(R.x1, R.y1);
          h.quadraticCurveTo((R.x1 + R.x2) / 2 + 8, (R.y1 + R.y2) / 2 - 8, R.x2, R.y2);
          h.stroke();
        });
        h.beginPath();
        for (let R = Math.max(0, i.length - 110); R < i.length; R++) {
          const _ = M(i[R]);
          if (R === Math.max(0, i.length - 110)) {
            h.moveTo(_.x, _.y);
          } else {
            h.lineTo(_.x, _.y);
          }
        }
        h.strokeStyle = "rgba(213, 190, 152, 0.09)";
        h.lineWidth = 0.8;
        h.stroke();
        i.forEach((R, _) => {
          const P = M(R);
          const B = borner(1 - (_ / Math.max(1, i.length)) * 0.75);
          const W = 0.8 + Math.sin(u * 1.7 + _ * 0.6) * 0.2;
          h.beginPath();
          h.fillStyle = hexVersRgba(R.color, R.brightness * 0.32 * B);
          h.arc(P.x, P.y, R.size * 2.8 * W, 0, Math.PI * 2);
          h.fill();
          h.beginPath();
          h.fillStyle = hexVersRgba(R.color, Math.min(0.85, R.brightness * 0.9));
          h.arc(P.x, P.y, R.size, 0, Math.PI * 2);
          h.fill();
        });
        const O = i[i.length - 1];
        if (O) {
          const R = M(O);
          const _ = 15 + A.rms * 90;
          const P = h.createRadialGradient(R.x, R.y, 1, R.x, R.y, _);
          P.addColorStop(0, hexVersRgba(O.color, 0.22));
          P.addColorStop(1, hexVersRgba(O.color, 0));
          h.fillStyle = P;
          h.beginPath();
          h.arc(R.x, R.y, _, 0, Math.PI * 2);
          h.fill();
          h.strokeStyle = hexVersRgba(O.color, 0.65);
          h.lineWidth = 0.9;
          h.beginPath();
          h.arc(R.x, R.y, 5.5 + Math.sin(u * 2) * 1.3, 0, Math.PI * 2);
          h.stroke();
          h.fillStyle = presetCourant.colors[0];
          h.beginPath();
          h.arc(R.x, R.y, 1.5, 0, Math.PI * 2);
          h.fill();
        }
        etiquette(h, "matière mate", y, E - N - 17, 8, "rgba(218,225,211,0.29)", "center");
        etiquette(h, "matière scintillante", y, E + N + 17, 8, "rgba(218,225,211,0.29)", "center");
        etiquette(h, "grave", y - N - 10, E, 7, "rgba(218,225,211,0.25)", "right");
        etiquette(h, "clair", y + N + 10, E, 7, "rgba(218,225,211,0.25)");
        etiquette(
          h,
          `${s} rapprochement${s > 1 ? "s" : ""} timbral${s > 1 ? "aux" : ""}`,
          v * 0.055,
          p - 19,
          8,
          hexVersRgba(presetCourant.colors[0], 0.55),
        );
        etiquette(h, "carte locale des timbres", v * 0.945, p - 19, 8, "rgba(220,227,212,0.3)", "right");
        if (g > 0 && i.length) {
          i[i.length - 1].brightness = Math.min(1, i[i.length - 1].brightness + g * 0.12);
        }
        if (A.silence) {
          repereCentral(h, v, p, u, 0.28);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }
  function creerRemanence() {
    let i = [];
    let f = [];
    let l = 0;
    let s = -10;
    let m = false;
    const r = (b, h) => {
      const { frame: v, time: p, w: A, h: u } = b;
      const c = borner(v.rms * 2.4);
      const o = h
        ? v.centroid > 2200
          ? presetCourant.colors[0]
          : presetCourant.colors[1]
        : v.centroid > 2800
          ? presetCourant.colors[0]
          : presetCourant.colors[2];
      i.push({
        born: p,
        life: h ? 1.6 + (1 - v.flatness) * 2.4 : 3.6 + (1 - v.flatness) * 3,
        strength: borner((h ? 0.45 + v.onset * 0.8 : 0.2 + c * 0.55) * (0.6 + b.intensity * 0.5)),
        petals:
          3 +
          Math.round(borner(v.pitch ? v.pitch / 240 : v.centroid / 1800, 0, 6)) +
          Math.round(presetCourant.mode % 3),
        warp: 2 + v.flatness * 13,
        color: o,
        x: A / 2 + (Math.random() - 0.5) * A * 0.045,
        y: u / 2 + (Math.random() - 0.5) * u * 0.04,
        sharp: h,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.35,
      });
      if (i.length > 20) {
        i.shift();
      }
    };
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, intensity: c } = b;
        const o = Math.max(0, Math.min(0.1, l ? u - l : 0.016));
        l = u;
        fondSombre(h, v, p, {
          warm: 0.065,
          cool: 0.028,
        });
        if (!m) {
          m = true;
          if (!A.silence) {
            r(b, false);
          }
        }
        if (A.onset > 0.07 && u - s > 0.075) {
          r(b, true);
          s = u;
          for (let _ = 0; _ < 7; _++) {
            f.push({
              x: v / 2,
              y: p / 2,
              vx: (Math.random() - 0.5) * 65,
              vy: (Math.random() - 0.5) * 65,
              life: 0.6 + Math.random() * 0.7,
              color: A.centroid > 2600 ? presetCourant.colors[0] : presetCourant.colors[1],
            });
          }
        } else if (!A.silence && A.rms > 0.01 && u - s > 1.15 && A.flatness < 0.32) {
          r(b, false);
          s = u;
        }
        const g = v / 2;
        const y = p * 0.5;
        const E = Math.min(v, p) * 0.47;
        const N = borner((1 - A.flatness) * 0.72 + A.pitchConfidence * 0.4);
        const L = A.rms * 0.8;
        const M = E * (0.15 + L + (1 - N) * 0.04);
        const D = h.createRadialGradient(g, y, 0, g, y, M);
        D.addColorStop(
          0,
          hexVersRgba(A.flatness > 0.3 ? presetCourant.colors[0] : presetCourant.colors[1], 0.16 + c * 0.11),
        );
        D.addColorStop(0.38, hexVersRgba(presetCourant.colors[2], 0.05));
        D.addColorStop(1, "rgba(0,0,0,0)");
        h.fillStyle = D;
        h.fillRect(0, 0, v, p);
        const O = 24;
        for (let _ = 0; _ < O; _++) {
          const P = (_ / O) * Math.PI * 2 + u * 0.03;
          const B = E * (0.28 + A.rms * 0.8) * (0.5 + Math.abs(Math.sin(_ * 1.9)) * 0.5);
          const W = (0.035 + N * 0.055) * (0.45 + Math.abs(Math.sin(_ * 2.3 + u)) * 0.55);
          h.strokeStyle = hexVersRgba(_ % 3 === 0 ? presetCourant.colors[0] : presetCourant.colors[2], W);
          h.lineWidth = 0.6;
          h.beginPath();
          h.moveTo(g + Math.cos(P) * M * 0.25, y + Math.sin(P) * M * 0.25);
          h.lineTo(g + Math.cos(P) * B, y + Math.sin(P) * B);
          h.stroke();
        }
        for (let _ = i.length - 1; _ >= 0; _--) {
          const P = i[_];
          const B = u - P.born;
          const W = B / P.life;
          if (W >= 1) {
            i.splice(_, 1);
            continue;
          }
          const j = W < 0.62 ? sortieCubique(W / 0.62) : 1 - ((W - 0.62) / 0.38) * 0.2;
          const F = E * (0.08 + j * (0.42 + P.strength * 0.55));
          const q = (1 - W) ** (P.sharp ? 1.05 : 1.8);
          const w = P.warp * (0.35 + N * 0.8);
          const C = q * P.strength * (0.48 + c * 0.32);
          const S = Math.round(90 + presetCourant.texture * 110);
          h.beginPath();
          for (let U = 0; U <= S; U++) {
            const k = (U / S) * Math.PI * 2;
            const G =
              Math.sin(k * P.petals + P.phase + B * P.spin) * w * (0.36 + W * 0.9) +
              Math.cos(k * 3 + P.phase - B * 0.4) * w * 0.3;
            const X = P.x + Math.cos(k) * (F + G);
            const H = P.y + Math.sin(k) * (F + G * 0.78);
            if (U === 0) {
              h.moveTo(X, H);
            } else {
              h.lineTo(X, H);
            }
          }
          h.closePath();
          h.strokeStyle = hexVersRgba(P.color, C);
          h.lineWidth = (P.sharp ? 1.2 : 0.75) + (1 - W) * 0.9;
          h.shadowColor = P.color;
          h.shadowBlur = (P.sharp ? 16 : 9) * q * c;
          h.stroke();
          h.shadowBlur = 0;
          if (P.sharp && W < 0.35) {
            h.strokeStyle = hexVersRgba(P.color, C * 0.17);
            h.lineWidth = 5 + W * 8;
            h.stroke();
          }
          if (W > 0.55) {
            const U = (W - 0.55) / 0.45;
            h.beginPath();
            for (let k = 0; k <= S; k += 2) {
              const G = (k / S) * Math.PI * 2;
              const X = F * (1 - U * 0.24);
              const H = Math.sin(G * P.petals + P.phase + B * P.spin) * w * 0.25;
              const Y = P.x + Math.cos(G) * (X + H);
              const K = P.y + Math.sin(G) * (X + H * 0.78);
              if (k === 0) {
                h.moveTo(Y, K);
              } else {
                h.lineTo(Y, K);
              }
            }
            h.strokeStyle = hexVersRgba(presetCourant.colors[0], C * 0.1);
            h.lineWidth = 0.6;
            h.stroke();
          }
        }
        for (let _ = f.length - 1; _ >= 0; _--) {
          const P = f[_];
          P.life -= o * 1.15;
          if (P.life <= 0) {
            f.splice(_, 1);
            continue;
          }
          P.x += P.vx * o;
          P.y += P.vy * o;
          P.vx *= 0.985;
          P.vy = P.vy * 0.985 + o * 8;
          h.beginPath();
          h.fillStyle = hexVersRgba(P.color, P.life * 0.52);
          h.arc(P.x, P.y, 0.7 + P.life * 1.4, 0, Math.PI * 2);
          h.fill();
        }
        h.beginPath();
        h.strokeStyle = hexVersRgba(presetCourant.colors[0], 0.25 + A.rms * 0.32);
        h.lineWidth = 0.9;
        h.arc(g, y, 7 + A.rms * 23, 0, Math.PI * 2);
        h.stroke();
        const R = u * 0.25 + (A.pitch ? A.pitch * 0.002 : 0);
        h.beginPath();
        h.fillStyle = hexVersRgba(presetCourant.colors[0], 0.8);
        h.arc(g + Math.cos(R) * 10, y + Math.sin(R) * 10, 1.7, 0, Math.PI * 2);
        h.fill();
        if (A.pitch && A.pitchConfidence > 0.25) {
          etiquette(h, `${Math.round(A.pitch)} Hz`, g, y + 24, 7, "rgba(235,237,224,0.35)", "center", 0.8);
        }
        etiquette(h, "impact · lumière brève", v * 0.055, p - 20, 7, "rgba(230,234,220,0.27)");
        etiquette(h, "résonance · retrait lent", v * 0.945, p - 20, 7, "rgba(230,234,220,0.27)", "right");
        if (A.silence) {
          repereCentral(h, v, p, u, 0.62);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }
  function creerVarianteSediment() {
    const i = [];
    let f = -1;
    let l = 0;
    const s = (m, r, b, h) => {
      if (i.length > 105) {
        i.shift();
      }
      i.push({
        x: m,
        y: r,
        vx: (Math.random() - 0.5) * 7,
        vy: -7 - Math.random() * 15 * b,
        life: 1,
        max: 2.2 + Math.random() * 3.8,
        size: 0.4 + Math.random() * 1.6,
        color: h,
      });
    };
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, time: p, history: A, intensity: u } = m;
        const c = Math.min(0.05, l ? p - l : 0.016);
        l = p;
        fondSombre(r, b, h, {
          warm: 0.04,
          cool: 0.035,
        });
        const o = Math.min(A.count, 220);
        const g = Math.max(1, Math.min(58, o));
        const y = h * 0.28;
        const E = h * 0.85;
        const N = b * 0.055;
        const L = b * 0.945;
        const M = L - N;
        r.strokeStyle = "rgba(205, 220, 203, 0.075)";
        r.lineWidth = 1;
        for (let O = 0; O < 5; O++) {
          const R = O / 4;
          const _ = melanger(y, E, R * R);
          const P = melanger(0.04, 1, R);
          r.beginPath();
          r.moveTo(b / 2 - (b * P) / 2, _);
          r.lineTo(b / 2 + (b * P) / 2, _);
          r.stroke();
        }
        r.beginPath();
        r.moveTo(b / 2, y);
        r.lineTo(N, E);
        r.moveTo(b / 2, y);
        r.lineTo(L, E);
        r.stroke();
        if (!o) {
          repereCentral(r, b, h, p);
          reperesDeCoin(r, b, h, 16);
          return;
        }
        const D = A.head;
        if (D !== f && ((f = D), v.onset > 0.12)) {
          for (let O = 0; O < 4 + Math.round(v.onset * 7); O++) {
            const R = N + Math.random() * M;
            s(R, E - Math.random() * h * 0.15, v.onset, v.centroid > 2600 ? COULEURS.mint : COULEURS.ember);
          }
        }
        for (let O = 0; O < g; O++) {
          const R = g === 1 ? 1 : O / (g - 1);
          const _ = Math.round((1 - R) * (o - 1));
          const P = 0.22 + R * 0.78;
          const B = melanger(y, E, R * R);
          const W = h * (0.045 + R * 0.15);
          const j = M * (0.25 + R * 0.75);
          const F = b / 2 - j / 2;
          let q = 0;
          const w = [];
          const C = 58;
          for (let X = 0; X < C; X++) {
            const H = Math.floor((X / (C - 1)) * 63);
            const Y = spectreHistoriqueCourt(A, Math.max(0, _), H) ** 1.18;
            w.push(Y);
            q += Y;
          }
          q /= C;
          const S = Math.sin(p * 0.15 + R * 2.2) * b * 0.012 * (1 - R);
          const U = R > 0.83 ? COULEURS.bone : R > 0.55 ? COULEURS.ember : R > 0.28 ? COULEURS.sand : COULEURS.mint;
          const k = (0.08 + R * 0.68) * (0.72 + u * 0.28);
          r.beginPath();
          r.moveTo(F + S, B);
          for (let X = 0; X < C; X++) {
            const H = F + (X / (C - 1)) * j + S;
            const Y = w[X] ** 1.04;
            const K = B - Y * W * (0.55 + P * 0.55);
            r.lineTo(H, K);
          }
          r.lineTo(F + j + S, B);
          r.closePath();
          const G = r.createLinearGradient(0, B, 0, B - W);
          G.addColorStop(0, "rgba(8,12,10,0.18)");
          G.addColorStop(0.5, hexVersRgba(U, k * 0.16));
          G.addColorStop(1, hexVersRgba(U, k * 0.42));
          r.fillStyle = G;
          r.fill();
          r.beginPath();
          for (let X = 0; X < C; X++) {
            const H = F + (X / (C - 1)) * j + S;
            const Y = B - w[X] ** 1.04 * W * (0.55 + P * 0.55);
            if (X === 0) {
              r.moveTo(H, Y);
            } else {
              r.lineTo(H, Y);
            }
          }
          r.strokeStyle = hexVersRgba(U, k * (0.28 + q * 1.2));
          r.lineWidth = R > 0.9 ? 1.4 : 0.7;
          if (R > 0.93) {
            r.shadowColor = U;
            r.shadowBlur = u * 11;
          }
          r.stroke();
          r.shadowBlur = 0;
          if (R > 0.7) {
            for (let X = 7; X < C - 4; X += 11) {
              if (w[X] > w[X - 1] && w[X] > w[X + 1] && w[X] > 0.22) {
                const H = F + (X / (C - 1)) * j + S;
                const Y = B - w[X] ** 1.04 * W * (0.55 + P * 0.55);
                r.beginPath();
                r.fillStyle = hexVersRgba(U, R * 0.38 * u);
                r.arc(H, Y, 1.1 + w[X] * 1.5, 0, Math.PI * 2);
                r.fill();
              }
            }
          }
          if (R > 0.96) {
            r.fillStyle = "rgba(240,238,225,0.08)";
            r.fillRect(F, B, j, 1);
          }
        }
        if (v.silence) {
          for (let O = 0; O < 2; O++) {
            if (Math.random() > 0.45) {
              s(N + Math.random() * M, E - Math.random() * h * 0.1, 0.15, COULEURS.sand);
            }
          }
        }
        for (let O = i.length - 1; O >= 0; O--) {
          const R = i[O];
          R.life -= c / R.max;
          if (R.life <= 0) {
            i.splice(O, 1);
            continue;
          }
          R.x += R.vx * c;
          R.y += R.vy * c;
          R.vy += c * (v.silence ? 10 : 1.4);
          r.beginPath();
          r.fillStyle = hexVersRgba(R.color, R.life * 0.34);
          r.arc(R.x, R.y, R.size * (0.7 + R.life * 0.5), 0, Math.PI * 2);
          r.fill();
        }
        etiquette(r, "passé", N, y - 17, 8, "rgba(215,225,210,0.3)");
        etiquette(r, "présent", L, y - 17, 8, hexVersRgba(COULEURS.ember, 0.64), "right");
        etiquette(r, "le silence aplatit les crêtes", N, h - 18, 8, "rgba(220,226,211,0.31)");
        etiquette(r, `${(o / 30).toFixed(1)} s de mémoire`, L, h - 18, 8, "rgba(220,226,211,0.31)", "right");
        etiquette(r, "fréquence grave", N, h * 0.17 + 42, 7, "rgba(215,225,210,0.25)");
        etiquette(r, "aigu", L, h * 0.17 + 42, 7, "rgba(215,225,210,0.25)", "right");
        if (v.silence && o) {
          repereCentral(r, b, h, p, 0.25);
        }
        reperesDeCoin(r, b, h, 16);
      },
    };
  }
  function creerVarianteConstellation() {
    let i = [];
    let f = false;
    let l = -1;
    let s = 0;
    let m = 0;
    const r = (b, h) => {
      const { history: v } = b;
      const p = indexHistorique(v, h);
      const A = borner(v.centroid[p] ?? 0);
      const u = borner(v.flatness[p] ?? 0);
      const c = v.low[p] ?? 0;
      const o = v.mid[p] ?? 0;
      const g = v.high[p] ?? 0;
      const y = v.width[p] ?? 0;
      const E = v.pitch[p] ?? 0;
      const N = chromaHistorique(v, h);
      let L = 0;
      for (let _ = 0; _ < 12; _++) {
        if (N[_] > N[L]) {
          L = _;
        }
      }
      const M = -Math.PI / 2 + u * Math.PI * 1.2 + (o - c) * 0.96 + y * 0.42 + Math.sin((L / 12) * Math.PI * 2) * 0.24;
      const D = 0.16 + Math.sqrt(A) * 0.77 + (1 - borner(niveauHistorique(v, h))) * 0.035;
      const O = (Math.sin((E + 1) * 1.77) + Math.cos((g + 0.1) * 13)) * 0.026;
      const R = borner(niveauHistorique(v, h));
      return {
        nx: Math.cos(M) * (D + O) * 0.94,
        ny: Math.sin(M) * (D + O) * 0.86,
        energy: R,
        color: u > 0.24 ? COULEURS.sky : A > 0.47 ? COULEURS.mint : E > 0 ? COULEURS.sand : COULEURS.ember,
        size: 0.8 + R * 2.6,
        brightness: 0.18 + R * 0.8,
      };
    };
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, history: c, intensity: o } = b;
        const g = Math.min(0.08, m ? u - m : 0.016);
        m = u;
        fondSombre(h, v, p, {
          warm: 0.032,
          cool: 0.06,
        });
        const y = v / 2;
        const E = p * 0.48;
        const N = Math.min(v * 0.38, p * 0.41);
        poussiereGraine(71, 74, v, p).forEach((R) => {
          h.fillStyle = `rgba(224, 230, 214, ${R.a * 0.55})`;
          h.beginPath();
          h.arc(R.x, R.y, R.r, 0, Math.PI * 2);
          h.fill();
        });
        h.strokeStyle = "rgba(210,224,207,0.085)";
        h.lineWidth = 0.8;
        for (let R = 1; R <= 4; R++) {
          h.beginPath();
          h.arc(y, E, (N * R) / 4, 0, Math.PI * 2);
          h.stroke();
        }
        for (let R = 0; R < 8; R++) {
          const _ = (R / 8) * Math.PI * 2;
          h.beginPath();
          h.moveTo(y + Math.cos(_) * N * 0.1, E + Math.sin(_) * N * 0.1);
          h.lineTo(y + Math.cos(_) * N, E + Math.sin(_) * N);
          h.stroke();
        }
        if (c.count && !f) {
          f = true;
          const R = Math.min(c.count, 260);
          for (let _ = R - 1; _ >= 0; _ -= 2) {
            const B = {
              ...r(b, _),
              born: u - (_ / 30) * 0.32,
            };
            i.push(B);
          }
          if (i.length > 300) {
            i = i.slice(-300);
          }
          l = c.head;
        } else if (c.head !== l) {
          l = c.head;
          const R = r(b, 0);
          i.push({
            ...R,
            born: u,
          });
          if (i.length > 300) {
            i.shift();
          }
        }
        const M = (R) => ({
          x: y + R.nx * N,
          y: E + R.ny * N,
        });
        s = 0;
        const D = [];
        for (let R = Math.max(0, i.length - 16); R < i.length; R++) {
          const _ = i[R];
          for (let P = 0; P < R - 8; P++) {
            const B = i[P];
            const W = _.nx - B.nx;
            const j = _.ny - B.ny;
            const F = Math.hypot(W, j);
            if (F < 0.085) {
              const q = M(_);
              const w = M(B);
              D.push({
                x1: q.x,
                y1: q.y,
                x2: w.x,
                y2: w.y,
                a: (1 - F / 0.085) * 0.3,
              });
              s++;
            }
            if (s > 90) {
              break;
            }
          }
          if (s > 90) {
            break;
          }
        }
        D.forEach((R) => {
          const _ = h.createLinearGradient(R.x1, R.y1, R.x2, R.y2);
          _.addColorStop(0, hexVersRgba(COULEURS.mint, 0.03));
          _.addColorStop(0.5, hexVersRgba(COULEURS.mint, R.a));
          _.addColorStop(1, hexVersRgba(COULEURS.sand, 0.04));
          h.strokeStyle = _;
          h.lineWidth = 0.65;
          h.beginPath();
          h.moveTo(R.x1, R.y1);
          h.quadraticCurveTo((R.x1 + R.x2) / 2 + 8, (R.y1 + R.y2) / 2 - 8, R.x2, R.y2);
          h.stroke();
        });
        h.beginPath();
        for (let R = Math.max(0, i.length - 110); R < i.length; R++) {
          const _ = M(i[R]);
          if (R === Math.max(0, i.length - 110)) {
            h.moveTo(_.x, _.y);
          } else {
            h.lineTo(_.x, _.y);
          }
        }
        h.strokeStyle = "rgba(213, 190, 152, 0.09)";
        h.lineWidth = 0.8;
        h.stroke();
        i.forEach((R, _) => {
          const P = M(R);
          const B = borner(1 - (_ / Math.max(1, i.length)) * 0.75);
          const W = 0.8 + Math.sin(u * 1.7 + _ * 0.6) * 0.2;
          h.beginPath();
          h.fillStyle = hexVersRgba(R.color, R.brightness * 0.32 * B);
          h.arc(P.x, P.y, R.size * 2.8 * W, 0, Math.PI * 2);
          h.fill();
          h.beginPath();
          h.fillStyle = hexVersRgba(R.color, Math.min(0.85, R.brightness * 0.9));
          h.arc(P.x, P.y, R.size, 0, Math.PI * 2);
          h.fill();
        });
        const O = i[i.length - 1];
        if (O) {
          const R = M(O);
          const _ = 15 + A.rms * 90;
          const P = h.createRadialGradient(R.x, R.y, 1, R.x, R.y, _);
          P.addColorStop(0, hexVersRgba(O.color, 0.22));
          P.addColorStop(1, hexVersRgba(O.color, 0));
          h.fillStyle = P;
          h.beginPath();
          h.arc(R.x, R.y, _, 0, Math.PI * 2);
          h.fill();
          h.strokeStyle = hexVersRgba(O.color, 0.65);
          h.lineWidth = 0.9;
          h.beginPath();
          h.arc(R.x, R.y, 5.5 + Math.sin(u * 2) * 1.3, 0, Math.PI * 2);
          h.stroke();
          h.fillStyle = COULEURS.bone;
          h.beginPath();
          h.arc(R.x, R.y, 1.5, 0, Math.PI * 2);
          h.fill();
        }
        etiquette(h, "matière mate", y, E - N - 17, 8, "rgba(218,225,211,0.29)", "center");
        etiquette(h, "matière scintillante", y, E + N + 17, 8, "rgba(218,225,211,0.29)", "center");
        etiquette(h, "grave", y - N - 10, E, 7, "rgba(218,225,211,0.25)", "right");
        etiquette(h, "clair", y + N + 10, E, 7, "rgba(218,225,211,0.25)");
        etiquette(
          h,
          `${s} rapprochement${s > 1 ? "s" : ""} timbral${s > 1 ? "aux" : ""}`,
          v * 0.055,
          p - 19,
          8,
          hexVersRgba(COULEURS.mint, 0.55),
        );
        etiquette(h, "carte locale des timbres", v * 0.945, p - 19, 8, "rgba(220,227,212,0.3)", "right");
        if (g > 0 && i.length) {
          i[i.length - 1].brightness = Math.min(1, i[i.length - 1].brightness + g * 0.12);
        }
        if (A.silence) {
          repereCentral(h, v, p, u, 0.28);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }
  function creerVarianteRemanence() {
    let i = [];
    let f = [];
    let l = 0;
    let s = -10;
    let m = false;
    const r = (b, h) => {
      const { frame: v, time: p, w: A, h: u } = b;
      const c = borner(v.rms * 2.4);
      const o = h
        ? v.centroid > 2200
          ? COULEURS.bone
          : COULEURS.ember
        : v.centroid > 2800
          ? COULEURS.mint
          : COULEURS.sand;
      i.push({
        born: p,
        life: h ? 1.6 + (1 - v.flatness) * 2.4 : 3.6 + (1 - v.flatness) * 3,
        strength: borner((h ? 0.45 + v.onset * 0.8 : 0.2 + c * 0.55) * (0.6 + b.intensity * 0.5)),
        petals: 3 + Math.round(borner(v.pitch ? v.pitch / 240 : v.centroid / 1800, 0, 6)),
        warp: 2 + v.flatness * 13,
        color: o,
        x: A / 2 + (Math.random() - 0.5) * A * 0.045,
        y: u / 2 + (Math.random() - 0.5) * u * 0.04,
        sharp: h,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.35,
      });
      if (i.length > 20) {
        i.shift();
      }
    };
    return {
      draw(b) {
        const { ctx: h, w: v, h: p, frame: A, time: u, intensity: c } = b;
        const o = Math.max(0, Math.min(0.1, l ? u - l : 0.016));
        l = u;
        fondSombre(h, v, p, {
          warm: 0.065,
          cool: 0.028,
        });
        if (!m) {
          m = true;
          if (!A.silence) {
            r(b, false);
          }
        }
        if (A.onset > 0.07 && u - s > 0.075) {
          r(b, true);
          s = u;
          for (let _ = 0; _ < 7; _++) {
            f.push({
              x: v / 2,
              y: p / 2,
              vx: (Math.random() - 0.5) * 65,
              vy: (Math.random() - 0.5) * 65,
              life: 0.6 + Math.random() * 0.7,
              color: A.centroid > 2600 ? COULEURS.mint : COULEURS.ember,
            });
          }
        } else if (!A.silence && A.rms > 0.01 && u - s > 1.15 && A.flatness < 0.32) {
          r(b, false);
          s = u;
        }
        const g = v / 2;
        const y = p * 0.5;
        const E = Math.min(v, p) * 0.47;
        const N = borner((1 - A.flatness) * 0.72 + A.pitchConfidence * 0.4);
        const L = A.rms * 0.8;
        const M = E * (0.15 + L + (1 - N) * 0.04);
        const D = h.createRadialGradient(g, y, 0, g, y, M);
        D.addColorStop(0, hexVersRgba(A.flatness > 0.3 ? COULEURS.mint : COULEURS.ember, 0.16 + c * 0.11));
        D.addColorStop(0.38, hexVersRgba(COULEURS.sand, 0.05));
        D.addColorStop(1, "rgba(0,0,0,0)");
        h.fillStyle = D;
        h.fillRect(0, 0, v, p);
        const O = 24;
        for (let _ = 0; _ < O; _++) {
          const P = (_ / O) * Math.PI * 2 + u * 0.03;
          const B = E * (0.28 + A.rms * 0.8) * (0.5 + Math.abs(Math.sin(_ * 1.9)) * 0.5);
          const W = (0.035 + N * 0.055) * (0.45 + Math.abs(Math.sin(_ * 2.3 + u)) * 0.55);
          h.strokeStyle = hexVersRgba(_ % 3 === 0 ? COULEURS.mint : COULEURS.sand, W);
          h.lineWidth = 0.6;
          h.beginPath();
          h.moveTo(g + Math.cos(P) * M * 0.25, y + Math.sin(P) * M * 0.25);
          h.lineTo(g + Math.cos(P) * B, y + Math.sin(P) * B);
          h.stroke();
        }
        for (let _ = i.length - 1; _ >= 0; _--) {
          const P = i[_];
          const B = u - P.born;
          const W = B / P.life;
          if (W >= 1) {
            i.splice(_, 1);
            continue;
          }
          const j = W < 0.62 ? sortieCubique(W / 0.62) : 1 - ((W - 0.62) / 0.38) * 0.2;
          const F = E * (0.08 + j * (0.42 + P.strength * 0.55));
          const q = (1 - W) ** (P.sharp ? 1.05 : 1.8);
          const w = P.warp * (0.35 + N * 0.8);
          const C = q * P.strength * (0.48 + c * 0.32);
          const S = 150;
          h.beginPath();
          for (let U = 0; U <= S; U++) {
            const k = (U / S) * Math.PI * 2;
            const G =
              Math.sin(k * P.petals + P.phase + B * P.spin) * w * (0.36 + W * 0.9) +
              Math.cos(k * 3 + P.phase - B * 0.4) * w * 0.3;
            const X = P.x + Math.cos(k) * (F + G);
            const H = P.y + Math.sin(k) * (F + G * 0.78);
            if (U === 0) {
              h.moveTo(X, H);
            } else {
              h.lineTo(X, H);
            }
          }
          h.closePath();
          h.strokeStyle = hexVersRgba(P.color, C);
          h.lineWidth = (P.sharp ? 1.2 : 0.75) + (1 - W) * 0.9;
          h.shadowColor = P.color;
          h.shadowBlur = (P.sharp ? 16 : 9) * q * c;
          h.stroke();
          h.shadowBlur = 0;
          if (P.sharp && W < 0.35) {
            h.strokeStyle = hexVersRgba(P.color, C * 0.17);
            h.lineWidth = 5 + W * 8;
            h.stroke();
          }
          if (W > 0.55) {
            const U = (W - 0.55) / 0.45;
            h.beginPath();
            for (let k = 0; k <= S; k += 2) {
              const G = (k / S) * Math.PI * 2;
              const X = F * (1 - U * 0.24);
              const H = Math.sin(G * P.petals + P.phase + B * P.spin) * w * 0.25;
              const Y = P.x + Math.cos(G) * (X + H);
              const K = P.y + Math.sin(G) * (X + H * 0.78);
              if (k === 0) {
                h.moveTo(Y, K);
              } else {
                h.lineTo(Y, K);
              }
            }
            h.strokeStyle = hexVersRgba(COULEURS.bone, C * 0.1);
            h.lineWidth = 0.6;
            h.stroke();
          }
        }
        for (let _ = f.length - 1; _ >= 0; _--) {
          const P = f[_];
          P.life -= o * 1.15;
          if (P.life <= 0) {
            f.splice(_, 1);
            continue;
          }
          P.x += P.vx * o;
          P.y += P.vy * o;
          P.vx *= 0.985;
          P.vy = P.vy * 0.985 + o * 8;
          h.beginPath();
          h.fillStyle = hexVersRgba(P.color, P.life * 0.52);
          h.arc(P.x, P.y, 0.7 + P.life * 1.4, 0, Math.PI * 2);
          h.fill();
        }
        h.beginPath();
        h.strokeStyle = hexVersRgba(COULEURS.bone, 0.25 + A.rms * 0.32);
        h.lineWidth = 0.9;
        h.arc(g, y, 7 + A.rms * 23, 0, Math.PI * 2);
        h.stroke();
        const R = u * 0.25 + (A.pitch ? A.pitch * 0.002 : 0);
        h.beginPath();
        h.fillStyle = hexVersRgba(COULEURS.bone, 0.8);
        h.arc(g + Math.cos(R) * 10, y + Math.sin(R) * 10, 1.7, 0, Math.PI * 2);
        h.fill();
        if (A.pitch && A.pitchConfidence > 0.25) {
          etiquette(h, `${Math.round(A.pitch)} Hz`, g, y + 24, 7, "rgba(235,237,224,0.35)", "center", 0.8);
        }
        etiquette(h, "impact · lumière brève", v * 0.055, p - 20, 7, "rgba(230,234,220,0.27)");
        etiquette(h, "résonance · retrait lent", v * 0.945, p - 20, 7, "rgba(230,234,220,0.27)", "right");
        if (A.silence) {
          repereCentral(h, v, p, u, 0.62);
        }
        reperesDeCoin(h, v, p, 16);
      },
    };
  }
  const bruitProdiges = SimplexNoise.createNoise2D();
  const lisserBande = (i, f) => {
    const l = i.length;
    const s = Math.min(l - 1, Math.floor(Math.pow(borner(f), 2.2) * (l - 1)));
    let m = 0;
    for (let r = -3; r <= 3; r++) {
      m += i[Math.min(l - 1, Math.max(0, s + r))] ?? 0;
    }
    return m / 7;
  };
  const PALETTE_INCANDESCENCE = [
    [3, 6, 12],
    [18, 52, 84],
    [60, 150, 160],
    [246, 190, 120],
    [255, 248, 230],
  ];
  const couleurIncandescence = (i) => {
    const f = borner(i) * (PALETTE_INCANDESCENCE.length - 1);
    const l = Math.min(PALETTE_INCANDESCENCE.length - 2, Math.floor(f));
    const s = f - l;
    const m = PALETTE_INCANDESCENCE[l];
    const r = PALETTE_INCANDESCENCE[l + 1];
    return [m[0] + (r[0] - m[0]) * s, m[1] + (r[1] - m[1]) * s, m[2] + (r[2] - m[2]) * s];
  };
  const voilerFond = (i, f, l, s) => {
    i.fillStyle = `rgba(5, 7, 6, ${s})`;
    i.fillRect(0, 0, f, l);
  };
  const creerToileImage = (i, f) => {
    const l = document.createElement("canvas");
    l.width = i;
    l.height = f;
    const s = l.getContext("2d");
    return {
      canvas: l,
      ctx: s,
      image: s?.createImageData(i, f) ?? null,
    };
  };
  function creerVoileBoreal() {
    return {
      draw(i) {
        const { ctx: f, w: l, h: s, frame: m, time: r, look: b } = i;
        fondSombre(f, l, s, {
          warm: 0.02,
          cool: 0.06,
        });
        const h = Math.round(7 + b.density * 13);
        const v = s * 0.11 * b.amplitude;
        const p = Math.max(3, l / 140);
        f.globalCompositeOperation = "lighter";
        f.lineJoin = "round";
        for (let A = 0; A < h; A++) {
          const u = A / Math.max(1, h - 1);
          const c = lisserBande(m.freq, 0.04 + u * 0.8);
          const o = s * (0.16 + u * 0.5);
          f.beginPath();
          for (let g = 0; g <= l + p; g += p) {
            const y = g / l;
            const E = bruitProdiges(y * 1.8 + A * 0.31, r * 0.07 + A * 0.05);
            const N = Math.sin(y * DEUX_PI * (0.8 + u * 1.2) + r * (0.35 + u * 0.4) + A * 0.7);
            const L = o + (N * (0.2 + c * 1.7) + E * 0.7) * v;
            if (g === 0) {
              f.moveTo(g, L);
            } else {
              f.lineTo(g, L);
            }
          }
          f.strokeStyle = `hsla(${150 + u * 130 + c * 25}, 75%, ${52 + c * 22}%, ${0.1 + c * 0.5})`;
          f.lineWidth = 1 + c * 3.2;
          f.stroke();
        }
        f.globalCompositeOperation = "source-over";
        if (m.silence) {
          repereCentral(f, l, s, r, 0.5);
        }
      },
    };
  }
  function creerLissajous3D() {
    const i = [];
    return {
      draw(f) {
        const { ctx: l, w: s, h: m, frame: r, time: b, look: h } = f;
        fondSombre(l, s, m, {
          warm: 0.02,
          cool: 0.05,
        });
        const v = 200;
        const p = r.waveL;
        const A = r.waveR;
        const u = Math.min(s, m) * 0.34 * h.amplitude;
        const c = b * 0.23;
        const o = 0.6 + Math.sin(b * 0.09) * 0.3;
        const g = Math.cos(c);
        const y = Math.sin(c);
        const E = Math.cos(o);
        const N = Math.sin(o);
        const L = new Float32Array(v * 2);
        for (let M = 0; M < v; M++) {
          const D = Math.floor((M / v) * p.length);
          const O = p[D] ?? 0;
          const R = A[D] ?? 0;
          const _ = O * 1.8;
          const P = R * 1.8;
          const B = (O + R) * 0.9 + (M / v - 0.5) * 0.7;
          const W = _ * g + B * y;
          const j = -_ * y + B * g;
          const F = P * E - j * N;
          const w = 2.4 / (2.4 - (P * N + j * E));
          L[M * 2] = s / 2 + W * u * w;
          L[M * 2 + 1] = m / 2 + F * u * w;
        }
        i.push(L);
        if (i.length > 12) {
          i.shift();
        }
        l.globalCompositeOperation = "lighter";
        i.forEach((M, D) => {
          const O = (D + 1) / i.length;
          l.beginPath();
          for (let R = 0; R < v; R++) {
            const _ = M[R * 2];
            const P = M[R * 2 + 1];
            if (R === 0) {
              l.moveTo(_, P);
            } else {
              l.lineTo(_, P);
            }
          }
          l.strokeStyle = `hsla(${195 + O * 110}, 85%, ${50 + O * 25}%, ${O * (r.silence ? 0.15 : 0.32)})`;
          l.lineWidth = 0.5 + O * 1.8;
          l.stroke();
        });
        l.globalCompositeOperation = "source-over";
        if (r.silence) {
          repereCentral(l, s, m, b, 0.6);
        }
      },
    };
  }
  function creerEncre() {
    let i = [];
    let f = -10;
    return {
      draw(l) {
        const { ctx: s, w: m, h: r, frame: b, time: h, look: v, realTime: p } = l;
        voilerFond(s, m, r, b.silence ? 0.14 : 0.035);
        const A = Math.round(v.density * 280);
        while (i.length < A) {
          i.push({
            x: Math.random() * m,
            y: Math.random() * r,
            vx: 0,
            vy: 0,
            hue: Math.random(),
          });
        }
        if (i.length > A) {
          i = i.slice(0, A);
        }
        if (b.onset > 0.12 && p - f > 0.3) {
          f = p;
          const o = m * (0.2 + Math.random() * 0.6);
          const g = r * (0.2 + Math.random() * 0.6);
          const y = 4 + b.onset * 8 * v.amplitude;
          for (let E = 0; E < Math.min(i.length, 40); E++) {
            const N = i[E];
            const L = Math.random() * DEUX_PI;
            N.x = o + Math.cos(L) * 10;
            N.y = g + Math.sin(L) * 10;
            N.vx = Math.cos(L) * y;
            N.vy = Math.sin(L) * y;
          }
        }
        const u = 0.0021;
        const c = (0.05 + b.rms * 1.4) * v.amplitude;
        s.globalCompositeOperation = "lighter";
        for (const o of i) {
          const g =
            bruitProdiges(o.x * u, o.y * u + h * 0.04) * DEUX_PI * 1.5 + bruitProdiges(o.y * u * 2.3, h * 0.1) * 1.2;
          o.vx = o.vx * 0.93 + Math.cos(g) * c;
          o.vy = o.vy * 0.93 + Math.sin(g) * c;
          o.x += o.vx;
          o.y += o.vy;
          if (o.x < 0) {
            o.x += m;
          } else if (o.x > m) {
            o.x -= m;
          }
          if (o.y < 0) {
            o.y += r;
          } else if (o.y > r) {
            o.y -= r;
          }
          const y = Math.hypot(o.vx, o.vy);
          s.fillStyle = `hsla(${195 + o.hue * 90 + y * 30}, 85%, ${58 + Math.min(20, y * 40)}%, ${b.silence ? 0.22 : 0.5})`;
          s.fillRect(o.x, o.y, 1.7, 1.7);
        }
        s.globalCompositeOperation = "source-over";
        if (b.silence) {
          repereCentral(s, m, r, h, 0.3);
        }
      },
    };
  }
  function creerMandala() {
    return {
      draw(i) {
        const { ctx: f, w: l, h: s, frame: m, time: r, look: b } = i;
        fondSombre(f, l, s, {
          warm: 0.035,
          cool: 0.03,
        });
        const h = Math.max(3, Math.round(b.symmetry));
        const v = Math.min(l, s) * 0.4;
        const p = m.waveL;
        const A = 150;
        const u = r * 0.04;
        f.save();
        f.translate(l / 2, s / 2);
        f.globalCompositeOperation = "lighter";
        f.lineWidth = 1;
        for (let o = 0; o < h; o++) {
          for (const g of [1, -1]) {
            f.beginPath();
            for (let y = 0; y <= A; y++) {
              const E = y / A;
              const N = p[Math.min(p.length - 1, Math.floor(E * p.length))] ?? 0;
              const L = lisserBande(m.freq, E * 0.9);
              const M = v * (0.3 + E * 0.6) + N * v * 0.32 * b.amplitude + L * v * 0.14;
              const D = u + (DEUX_PI * o) / h + (g * (E * DEUX_PI)) / (h * 2);
              const O = Math.cos(D) * M;
              const R = Math.sin(D) * M;
              if (y === 0) {
                f.moveTo(O, R);
              } else {
                f.lineTo(O, R);
              }
            }
            f.strokeStyle = `hsla(${(o / h) * 300 + 20 + m.centroid / 60}, 80%, 62%, ${m.silence ? 0.12 : 0.3})`;
            f.stroke();
          }
        }
        f.restore();
        const c = f.createRadialGradient(l / 2, s / 2, 0, l / 2, s / 2, v * 0.5);
        c.addColorStop(0, `rgba(255, 236, 200, ${0.06 + m.rms * 0.5})`);
        c.addColorStop(1, "rgba(0, 0, 0, 0)");
        f.fillStyle = c;
        f.fillRect(0, 0, l, s);
      },
    };
  }
  function creerMurmure() {
    let i = [];
    let f = -10;
    return {
      draw(l) {
        const { ctx: s, w: m, h: r, frame: b, time: h, look: v, realTime: p } = l;
        voilerFond(s, m, r, b.silence ? 0.2 : 0.06);
        const A = Math.round(v.density * 150);
        while (i.length < A) {
          i.push({
            x: Math.random() * m,
            y: Math.random() * r,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            tone: Math.random(),
          });
        }
        if (i.length > A) {
          i = i.slice(0, A);
        }
        if (b.onset > 0.14 && p - f > 0.55) {
          f = p;
          const g = Math.random() * m;
          const y = Math.random() * r;
          for (const E of i) {
            const N = E.x - g;
            const L = E.y - y;
            const M = Math.hypot(N, L) + 40;
            E.vx += (N / M) * 9 * v.amplitude;
            E.vy += (L / M) * 9 * v.amplitude;
          }
        }
        const u = 1.1 + b.rms * 14 * v.amplitude;
        const c = m / 2;
        const o = r / 2;
        for (const g of i) {
          let y = 0;
          let E = 0;
          let N = 0;
          let L = 0;
          let M = 0;
          for (let O = 0; O < 12; O++) {
            const R = i[Math.floor(Math.random() * i.length)];
            const _ = R.x - g.x;
            const P = R.y - g.y;
            const B = _ * _ + P * P;
            if (B > 0.01 && B < 8100) {
              M++;
              y += R.vx;
              E += R.vy;
              if (B < 784) {
                N -= _;
                L -= P;
              }
            }
          }
          if (M) {
            g.vx += (y / M - g.vx) * 0.05 + N * 0.003;
            g.vy += (E / M - g.vy) * 0.05 + L * 0.003;
          }
          g.vx += (c - g.x) * 0.00012;
          g.vy += (o - g.y) * 0.00012;
          const D = Math.hypot(g.vx, g.vy);
          if (D > u) {
            g.vx *= u / D;
            g.vy *= u / D;
          }
          g.x += g.vx;
          g.y += g.vy;
          if (g.x < 0) {
            g.x += m;
          } else if (g.x > m) {
            g.x -= m;
          }
          if (g.y < 0) {
            g.y += r;
          } else if (g.y > r) {
            g.y -= r;
          }
          s.fillStyle = `hsla(${28 + g.tone * 50 + D * 14}, 85%, ${52 + D * 4}%, ${b.silence ? 0.5 : 0.85})`;
          s.fillRect(g.x, g.y, 2, 2);
        }
        if (b.silence) {
          repereCentral(s, m, r, h, 0.25);
        }
      },
    };
  }
  const tracerEclair = (i, f, l, s, m, r, b, h) => {
    if (r <= 0) {
      b.push({
        x1: i,
        y1: f,
        x2: l,
        y2: s,
      });
      return;
    }
    const v = (i + l) / 2 + (Math.random() - 0.5) * m;
    const p = (f + s) / 2 + (Math.random() - 0.5) * m * 0.4;
    tracerEclair(i, f, v, p, m * 0.55, r - 1, b, 0);
    tracerEclair(v, p, l, s, m * 0.55, r - 1, b, 0);
    if (h > 0 && Math.random() < 0.35) {
      const A = Math.random() < 0.5 ? -1 : 1;
      const u = Math.atan2(s - f, l - i) + A * (0.5 + Math.random() * 0.6);
      const c = Math.hypot(l - i, s - f) * (0.35 + Math.random() * 0.3);
      tracerEclair(v, p, v + Math.cos(u) * c, p + Math.sin(u) * c, m * 0.6, r - 2, b, h - 1);
    }
  };
  function creerEclairs() {
    let i = [];
    let f = -10;
    return {
      draw(l) {
        const { ctx: s, w: m, h: r, frame: b, time: h, look: v, realTime: p } = l;
        fondSombre(s, m, r, {
          warm: 0.02,
          cool: 0.05,
        });
        if ((b.peakL > 0.8 || b.onset > 0.22) && p - f > 0.22 / v.density) {
          f = p;
          const u = [];
          const c = m * (0.15 + Math.random() * 0.7);
          const o = borner(c + (Math.random() - 0.5) * m * 0.4, m * 0.05, m * 0.95);
          tracerEclair(c, -10, o, r + 10, r * 0.14 * v.amplitude, 7, u, 2);
          i.push({
            segs: u,
            born: h,
            life: 0.35 + b.rms * 1.2,
            hue: 190 + Math.random() * 60,
          });
          if (i.length > 14) {
            i.shift();
          }
        }
        i = i.filter((u) => h - u.born < u.life);
        s.globalCompositeOperation = "lighter";
        s.lineCap = "round";
        for (const u of i) {
          const c = Math.pow(1 - (h - u.born) / u.life, 1.6);
          s.beginPath();
          for (const o of u.segs) {
            s.moveTo(o.x1, o.y1);
            s.lineTo(o.x2, o.y2);
          }
          s.strokeStyle = `hsla(${u.hue}, 100%, 70%, ${c * 0.18})`;
          s.lineWidth = 7;
          s.stroke();
          s.strokeStyle = `hsla(${u.hue}, 100%, 92%, ${c * 0.95})`;
          s.lineWidth = 1.1;
          s.stroke();
        }
        s.globalCompositeOperation = "source-over";
        if (b.silence) {
          const u = 0.5 + Math.sin(h * 0.9) * 0.5;
          const c = s.createRadialGradient(m / 2, r / 2, 0, m / 2, r / 2, Math.min(m, r) * 0.12);
          c.addColorStop(0, `rgba(190, 215, 240, ${0.05 + u * 0.07})`);
          c.addColorStop(1, "rgba(0, 0, 0, 0)");
          s.fillStyle = c;
          s.fillRect(0, 0, m, r);
        }
      },
    };
  }
  function creerSphereHarmonique() {
    const l = new Float32Array(840);
    const s = new Float32Array(840);
    const m = new Float32Array(840);
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, frame: p, time: A, look: u } = r;
        fondSombre(b, h, v, {
          warm: 0.02,
          cool: 0.05,
        });
        const c = Math.min(h, v) * 0.26;
        const o = A * 0.16;
        const g = 0.45 + Math.sin(A * 0.1) * 0.25;
        const y = Math.cos(o);
        const E = Math.sin(o);
        const N = Math.cos(g);
        const L = Math.sin(g);
        const M = Math.max(2, Math.round(u.symmetry / 2));
        for (let D = 0; D <= 20; D++) {
          const O = (Math.PI * D) / 20;
          for (let R = 0; R < 40; R++) {
            const _ = (DEUX_PI * R) / 40;
            const P = ((R / 40) * M) % 1;
            const B = P < 0.5 ? P * 2 : (1 - P) * 2;
            const j =
              1 +
              lisserBande(p.freq, B * 0.85) * 0.8 * u.amplitude +
              p.onset * 0.15 +
              Math.sin(O * 3 + A * 1.3 + _) * 0.03 * (0.5 + p.rms * 4);
            const F = Math.sin(O) * Math.cos(_) * c * j;
            const q = Math.cos(O) * c * j;
            const w = Math.sin(O) * Math.sin(_) * c * j;
            const C = F * y + w * E;
            const S = -F * E + w * y;
            const U = q * N - S * L;
            const k = q * L + S * N;
            const G = 1 + k / (c * 3.2);
            const X = D * 40 + R;
            l[X] = h / 2 + C * G;
            s[X] = v / 2 + U * G;
            m[X] = k;
          }
        }
        b.globalCompositeOperation = "lighter";
        b.lineWidth = 0.8;
        for (let D = 0; D <= 20; D++) {
          for (let O = 0; O < 40; O++) {
            const R = D * 40 + O;
            const _ = D * 40 + ((O + 1) % 40);
            const P = borner(0.5 + m[R] / (c * 1.6));
            b.strokeStyle = `hsla(${200 + (O / 40) * 140 + p.centroid / 50}, 85%, ${45 + P * 35}%, ${(0.1 + P * 0.5) * (p.silence ? 0.5 : 1)})`;
            b.beginPath();
            b.moveTo(l[R], s[R]);
            b.lineTo(l[_], s[_]);
            if (D < 20) {
              const B = (D + 1) * 40 + O;
              b.moveTo(l[R], s[R]);
              b.lineTo(l[B], s[B]);
            }
            b.stroke();
          }
        }
        b.globalCompositeOperation = "source-over";
      },
    };
  }
  function creerOndes() {
    let l = null;
    let s = [];
    let m = -10;
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, frame: p, time: A, look: u, realTime: c } = r;
        l ||= creerToileImage(120, 68);
        if ((p.onset > 0.1 || p.peakL > 0.85) && c - m > 0.22 / u.density) {
          m = c;
          s.push({
            x: Math.random() * 120,
            y: Math.random() * 68,
            t: A,
            k: 0.5 + Math.random() * 0.7,
            amp: 0.4 + p.onset * 1.2 + p.rms * 2,
          });
        }
        if (p.silence && c - m > 4) {
          m = c;
          s.push({
            x: 60,
            y: 34,
            t: A,
            k: 0.35,
            amp: 0.35,
          });
        }
        s = s.filter((g) => A - g.t < 9).slice(-12);
        if (l.image && l.ctx) {
          const g = l.image.data;
          for (let y = 0; y < 68; y++) {
            for (let E = 0; E < 120; E++) {
              let N = 0;
              for (const D of s) {
                const O = E - D.x;
                const R = (y - D.y) * (120 / 68);
                const _ = Math.hypot(O, R);
                const P = A - D.t;
                N += Math.sin(_ * D.k * 2.2 - P * 5.5) * Math.exp(-_ * 0.07) * Math.exp(-P * 0.55) * D.amp;
              }
              const L = couleurIncandescence(0.5 + N * 0.42);
              const M = (y * 120 + E) * 4;
              g[M] = L[0];
              g[M + 1] = L[1];
              g[M + 2] = L[2];
              g[M + 3] = 255;
            }
          }
          l.ctx.putImageData(l.image, 0, 0);
          b.imageSmoothingEnabled = true;
          b.drawImage(l.canvas, 0, 0, h, v);
        }
      },
    };
  }
  function creerJulia() {
    let l = null;
    return {
      draw(s) {
        const { ctx: m, w: r, h: b, frame: h, time: v, look: p } = s;
        l ||= creerToileImage(224, 126);
        const A = v * 0.13 + h.low * 1.5;
        const u = 0.55 + h.rms * 2.4 * p.amplitude;
        const c = u * Math.cos(A) * 0.85 + Math.sin(v * 0.05) * 0.12;
        const o = u * Math.sin(A * 1.31) * 0.75;
        const g = Math.round(26 + p.density * 26);
        if (l.image && l.ctx) {
          const y = l.image.data;
          for (let E = 0; E < 126; E++) {
            for (let N = 0; N < 224; N++) {
              let L = (N / 224 - 0.5) * 3.1;
              let M = (E / 126 - 0.5) * 1.75;
              let D = 0;
              while (D < g && L * L + M * M < 4) {
                const P = L * L - M * M + c;
                M = L * 2 * M + o;
                L = P;
                D++;
              }
              const O = D >= g ? 0 : Math.pow(D / g, 0.55);
              const R = couleurIncandescence(O);
              const _ = (E * 224 + N) * 4;
              y[_] = R[0];
              y[_ + 1] = R[1];
              y[_ + 2] = R[2];
              y[_ + 3] = 255;
            }
          }
          l.ctx.putImageData(l.image, 0, 0);
          m.imageSmoothingEnabled = true;
          m.drawImage(l.canvas, 0, 0, r, b);
        }
      },
    };
  }
  function creerSpiralePolaire() {
    return {
      draw(i) {
        const { ctx: f, w: l, h: s, frame: m, time: r, look: b, history: h } = i;
        fondSombre(f, l, s, {
          warm: 0.035,
          cool: 0.04,
        });
        const v = l / 2;
        const p = s / 2;
        const A = Math.min(l, s) * 0.06;
        const u = Math.min(l, s) * 0.46;
        const c = Math.min(h.count, 170);
        const o = 64;
        const g = b.amplitude * 0.035;
        f.lineJoin = "round";
        f.globalCompositeOperation = "lighter";
        for (let y = c - 1; y >= 0; y--) {
          const E = y / Math.max(1, c - 1);
          const N = A + (u - A) * Math.pow(E, 0.85);
          let L = 0;
          f.beginPath();
          for (let M = 0; M < o; M++) {
            const D = spectreHistoriqueCourt(h, y, M);
            L += D;
            const O = (M / o) * DEUX_PI * 0.96 + y * g + r * 0.02;
            const R = N + D * (u - A) * 0.1 * b.amplitude;
            const _ = v + Math.cos(O) * R;
            const P = p + Math.sin(O) * R;
            if (M === 0) {
              f.moveTo(_, P);
            } else {
              f.lineTo(_, P);
            }
          }
          L /= o;
          f.strokeStyle = `hsla(${(E * 240 + 20 + r * 6) % 360}, 80%, ${50 + L * 40}%, ${(0.06 + L * 0.5) * (1 - E * 0.6)})`;
          f.lineWidth = 0.8 + L * 2.2;
          f.stroke();
        }
        f.globalCompositeOperation = "source-over";
        if (m.silence) {
          repereCentral(f, l, s, r, 0.8);
        }
      },
    };
  }

  // Identifiant de la vision → fabrique : les dix prodiges, puis les trois inventions de mémoire et leurs variantes
  const USINES_PRODIGES = {
    bvoile: creerVoileBoreal,
    blissajous: creerLissajous3D,
    bencre: creerEncre,
    bmandala: creerMandala,
    bmurmure: creerMurmure,
    beclairs: creerEclairs,
    bsphere: creerSphereHarmonique,
    bondes: creerOndes,
    bjulia: creerJulia,
    bspirale: creerSpiralePolaire,
    sediment: creerSediment,
    constellation: creerConstellation,
    remanence: creerRemanence,
    bsediment: creerVarianteSediment,
    bconstellation: creerVarianteConstellation,
    bremanence: creerVarianteRemanence,
  };

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { USINES_PRODIGES });
})((window.Sillage = window.Sillage || {}));
