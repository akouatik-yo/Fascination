/* Sillage — visions « prodiges » : Voile boréal, Lissajous 3D, Encre, Mandala, Murmure, Éclairs, Sphère harmonique,
   Ondes, Julia, Spirale polaire, et les trois inventions de mémoire (Sédiment, Constellation, Rémanence). */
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
    spectreN,
  } = interne;
  // depuis sillage-lumiere.js (fond peint, éclairé par la chaîne de lumière)
  // (sans sillage-lumiere.js, un fond uni)
  const poserFond = (o, ...a) => {
    if (interne.poserFond) return interne.poserFond(o, ...a);
    o.ctx.fillStyle = "#04060a";
    o.ctx.fillRect(0, 0, o.w, o.h);
    return false;
  };

  function chromaHistorique(i, f) {
    const l = indexHistorique(i, Math.min(f, Math.max(0, i.count - 1)));
    return i.chroma.subarray(l * 12, l * 12 + 12);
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
  // Ondes : chaque attaque tombe comme une goutte sur une eau sombre ; les cercles se croisent et seules les crêtes
  // s'allument (champ calculé à basse définition, proportionné à l'écran, posé dans l'émission).
  function creerOndes() {
    let toile = null;
    let gouttes = [];
    let derniere = -10;
    const attaques = suivreAttaquesP();
    return {
      lumiere: { amb: 0.6, portee: 0.6, halo: 0.55, expo: 1, taus: [0.1, 0.7], budget: 4e5, saturation: 1.15, vignette: 0.45 },
      draw(r) {
        const { ctx: b, w: W, h: H, frame: p, time: A, look: u, agc, engine: e } = r;
        poserFond(r, "nacre", { derive: 0.04, repli: "#04070a" });
        const gx = W >= H ? 160 : Math.round((160 * W) / H);
        const gy = W >= H ? Math.round((160 * H) / W) : 160;
        if (!toile || toile.canvas.width !== gx || toile.canvas.height !== gy) toile = creerToileImage(gx, gy);
        for (const f of attaques(e)) {
          gouttes.push({ x: Math.random() * gx, y: Math.random() * gy, t: A, k: 0.45 + Math.random() * 0.6, amp: 0.5 + f * 1.2 });
          derniere = A;
        }
        // sans attaque (musique tenue, silence), une goutte lente de temps en temps
        if (A - derniere > 2.5) {
          derniere = A;
          gouttes.push({ x: gx * (0.3 + Math.random() * 0.4), y: gy * (0.3 + Math.random() * 0.4), t: A, k: 0.35, amp: 0.45 + (agc ? agc.rms : p.rms) });
        }
        gouttes = gouttes.filter((g) => A - g.t < 9).slice(-14);
        const d = toile.image.data;
        const sc = 150 / Math.max(gx, gy);
        for (let y = 0; y < gy; y++) {
          for (let x = 0; x < gx; x++) {
            let N = 0;
            for (const g of gouttes) {
              const ray = Math.hypot(x - g.x, y - g.y) * sc;
              const P = A - g.t;
              N += Math.sin(ray * g.k * 2.2 - P * 5.5) * Math.exp(-ray * 0.05) * Math.exp(-P * 0.5) * g.amp;
            }
            // seules les crêtes brillent : couleur de l'incandescence, luminosité selon la hauteur de la vague
            const c = couleurIncandescence(0.45 + Math.max(0, N) * 0.5);
            const k = Math.pow(Math.min(1, Math.max(0, N) * 0.9), 2);
            const i = (y * gx + x) * 4;
            d[i] = c[0] * k;
            d[i + 1] = c[1] * k;
            d[i + 2] = c[2] * k;
            d[i + 3] = 255;
          }
        }
        toile.ctx.putImageData(toile.image, 0, 0);
        b.globalCompositeOperation = "lighter";
        b.imageSmoothingEnabled = true;
        b.globalAlpha = 0.4 * (u.amplitude ?? 1);
        b.drawImage(toile.canvas, 0, 0, W, H);
        b.globalAlpha = 1;
        b.globalCompositeOperation = "source-over";
      },
    };
  }
  // Julia : l'ensemble de Julia dont la constante tourne avec la musique ; calculé proportionné à l'écran
  // (couché en portrait), posé dans l'émission : le bord de l'ensemble rayonne.
  function creerJulia() {
    let toile = null;
    return {
      lumiere: { amb: 0.5, portee: 0.5, halo: 0.45, expo: 1, taus: [0.08, 0.5], budget: 4e5, saturation: 1.15, vignette: 0.4, fond: [0.004, 0.006, 0.012] },
      draw(s) {
        const { ctx: m, w: W, h: H, frame: h, time: v, look: p, agc } = s;
        const portrait = H > W;
        const gx = portrait ? 126 : 224, gy = portrait ? 224 : 126;
        if (!toile || toile.canvas.width !== gx) toile = creerToileImage(gx, gy);
        const nrj = agc ? agc.rms : h.rms;
        const A = v * 0.13 + h.low * 1.5;
        const u = 0.55 + nrj * 1.6 * p.amplitude;
        const c = u * Math.cos(A) * 0.85 + Math.sin(v * 0.05) * 0.12;
        const o = u * Math.sin(A * 1.31) * 0.75;
        const g = Math.round(26 + p.density * 26);
        const y = toile.image.data;
        for (let E = 0; E < gy; E++) {
          for (let N = 0; N < gx; N++) {
            // en portrait, l'ensemble est couché (son grand axe suit la hauteur)
            const a = portrait ? E / gy : N / gx, b = portrait ? N / gx : E / gy;
            let L = (a - 0.5) * 3.1;
            let M = (b - 0.5) * 1.75;
            let D = 0;
            while (D < g && L * L + M * M < 4) {
              const P = L * L - M * M + c;
              M = L * 2 * M + o;
              L = P;
              D++;
            }
            const O = D >= g ? 0 : Math.pow(D / g, 0.55);
            const R = couleurIncandescence(O);
            const k = O * O * O * O; // seul le bord de l'ensemble rayonne, le reste s'éteint
            const _ = (E * gx + N) * 4;
            y[_] = R[0] * k;
            y[_ + 1] = R[1] * k;
            y[_ + 2] = R[2] * k;
            y[_ + 3] = 255;
          }
        }
        toile.ctx.putImageData(toile.image, 0, 0);
        m.globalCompositeOperation = "lighter";
        m.imageSmoothingEnabled = true;
        m.globalAlpha = 0.6;
        m.drawImage(toile.canvas, 0, 0, W, H);
        m.globalAlpha = 1;
        m.globalCompositeOperation = "source-over";
      },
    };
  }
  // ── prodiges éclairés par la chaîne de lumière (sillage-lumiere.js) ──
  // (la liste d'attaques du moteur est bornée : on suit l'instant de la dernière attaque vue)
  function suivreAttaquesP() {
    let vu = null;
    return (e) => {
      const l = e.onsets;
      const der = l.length ? l[l.length - 1].t : -1;
      if (vu === null || der < vu - 0.5) { vu = der; return []; }
      const r = [];
      for (let i = l.length - 1; i >= 0 && l[i].t > vu; i--) r.push(Math.min(1, l[i].strength ?? 0.5));
      vu = der;
      return r.slice(0, 4);
    };
  }
  // Voile boréal : des nappes de soie lumineuse ondulent au-dessus d'une prairie de nuit ; chaque nappe est un
  // faisceau de fils qui se tord (une bande du spectre la gonfle), la lumière retombe sur les herbes.
  function creerVoileBoreal() {
    const niveaux = new Float32Array(4);
    const attaques = suivreAttaquesP();
    let eclat = 0;
    return {
      lumiere: { amb: 0.7, portee: 0.7, halo: 0.5, expo: 1, taus: [0.12, 0.9], budget: 4.5e5, saturation: 1.2, vignette: 0.35 },
      draw(o) {
        const { ctx: f, w: W, h: H, frame: m, time: r, look: lk, dt, engine: e, agc, intensity: u } = o;
        poserFond(o, "prairie", { derive: 0.03, ancreY: 0.85, repli: "#03060c" });
        const nrj = agc ? agc.rms : m.rms;
        for (const a of attaques(e)) eclat = Math.min(1.3, eclat + a * 0.7);
        eclat *= Math.exp(-dt * 2.5);
        const nappes = Math.round(2 + lk.density * 1.5);
        const fils = W * H > 6e5 ? 22 : 16;
        const pas = Math.max(4, W / 110);
        f.globalCompositeOperation = "lighter";
        f.lineJoin = "round";
        for (let k = 0; k < nappes; k++) {
          const u0 = k / Math.max(1, nappes - 1);
          let s = 0;
          const b0 = 4 + Math.round(u0 * 70);
          for (let q = b0; q < b0 + 14; q += 2) s += spectreN(o, 0, q);
          niveaux[k] = melanger(niveaux[k], borner((s / 7) * 1.3), 0.1);
          const niv = niveaux[k];
          const y0 = H * (0.14 + u0 * 0.42);
          const amp = H * 0.07 * lk.amplitude * (0.6 + niv * 1.4);
          const teinte = 150 + u0 * 140;
          const vit = (0.35 + u0 * 0.25) * lk.speed;
          for (let j = 0; j < fils; j++) {
            const v = j / (fils - 1) - 0.5; // position dans l'épaisseur de la nappe
            f.beginPath();
            for (let x = -pas; x <= W + pas; x += pas) {
              const nx = x / W;
              const onde = Math.sin(nx * DEUX_PI * (0.7 + u0 * 0.6) + r * vit + k * 1.7);
              const torsion = Math.sin(nx * DEUX_PI * 1.3 - r * vit * 0.7 + k) * (1 + niv);
              const y = y0 + onde * amp + bruitProdiges(nx * 1.5 + k * 3, r * 0.06) * amp * 0.8 + v * torsion * H * 0.06;
              x <= -pas ? f.moveTo(x, y) : f.lineTo(x, y);
            }
            const bord = 1 - Math.abs(v) * 1.6;
            f.strokeStyle = `hsla(${teinte + v * 30}, 90%, ${55 + niv * 15}%, ${Math.max(0, (0.03 + niv * 0.12 + eclat * 0.08 + nrj * 0.04) * (0.4 + bord) * (0.6 + u * 0.5))})`;
            f.lineWidth = 1 + niv * 1.2;
            f.stroke();
          }
        }
        f.globalCompositeOperation = "source-over";
      },
    };
  }
  // Mandala : une rosace de lumière ; la forme d'onde dessine les pétales en miroir, le spectre les anneaux
  // pointillés ; la note dominante (chroma) donne la teinte, la rotation lente laisse des traînées.
  function creerMandala() {
    let teinte = 30;
    const attaques = suivreAttaquesP();
    let pulse = 0;
    return {
      lumiere: { amb: 0.7, portee: 0.6, halo: 0.55, expo: 1, taus: [0.15, 1.1], budget: 4.5e5, saturation: 1.25, vignette: 0.45 },
      draw(i) {
        const { ctx: f, w: W, h: H, frame: m, time: r, look: b, dt, engine: e, agc, history: hist, intensity: u } = i;
        poserFond(i, "nacre", { derive: 0.05, repli: "#06060a" });
        const nrj = agc ? agc.rms : m.rms;
        for (const a of attaques(e)) pulse = Math.min(1.4, pulse + a);
        pulse *= Math.exp(-dt * 3);
        // teinte : la classe de hauteur la plus présente (chroma), suivie lentement
        const ch = chromaHistorique(hist, 0);
        let best = 0;
        for (let q = 1; q < 12; q++) if (ch[q] > ch[best]) best = q;
        const cible = best * 30;
        let d = ((cible - teinte + 540) % 360) - 180;
        teinte = (teinte + d * Math.min(1, dt * 0.8) + 360) % 360;
        const n = Math.max(5, Math.round(b.symmetry || 8));
        const R = Math.min(W, H) * 0.42;
        const onde = m.waveL;
        const rot = r * 0.05 * b.speed;
        f.save();
        f.translate(W / 2, H / 2);
        f.globalCompositeOperation = "lighter";
        f.lineJoin = "round";
        // pétales : trois couronnes, chacune lit la forme d'onde à une autre échelle
        for (let c = 0; c < 3; c++) {
          const r0 = R * (0.18 + c * 0.22);
          const r1 = r0 + R * (0.28 + nrj * 0.25 + pulse * 0.08);
          const ech = 1 + c;
          const h = (teinte + c * 40) % 360;
          for (let k = 0; k < n; k++) {
            for (const sens of [1, -1]) {
              f.beginPath();
              for (let s = 0; s <= 48; s++) {
                const t = s / 48;
                const w = onde[Math.min(onde.length - 1, Math.floor(((t * ech) % 1) * onde.length * 0.5))] || 0;
                const rr = r0 + (r1 - r0) * t + w * R * 0.22 * b.amplitude * (agc ? Math.min(3, agc.k) : 1);
                const a = rot * (c % 2 ? -1 : 1) + (DEUX_PI * k) / n + sens * Math.sin(t * Math.PI) * (Math.PI / n) * 0.9;
                const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
                s ? f.lineTo(x, y) : f.moveTo(x, y);
              }
              f.strokeStyle = `hsla(${h}, 85%, 62%, ${(0.1 + nrj * 0.2 + pulse * 0.1) * (0.6 + u * 0.5)})`;
              f.lineWidth = 1.1;
              f.stroke();
            }
          }
        }
        // anneaux pointillés du spectre
        for (let c = 0; c < 2; c++) {
          const rr = R * (0.95 + c * 0.08);
          const nb = 96;
          for (let q = 0; q < nb; q += 1) {
            const v = spectreN(i, 0, q);
            if (v < 0.08) continue;
            const a = (q / nb) * DEUX_PI * (c ? -1 : 1) + rot * 0.5 - Math.PI / 2;
            f.fillStyle = `hsla(${(teinte + 180 + q) % 360}, 90%, 70%, ${v * 0.6})`;
            const t = 1.2 + v * 2.5;
            f.fillRect(Math.cos(a) * rr - t / 2, Math.sin(a) * rr - t / 2, t, t);
          }
        }
        // cœur
        const g = f.createRadialGradient(0, 0, 0, 0, 0, R * 0.25);
        g.addColorStop(0, `hsla(${teinte}, 80%, 80%, ${0.25 + nrj * 0.4 + pulse * 0.2})`);
        g.addColorStop(1, `hsla(${teinte}, 80%, 50%, 0)`);
        f.fillStyle = g;
        f.fillRect(-R * 0.25, -R * 0.25, R * 0.5, R * 0.5);
        f.restore();
        f.globalCompositeOperation = "source-over";
      },
    };
  }
  // Éclairs : un ciel d'orage ; les crêtes et les attaques déchargent des éclairs ramifiés qui illuminent
  // tout le paysage ; une musique calme fait seulement luire les nuées au loin.
  function creerEclairs() {
    let eclairs = [];
    let lueurs = [];
    let dernier = -10;
    const attaques = suivreAttaquesP();
    return {
      lumiere: { amb: 0.55, portee: 1.4, halo: 0.6, expo: 1, taus: [0.06, 0.45], budget: 4.5e5, saturation: 1.05, vignette: 0.35 },
      draw(l) {
        const { ctx: s, w: W, h: H, frame: b, time: t, look: v, realTime: p, engine: e, agc, intensity: u } = l;
        poserFond(l, { portrait: "orage", paysage: "orage" }, { derive: 0.04, ancreY: 0.9, repli: "#04060b" });
        if (!interne.imageFond?.("orage")) poserFond(l, "prairie", { derive: 0.03, ancreY: 0.9 });
        const horizon = H * 0.8;
        for (const a of attaques(e)) {
          if (a > 0.16 && p - dernier > 0.3 / v.density) {
            dernier = p;
            const segs = [];
            const x0 = W * (0.12 + Math.random() * 0.76);
            const x1 = borner(x0 + (Math.random() - 0.5) * W * 0.5, W * 0.05, W * 0.95);
            tracerEclair(x0, -10, x1, horizon - Math.random() * H * 0.1, H * 0.12 * v.amplitude, 7, segs, 2);
            eclairs.push({ segs, t0: t, vie: 0.5 + a * 0.9, f: Math.max(0.45, a), x: x0 });
            if (eclairs.length > 8) eclairs.shift();
          } else {
            // lueur dans les nuées : un éclair caché
            lueurs.push({ x: W * Math.random(), y: H * (0.08 + Math.random() * 0.35), t0: t, f: 0.4 + a, r: Math.min(W, H) * (0.25 + Math.random() * 0.3) });
            if (lueurs.length > 6) lueurs.shift();
          }
        }
        // l'orage couve : des lueurs dans les nuées, d'autant plus fréquentes que la musique est forte
        if (Math.random() < (0.012 + (agc ? agc.rms : b.rms) * 0.06) * (l.dt * 60)) {
          lueurs.push({ x: W * Math.random(), y: H * (0.05 + Math.random() * 0.4), t0: t, f: 0.35 + Math.random() * 0.4, r: Math.min(W, H) * (0.2 + Math.random() * 0.35) });
          if (lueurs.length > 6) lueurs.shift();
        }
        eclairs = eclairs.filter((z) => t - z.t0 < z.vie);
        lueurs = lueurs.filter((z) => t - z.t0 < 0.7);
        s.globalCompositeOperation = "lighter";
        // une lueur = quelques nappes aplaties qui palpitent (la lumière diffusée dans la nuée)
        for (const z of lueurs) {
          const k = t - z.t0;
          const a = Math.exp(-k * 6) * (0.5 + 0.5 * Math.sin(k * 40)) * z.f * 0.16;
          for (let q = 0; q < 4; q++) {
            const dx = Math.sin(q * 2.1 + z.x) * z.r * 0.5, dy = Math.cos(q * 1.7 + z.y) * z.r * 0.15;
            const rr = z.r * (0.45 + 0.15 * q);
            s.save();
            s.translate(z.x + dx, z.y + dy);
            s.scale(1, 0.45);
            const g = s.createRadialGradient(0, 0, 0, 0, 0, rr);
            g.addColorStop(0, `rgba(190,205,255,${a})`);
            g.addColorStop(1, "rgba(120,140,220,0)");
            s.fillStyle = g;
            s.fillRect(-rr, -rr, rr * 2, rr * 2);
            s.restore();
          }
        }
        s.lineCap = "round";
        for (const z of eclairs) {
          const k = (t - z.t0) / z.vie;
          // l'éclair scintille (plusieurs arcs de retour) puis s'éteint
          const c = Math.pow(1 - k, 1.4) * (0.65 + 0.35 * Math.sin((t - z.t0) * 70));
          // le ciel entier s'illumine au moment de la décharge
          const g = s.createRadialGradient(z.x, H * 0.1, 0, z.x, H * 0.1, Math.max(W, H) * 0.8);
          g.addColorStop(0, `rgba(200,210,255,${c * 0.22 * z.f})`);
          g.addColorStop(1, "rgba(150,160,255,0)");
          s.fillStyle = g;
          s.fillRect(0, 0, W, H);
          s.beginPath();
          for (const q of z.segs) { s.moveTo(q.x1, q.y1); s.lineTo(q.x2, q.y2); }
          s.strokeStyle = `rgba(170,190,255,${c * 0.16})`;
          s.lineWidth = 6;
          s.stroke();
          s.strokeStyle = `rgba(235,240,255,${c * 0.9})`;
          s.lineWidth = 1.3;
          s.stroke();
        }
        s.globalCompositeOperation = "source-over";
      },
    };
  }
  // Spirale polaire : le spectrogramme enroulé en vortex vu en perspective ; le présent brille au centre,
  // le passé s'éloigne et s'assombrit ; les notes tenues forment des bras de lumière.
  function creerSpiralePolaire() {
    return {
      lumiere: { gainE: 0.32, amb: 0.6, portee: 0.3, halo: 0.3, expo: 1, taus: [0.08, 0.6], budget: 4.5e5, saturation: 1.25, vignette: 0.5 },
      draw(i) {
        const { ctx: f, w: W, h: H, time: r, look: b, history: h, agc, intensity: u, frame: m } = i;
        poserFond(i, "nacre", { derive: 0.05, repli: "#05050a" });
        const cx = W / 2, cy = H / 2;
        const R = Math.min(W, H) * 0.5 * (H > W * 1.15 ? 1.15 : 1);
        const n = Math.min(h.count, 150);
        const bandes = 48;
        const tor = b.amplitude * 0.04;
        const incl = 0.62;
        f.globalCompositeOperation = "lighter";
        f.lineJoin = "round";
        for (let y = n - 1; y >= 0; y -= 1) {
          const E = y / Math.max(1, n - 1);
          const rr = R * (0.05 + 0.95 * Math.pow(E, 0.8));
          let moy = 0;
          f.beginPath();
          for (let q = 0; q <= bandes; q++) {
            const v = agc ? agc.spectre(spectreHistoriqueCourt(h, y, q % bandes)) : spectreHistoriqueCourt(h, y, q % bandes);
            moy += v;
            const a = (q / bandes) * DEUX_PI + y * tor + r * 0.03 * b.speed;
            const ray = rr * (1 + v * 0.12 * b.amplitude);
            const x = cx + Math.cos(a) * ray;
            const yy = cy + Math.sin(a) * ray * incl - (1 - E) * R * 0.12;
            q ? f.lineTo(x, yy) : f.moveTo(x, yy);
          }
          moy /= bandes + 1;
          const al = (0.01 + moy * 0.12) * Math.pow(1 - E, 1.1) * (0.6 + u * 0.5);
          if (al < 0.01) continue;
          f.strokeStyle = `hsla(${(E * 220 + 200 + r * 4) % 360}, 85%, ${52 + moy * 30}%, ${al})`;
          f.lineWidth = 0.8 + moy * 2.4 * (1 - E * 0.5);
          f.stroke();
        }
        const g = f.createRadialGradient(cx, cy - R * 0.12, 0, cx, cy - R * 0.12, R * 0.18);
        g.addColorStop(0, `rgba(255,240,220,${0.08 + (agc ? agc.rms : m.rms) * 0.25})`);
        g.addColorStop(1, "rgba(255,200,160,0)");
        f.fillStyle = g;
        f.fillRect(cx - R * 0.2, cy - R * 0.32, R * 0.4, R * 0.4);
        f.globalCompositeOperation = "source-over";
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
    sediment: creerSediment, // l'ancienne variante (relief coloré, plus lisible)
    constellation: creerConstellation,
    remanence: creerRemanence,
  };

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { USINES_PRODIGES });
})((window.Sillage = window.Sillage || {}));
