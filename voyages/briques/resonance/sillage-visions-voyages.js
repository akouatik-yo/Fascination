/* Sillage — visions « voyages » : Nacre, Exode, Iris (une seule fabrique, trois formes). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});

  const { cos: COS, sin: SIN, PI: PI, abs: ABS, min: MIN, max: MAX } = Math;
  const TOUR = PI * 2;
  function creerVoyage(i) {
    let f = SimplexNoise.createNoise2D();
    let l = 0;
    let s = 0;
    let m = 0;
    let r = 0;
    let b = 0;
    let h = 0;
    const v = Array.from(
      {
        length: 680,
      },
      () => [Math.random(), Math.random(), Math.random(), Math.random()],
    );
    let p = new Float32Array(96);
    const TB = new Float64Array(321 * 8);
    // Exode : la hauteur de chaque crête, puis le dessus des crêtes placées devant elle
    const N_C = 88, N_P = 169, NT = N_C * N_P;
    const EX = new Float64Array(2 * NT);
    return {
      draw({ ctx: A, w: u, h: c, time: o, frame: g, preset: y, intensity: E, history: N }) {
        const L = MIN(0.08, o - h);
        h = o;
        l += (MIN(1, g.low * 1.5) - l) * 0.14;
        s += (MIN(1, g.high * 3) - s) * 0.16;
        m += (MIN(1, Math.sqrt(g.rms) * 2.1) - m) * 0.15;
        r = MAX(r * Math.exp(-L * 4), MIN(1, g.onset * 1.8));
        b += L * y.speed * (0.74 + m * 0.55 + l * 0.35);
        const M = b;
        const D = MIN(c, u * 0.86);
        const O = u / 2;
        const R = c / 2;
        const [_, P, B] = {
          opal: [180, 251, 18],
          indigo: [270, 338, 186],
          feu: [12, 338, 45],
          glace: [201, 173, 225],
        }[y.id] || [180, 251, 18];
        const W = _ + SIN(M * 0.24) * 14 + s * 27;
        const j = 0.44 + E * 0.78;
        const F = (C, S = 65, U = 1) => "hsla(" + C + ",94%," + S + "%," + MIN(1, U * j) + ")";
        const q = (C, S, U, k, G) => {
          let X = A.createRadialGradient(C, S, 0, C, S, U);
          X.addColorStop(0, F(k, 82, G));
          X.addColorStop(0.14, F(k, 55, G * 0.58));
          X.addColorStop(0.56, F(k, 40, G * 0.17));
          X.addColorStop(1, F(k, 20, 0));
          A.fillStyle = X;
          A.fillRect(C - U, S - U, U * 2, U * 2);
        };
        A.fillStyle = "#030511";
        A.fillRect(0, 0, u, c);
        A.globalCompositeOperation = "lighter";
        q(O - D * 0.23, R, D * 0.82, W, 0.21);
        q(O + D * 0.24, R, D * 0.88, P, 0.23);
        for (let [C, S, U, k] of v) {
          let G = (C * u + M * (1 + U * 4)) % u;
          let X = S * c + SIN(C * 6 + M * 0.2) * 6;
          let H = 0.36 + U * U * 1.24;
          A.fillStyle = F(k > 0.6 ? B : W, 85, (0.3 + SIN(M * (1 + U) + k * 75) * 0.23) * (0.45 + s + U * 0.55));
          A.fillRect(G, X, H, H);
          if (U > 0.986) {
            q(G, X, 7 + k * 11, W, 0.28);
          }
        }
        let w = (N.head - 1 + N.max) % N.max;
        for (let C = 0; C < 96; C++) {
          p[C] += ((N.spectra[w * 96 + C] || 0) - p[C]) * 0.21;
        }
        if (i === 0) {
          A.translate(O, R);
          A.rotate(-0.25 + SIN(M * 0.19) * 0.29);
          let C = A.canvas.width < 800 ? 54 : 86;
          let S = C < 60 ? 200 : 320;
          const U = D * (0.311 + m * 0.035 + r * 0.027);
          const k = COS(M * 0.29);
          const G = SIN(M * 0.29);
          // ce qui ne dépend que du rang Z dans le ruban se calcule une fois par image : même tracé, neuf sinus de moins par point
          for (let Z = 0; Z <= S; Z++) {
            const J = (TOUR * Z) / S, oe = J * 3 + M * 0.51 + SIN(J * 2 - M * 0.41) * 0.64, b0 = SIN(oe + M * 0.43) * 0.94 + J * 2;
            TB.set([COS(J), SIN(J), COS(oe), SIN(oe), SIN(oe + M * 0.3), COS(oe + M * 0.3), COS(b0), SIN(b0)], Z * 8);
          }
          const Ue = 0.86 + SIN(M * 0.21) * 0.36, sU = SIN(Ue), cU = COS(Ue);
          for (let X = 0; X < C; X++) {
            let H = X / C;
            let Y = H * TOUR;
            let K = H < 0.37 ? W + H * 60 : H < 0.68 ? P + H * 30 : B + SIN(Y) * 20;
            const cY = COS(Y), sY = SIN(Y), ph = p[Math.floor(H * 94)] * 0.18;
            A.beginPath();
            for (let Z = 0; Z <= S; Z++) {
              const o = Z * 8, cte = cY * TB[o + 6] - sY * TB[o + 7], ste = sY * TB[o + 6] + cY * TB[o + 7];
              let de = 0.28 + (TB[o + 4] * cY - TB[o + 5] * sY) * 0.09 + ph + r * 0.03;
              let Se = 1 + TB[o + 2] * 0.22 + de * cte;
              let Ae = Se * TB[o];
              let Te = Se * TB[o + 1];
              let re = TB[o + 3] * 0.47 + de * ste;
              let ue = Ae * k - Te * G;
              let Oe = Ae * G + Te * k;
              let Xe = Oe * sU + re * cU;
              let Ie = U / (1 - Xe * 0.19);
              let qe = ue * Ie * 1.37;
              let Ge = (Oe * cU - re * sU) * Ie;
              A.lineTo(qe, Ge);
              if ((Z + X * 17) % 59 === 0) {
                let tt = (0.8 + s * 2 + m * 0.7) * (1 + Xe * 0.55);
                A.fillStyle = F(K, 84, 0.8);
                A.fillRect(qe, Ge, tt, tt);
                if ((Z + X) % 8 === 0) {
                  q(qe, Ge, 11 + s * 14, K, 0.55);
                }
              }
            }
            A.strokeStyle = F(K, 65 + SIN(Y) * 9, 0.31 + SIN(Y * 7 + M) * 0.21 + p[Math.floor(H * 94)] * 0.32);
            A.lineWidth = 0.72 + COS(Y * 9) * 0.37;
            A.stroke();
            if (X % 6 === 0) {
              A.lineWidth = 5;
              A.strokeStyle = F(K, 58, 0.045);
              A.stroke();
            }
          }
        } else if (i === 1) {
          let C = c * 0.49;
          q(O, C, D * 0.62, B, 0.64);
          const S = D * (0.136 + l * 0.034);
          let U = A.createLinearGradient(0, C - S * 1.65, 0, C);
          U.addColorStop(0, F(B, 83));
          U.addColorStop(1, F(P, 57));
          A.fillStyle = U;
          for (let k = 0; k < 72; k++) {
            let G = k / 36 - 1;
            let X = Math.sqrt(1 - G * G) * S;
            A.fillRect(O - X, C + S * (G - 0.66), X * 2, (S / 36) * (1 - (k / 72) ** 3 * 0.83) + 0.25);
          }
          A.globalCompositeOperation = "source-over";
          /* Paysage à lignes cachées. Au lieu de 88 aplats opaques empilés (chacun couvrant presque tout le bas de l'image,
             cause la plus probable des 8 à 10 images par seconde de la tablette), un seul aplat sous l'ensemble, puis de chaque crête la seule
             partie qu'aucune crête plus proche ne cache. */
          for (let k = 0; k < N_C; k++) {
            let G = (k + ((M * 7) % 1)) / 88;
            let X = C + c * 0.65 * G * G;
            let H = (w + N.max - 87 + k) % N.max;
            for (let Y = 0; Y <= 168; Y++) {
              let K = Y / 84 - 1;
              let Z = ABS(K + SIN(M * 0.4 + G * 2) * 0.08);
              let J = N.spectra[H * 96 + Math.floor((Y / 169) * 96)] || 0;
              let oe =
                f(K * 3.2, M * 0.13 - G * 3) * 0.65 + f(K * 8, M * 0.33 - G * 7) * 0.23 + f(K * 25, M - G * 20) * 0.07;
              EX[k * N_P + Y] =
                X -
                D * (0.12 + Z * 0.35) * (1 + oe + J * 0.72) * MIN(1, Z * 3.7) +
                D * 0.014 * SIN(K * 18 + G * 11 + M);
            }
          }
          // le contour de tous les aplats réunis : le plus haut des segments, avec ses croisements entre deux points
          A.beginPath();
          A.moveTo(-2, c + 2);
          for (let Y = 0; Y < 168; Y++) {
            let haut = 0;
            for (let k = 1; k < N_C; k++) {
              const d = EX[k * N_P + Y] - EX[haut * N_P + Y];
              if (d < 0 || (d === 0 && EX[k * N_P + Y + 1] < EX[haut * N_P + Y + 1])) haut = k;
            }
            if (!Y) A.lineTo(0, EX[haut * N_P]);
            for (let t = 0; ; ) {
              const h0 = EX[haut * N_P + Y], h1 = EX[haut * N_P + Y + 1];
              let suivant = -1, tc = 1;
              for (let k = 0; k < N_C; k++) {
                const a = EX[k * N_P + Y] - h0, b = EX[k * N_P + Y + 1] - h1;
                if (b < 0 && a > b) {
                  const x = a / (a - b);
                  if (x > t && x < tc) {
                    tc = x;
                    suivant = k;
                  }
                }
              }
              if (suivant < 0) {
                A.lineTo((u * (Y + 1)) / 168, h1);
                break;
              }
              A.lineTo((u * (Y + tc)) / 168, h0 + (h1 - h0) * tc);
              haut = suivant;
              t = tc;
            }
          }
          A.lineTo(u + 2, c + 2);
          // pour chaque point, le plus haut des crêtes placées devant : évite l'examen détaillé des segments bien dégagés
          for (let Y = 0; Y < N_P; Y++) {
            let devant = 1e9;
            for (let k = N_C - 1; k >= 0; k--) {
              EX[NT + k * N_P + Y] = devant;
              devant = MIN(devant, EX[k * N_P + Y]);
            }
          }
          A.fillStyle = "#06071a";
          A.fill();
          for (let k = 0; k < N_C; k++) {
            let G = (k + ((M * 7) % 1)) / 88;
            let H = (w + N.max - 87 + k) % N.max;
            const l0 = k * N_P, d0 = NT + l0;
            let trace = false;
            A.beginPath();
            for (let Y = 0; Y < 168; Y++) {
              const y0 = EX[l0 + Y], y1 = EX[l0 + Y + 1];
              let de = 0, a1 = 1; // la partie visible du segment, de « de » à « a1 » : un seul morceau, car chaque crête n'en cache qu'un bout
              if (y0 >= EX[d0 + Y] || y1 >= EX[d0 + Y + 1])
                for (let j = k + 1; j < N_C && de < a1; j++) {
                  const e0 = y0 - EX[j * N_P + Y], e1 = y1 - EX[j * N_P + Y + 1];
                  if (e0 >= 0) {
                    if (e1 >= 0) a1 = de;
                    else de = MAX(de, e0 / (e0 - e1));
                  } else if (e1 >= 0) a1 = MIN(a1, e0 / (e0 - e1));
                }
              if (de >= a1) {
                trace = false;
                continue;
              }
              const x0 = (u * Y) / 168, x1 = (u * (Y + 1)) / 168;
              if (de > 0) A.moveTo(x0 + (x1 - x0) * de, y0 + (y1 - y0) * de);
              else if (!trace) {
                if (Y) A.moveTo(x0, y0);
                else {
                  A.moveTo(-2, c + 2);
                  A.lineTo(x0, y0);
                }
              }
              trace = a1 === 1;
              if (trace) A.lineTo(x1, y1);
              else A.lineTo(x0 + (x1 - x0) * a1, y0 + (y1 - y0) * a1);
            }
            if (trace) A.lineTo(u + 2, c + 2);
            A.strokeStyle = F(W + (P - W) * (1 - G), 48 + G * 24, 0.33 + G * 0.5 + (N.flux[H] || 0) * 2);
            A.lineWidth = 0.62 + G * 0.8;
            A.stroke();
          }
          A.globalCompositeOperation = "lighter";
          q(O, C, D * 0.26, B, 0.5);
        } else {
          A.translate(O, R);
          A.rotate(M * 0.077);
          let C = y.id === "indigo" ? 9 : y.id === "glace" ? 16 : 12;
          q(0, 0, D * 0.46, P, 0.4);
          for (let S = 0; S < C; S++) {
            A.rotate(TOUR / C);
            for (let U = 0; U < 54; U++) {
              let k = U / 54;
              let G = p[Math.floor(k * 90)];
              let X = D * (0.31 + SIN(TOUR * k + M * 0.68) * 0.06 + G * 0.055 + m * 0.027);
              let H = D * (0.08 + r * 0.035 + SIN(M * 0.65) * 0.02);
              let Y = D * (0.074 + COS(M * 0.54 + k * PI) * 0.04);
              A.beginPath();
              A.moveTo(H, 0);
              A.bezierCurveTo(D * 0.14, -Y * k, X * 0.76, Y * 1.4, X, 0);
              A.bezierCurveTo(X * 0.8, -Y * 0.85, D * 0.17, Y * (1 - k), H, 0);
              A.lineWidth = 0.64;
              A.strokeStyle = F(U % 7 === 0 ? B : W + (P - W) * k, 64, 0.18 + G * 0.45);
              A.stroke();
              if (U % 9 === 0) {
                q(X, 0, 9 + m * 7, B, 0.35);
                A.fillStyle = F(B, 89);
                A.fillRect(X, -1, 2, 2);
              }
            }
          }
          A.beginPath();
          for (let S = 0; S <= 720; S++) {
            let U = (S * TOUR) / 720;
            let k = D * (0.407 + COS(C * U) * 0.027 + COS(C * 3 * U + M) * 0.015 + g.waveL[S] * 0.04);
            A.lineTo(COS(U) * k, SIN(U) * k);
          }
          A.strokeStyle = F(B, 77, 0.66);
          A.stroke();
        }
      },
    };
  }

  // Identifiant de la vision → fabrique : une seule fabrique, trois formes
  const USINES_VOYAGES = {
    nacre: () => creerVoyage(0),
    exode: () => creerVoyage(1),
    iris: () => creerVoyage(2),
  };

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { USINES_VOYAGES });
})((window.Sillage = window.Sillage || {}));
