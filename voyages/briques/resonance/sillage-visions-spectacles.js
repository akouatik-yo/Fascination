/* Sillage — visions « spectacles » : L'aurore, La fresque, L'éclat, Le souffle, Le portrait, Le champ, La cathédrale,
   Les planètes, Le volcan, Le lac. Chaque fabrique renvoie { draw(contexte) }. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { borner } = interne;
  // depuis sillage-visions-commun.js
  const { DEUX_PI, etiquette, fondDegrade, hexVersRgba, melanger, spectreHistorique } = interne;
  // depuis sillage-lumiere.js (fond peint, éclairé par la chaîne de lumière)
  const poserFond = (...a) => interne.poserFond(...a);

  function legendeBasseDouce(i, f, l, s, m) {
    etiquette(i, s, f * 0.05, l - 20, 8, "rgba(228,232,216,0.42)");
    etiquette(i, m, f * 0.95, l - 20, 8, "rgba(228,232,216,0.3)", "right");
  }
  // Teintes vives par variation (bas du rideau, milieu, sommet) : la chaîne de lumière garde les couleurs pures
  const TEINTES_AURORE = {
    aurore: ["#38ff9a", "#3dffb0", "#d04bff"],
    onde: ["#3ef0ff", "#4aa8ff", "#7d5bff"],
    cristal: ["#c07bff", "#ff5fd2", "#5f7bff"],
    soufre: ["#d8ff4a", "#7dff6a", "#ff7a3d"],
  };
  // Un rayon d'aurore : dégradé vertical (bas vif, sommet qui s'éteint), dessiné une fois puis étiré
  function spriteRayon(teintes) {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 256;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, hexVersRgba(teintes[0], 0));
    g.addColorStop(0.05, hexVersRgba(teintes[0], 1));
    g.addColorStop(0.22, hexVersRgba(teintes[1], 0.75));
    g.addColorStop(0.6, hexVersRgba(teintes[2], 0.32));
    g.addColorStop(1, hexVersRgba(teintes[2], 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 256);
    return c;
  }
  // L'aurore : trois rideaux de rayons sur un ciel peint ; chaque rideau écoute une région du spectre,
  // les attaques font courir une vague de lumière le long des plis ; la lumière éclaire les montagnes.
  function creerAurore() {
    const bruit = SimplexNoise.createNoise2D();
    const niveaux = new Float32Array(3);
    const vagues = [];
    let attaques = 0;
    let sprites = null;
    let idSprites = "";
    const etoiles = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * 0.6, p: Math.random() * 6.3 }));
    return {
      lumiere: { amb: 1, portee: 0.7, halo: 0.9, expo: 1, taus: [0.12, 0.8], vignette: 0.3 },
      draw(o) {
        const { ctx: m, w: r, h: b, history: hist, frame: v, preset: p, intensity: A, time: u, engine: e, agc } = o;
        const portrait = b > r * 1.15;
        poserFond(o, { portrait: "aurorePortrait", paysage: "aurorePaysage" }, { derive: 0.03, ancreY: 1, repli: "#050816" });
        if (idSprites !== p.id) {
          const t = TEINTES_AURORE[p.id] || [p.colors[1], p.colors[2], p.colors[0]];
          sprites = [spriteRayon(t), spriteRayon([t[1], t[0], t[2]]), spriteRayon([t[0], t[2], t[2]])];
          idSprites = p.id;
        }
        const spec = (band) => (agc ? agc.spectre(spectreHistorique(hist, 0, band)) : spectreHistorique(hist, 0, band));
        const nrj = agc ? agc.rms : v.rms;
        // trois régions du spectre : graves, médiums, aigus
        const regions = [[2, 22], [22, 55], [55, 90]];
        for (let k = 0; k < 3; k++) {
          let s = 0;
          for (let q = regions[k][0]; q < regions[k][1]; q += 2) s += spec(q);
          s /= (regions[k][1] - regions[k][0]) / 2;
          niveaux[k] = melanger(niveaux[k], borner(s * 1.25 * p.gain), 0.09);
        }
        // une attaque lance une vague qui court le long d'un rideau
        if (e.onsets.length !== attaques) {
          const d = e.onsets[e.onsets.length - 1];
          if (d && e.onsets.length > attaques) vagues.push({ t0: u, rideau: Math.floor(Math.random() * 3), force: Math.min(1, d.strength), sens: Math.random() < 0.5 ? -1 : 1 });
          attaques = e.onsets.length;
          while (vagues.length > 8) vagues.shift();
        }
        m.globalCompositeOperation = "lighter";
        // étoiles qui scintillent (le ciel peint a les siennes, plus fines)
        for (const s of etoiles) {
          const a = 0.25 + 0.25 * Math.sin(u * 1.7 + s.p * 7);
          m.fillStyle = `rgba(220,230,255,${a * 0.6})`;
          m.fillRect(s.x * r, s.y * b, 1.3, 1.3);
        }
        const vitesse = 0.05 * p.speed;
        const calme = v.silence ? 0.35 : 1;
        for (let k = 2; k >= 0; k--) {
          // k = 0 : rideau proche (bas, grand, vif), k = 2 : lointain (haut, fin, pâle)
          const loin = k / 2;
          const base = b * (portrait ? 0.7 - loin * 0.2 : 0.66 - loin * 0.18);
          const hautMax = b * (portrait ? 0.5 : 0.56) * (1 - loin * 0.35);
          const n = Math.round((portrait ? 120 : 170) * (0.8 + p.density * 0.3) * (1 - loin * 0.3));
          const pas = (r * 1.3) / n;
          const niv = niveaux[k];
          const largeur = pas * (1.1 + niv * 1.4);
          for (let j = 0; j < n; j++) {
            const x0 = -r * 0.15 + j * pas;
            // plis du rideau : on décale les rayons le long d'une courbe lente
            const pli = bruit(x0 / r * 1.4 + k * 7, u * vitesse) * r * 0.12;
            const x = x0 + pli + bruit(j * 0.05, u * 0.3 + k) * pas * 2;
            const y = base + bruit(x / r * 1.8 + k * 3, u * vitesse * 0.8) * b * 0.07;
            const scint = 0.55 + 0.45 * bruit(j * 0.33 + k * 11, u * 2.4);
            let vague = 0;
            for (const w of vagues) {
              if (w.rideau !== k) continue;
              const pos = (w.sens > 0 ? 0 : 1) + w.sens * (u - w.t0) * 0.55;
              const dx = x / r - pos;
              vague += w.force * Math.exp(-dx * dx * 60) * Math.exp(-(u - w.t0) * 0.9);
            }
            const haut = hautMax * (0.28 + niv * 0.8 + vague * 0.35) * (0.75 + 0.25 * scint);
            const alpha = Math.min(1, (0.1 + niv * 0.75 + vague * 0.9 + nrj * 0.25) * scint * (1 - loin * 0.4) * (0.55 + A * 0.6) * calme) * 0.2;
            if (alpha < 0.01) continue;
            m.globalAlpha = alpha;
            m.drawImage(sprites[(j + k) % 3], x, y - haut, largeur, haut * 1.04);
          }
        }
        m.globalAlpha = 1;
        m.globalCompositeOperation = "source-over";
      },
    };
  }
  function creerFresque() {
    const f = new Float32Array(26);
    const l = new Float32Array(26);
    let s = 0;
    let m = 0;
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, history: p, frame: A, preset: u, intensity: c, time: o } = r;
        const g = borner(s ? o - s : 0.016, 0, 0.05);
        s = o;
        m += g * 26 * u.speed;
        const [y, E, N, L] = u.colors;
        fondDegrade(b, h, v, "#0b0806", "#060504", {
          x: h * 0.5,
          y: v * 0.5,
          r: v * 0.85,
          color: hexVersRgba(N, 0.07),
        });
        const M = v * 0.14;
        const D = v * 0.82;
        const O = (D - M) / 25;
        const R = (0.5 + u.density) * 16;
        for (let _ = -R + ((m * 0.6) % R); _ < h + R; _ += R) {
          b.strokeStyle = hexVersRgba(L, 0.075 + u.texture * 0.06);
          b.lineWidth = 0.7;
          b.beginPath();
          b.moveTo(_, M - 20);
          b.lineTo(_ + Math.sin(_ * 0.01 + o * 0.2) * 6, D + 20);
          b.stroke();
        }
        for (let _ = 0; _ < 26; _++) {
          const P = borner(spectreHistorique(p, 0, Math.round((_ / 25) * 95)) * (0.85 + A.rms * 1.8));
          f[_] = melanger(f[_], P, 0.1);
          l[_] = M + _ * O;
        }
        for (let _ = 0; _ < 26; _++) {
          const P = l[_];
          const B = O * (0.5 + f[_] * 2.6) * u.gain;
          b.beginPath();
          for (let j = -20; j <= h + 20; j += 12) {
            const F =
              Math.sin(j * 0.012 + _ * 0.55 + o * 0.7 * u.speed) * B * 0.6 +
              Math.sin(j * 0.033 - _ * 0.31 + m * 0.02) * B * 0.4 * u.texture;
            const q = P + F;
            if (j === -20) {
              b.moveTo(j, q);
            } else {
              b.lineTo(j, q);
            }
          }
          const W = _ < 9 ? N : _ < 18 ? E : y;
          b.strokeStyle = hexVersRgba(W, (0.12 + f[_] * 0.55) * (0.55 + c * 0.55));
          b.lineWidth = 1 + f[_] * 3.2;
          b.shadowColor = W;
          b.shadowBlur = f[_] > 0.5 ? c * 8 : 0;
          b.stroke();
          b.shadowBlur = 0;
        }
        b.strokeStyle = hexVersRgba(y, 0.18);
        b.lineWidth = 1;
        [M - 26, D + 26].forEach((_) => {
          b.beginPath();
          b.moveTo(0, _);
          b.lineTo(h, _);
          b.stroke();
        });
        legendeBasseDouce(
          b,
          h,
          v,
          A.silence ? "silence · le métier tient ses fils" : "26 fils · trame défilante",
          `${u.name} · ${Math.round(m % 1000)} points tissés`,
        );
      },
    };
  }
  function creerEclat() {
    const i = [];
    const l = new Float32Array(30);
    const s = new Float32Array(30);
    let m = 0;
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, history: p, frame: A, preset: u, intensity: c, engine: o, time: g } = r;
        const [y, E, N, L] = u.colors;
        const M = h / 2;
        const D = v * 0.52;
        const O = Math.min(h, v) * 0.46;
        fondDegrade(b, h, v, "#070a0e", "#030507", {
          x: M,
          y: D,
          r: O * 1.5,
          color: hexVersRgba(L, 0.09),
        });
        if (o.onsets.length !== m) {
          const B = o.onsets[o.onsets.length - 1];
          if (B && o.onsets.length > m) {
            i.push({
              angle: Math.random() * DEUX_PI,
              born: g,
              strength: B.strength,
            });
            if (i.length > 22) {
              i.shift();
            }
            s.forEach((W, j) => (s[j] = Math.min(1, s[j] + B.strength * (0.3 + Math.random() * 0.7))));
          }
          m = o.onsets.length;
        }
        const R = Math.round(u.mode) % 3;
        for (let B = 0; B < 30; B++) {
          const W = Math.round((B / 29) * 95);
          const j = borner(spectreHistorique(p, 0, W) * (0.9 + A.rms * 1.6));
          l[B] = melanger(l[B], j, 0.14);
          s[B] *= 0.965;
        }
        for (let B = 0; B < 30; B++) {
          const W = (B / 30) * DEUX_PI - Math.PI / 2;
          const j = ((B + 1) / 30) * DEUX_PI - Math.PI / 2;
          const F = O * (0.2 + l[B] * 0.85) * (1 + s[B] * 0.12);
          const q = b.createRadialGradient(M, D, 0, M, D, F);
          const w = l[B];
          const C = R === 1 ? L : R === 2 ? E : w > 0.6 ? y : w > 0.3 ? E : N;
          q.addColorStop(0, hexVersRgba(C, 0.16 + w * 0.32 * (0.5 + c * 0.5)));
          q.addColorStop(1, hexVersRgba(C, 0.02));
          b.fillStyle = q;
          b.beginPath();
          b.moveTo(M, D);
          b.arc(M, D, F, W, j);
          b.closePath();
          b.fill();
          b.beginPath();
          const S = 7;
          for (let U = 0; U <= S; U++) {
            const k = melanger(W, j, U / S);
            const G = 1 + Math.sin(B * 3.7 + U * 2.3 + g * 0.15) * 0.02 * (0.4 + u.texture * 2) * (1 + s[B] * 2);
            const X = M + Math.cos(k) * F * G;
            const H = D + Math.sin(k) * F * G;
            if (U === 0) {
              b.moveTo(X, H);
            } else {
              b.lineTo(X, H);
            }
          }
          b.strokeStyle = hexVersRgba(y, 0.1 + s[B] * 0.7 + w * 0.16);
          b.lineWidth = 0.6 + s[B] * 1.7;
          b.stroke();
        }
        i.forEach((B) => {
          const W = g - B.born;
          if (W > 3.2) {
            return;
          }
          const j = 1 - W / 3.2;
          b.strokeStyle = hexVersRgba(y, j * 0.7 * (0.4 + B.strength));
          b.lineWidth = 0.6 + j * 2.2 * B.strength;
          b.shadowColor = E;
          b.shadowBlur = j * 18 * c;
          b.beginPath();
          for (let F = 0; F <= 14; F++) {
            const q = (F / 14) * O * (0.35 + B.strength * 0.75);
            const w = Math.sin(F * 1.9 + B.angle * 5) * O * 0.035 * (F / 14);
            const C = M + Math.cos(B.angle) * q - Math.sin(B.angle) * w;
            const S = D + Math.sin(B.angle) * q + Math.cos(B.angle) * w;
            if (F === 0) {
              b.moveTo(C, S);
            } else {
              b.lineTo(C, S);
            }
          }
          b.stroke();
          b.shadowBlur = 0;
        });
        const _ = b.createRadialGradient(M, D, 0, M, D, O * 0.16);
        _.addColorStop(0, hexVersRgba(y, 0.35 + A.rms * 1.4));
        _.addColorStop(1, "rgba(0,0,0,0)");
        b.fillStyle = _;
        b.beginPath();
        b.arc(M, D, O * 0.16, 0, DEUX_PI);
        b.fill();
        const P = borner((s.reduce((B, W) => B + W, 0) / 30) * 2.4);
        legendeBasseDouce(
          b,
          h,
          v,
          A.silence
            ? "silence · la surface se recoud lentement"
            : `surface ${Math.round(P * 100)} % fendue · ${i.length} fractures`,
          u.name,
        );
      },
    };
  }
  function creerSouffle() {
    const i = SimplexNoise.createNoise2D();
    const f = [];
    let l = -10;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, preset: p, intensity: A, time: u } = m;
        const [c, o, g, y] = p.colors;
        const E = b / 2;
        const N = h * 0.56;
        fondDegrade(r, b, h, "#08070a", "#040406", {
          x: E,
          y: N,
          r: h * 0.7,
          color: hexVersRgba(y, 0.1),
        });
        const L = borner(v.rms * 3.4);
        s = melanger(s, L, 0.08);
        const M = Math.round(p.mode) % 3;
        const D = v.time;
        const O = M === 1 ? 1.1 : M === 2 ? 2.6 : 1.8;
        if (!v.silence && D - l > O * (0.55 + (1 - v.rms * 2) * 0.6) && v.rms > 0.012) {
          f.push({
            born: u,
            strength: borner(0.3 + v.rms * 3 + v.onset),
            seed: Math.random() * 10,
            speed: 0.7 + v.low * 1.4,
          });
          l = D;
          if (f.length > 16) {
            f.shift();
          }
        } else if (v.silence && D - l > 4.5) {
          f.push({
            born: u,
            strength: 0.22,
            seed: Math.random() * 10,
            speed: 0.35,
          });
          l = D;
        }
        f.forEach((_) => {
          const P = u - _.born;
          const B = 5.5 - M * 1.2;
          if (P > B) {
            return;
          }
          const W = P / B;
          const j = (0.06 + Math.pow(W, 0.62) * 0.92) * Math.min(b, h) * (0.36 + _.strength * 0.12) * p.gain;
          const F = Math.pow(1 - W, 1.7) * (0.35 + _.strength * 0.5) * (0.5 + A * 0.5);
          const q = 96;
          r.beginPath();
          for (let w = 0; w <= q; w++) {
            const C = (w / q) * DEUX_PI;
            const S =
              i(Math.cos(C) * 1.2 + _.seed, Math.sin(C) * 1.2 + _.seed * 0.3 + P * 0.08 * p.speed) *
              j *
              0.16 *
              (0.3 + p.texture);
            const U = j + S;
            const k = E + Math.cos(C) * U * (1 + p.texture * 0.12);
            const G = N + Math.sin(C) * U * (0.82 - M * 0.06);
            if (w === 0) {
              r.moveTo(k, G);
            } else {
              r.lineTo(k, G);
            }
          }
          r.closePath();
          r.strokeStyle = hexVersRgba(W < 0.3 ? c : W < 0.62 ? o : g, F * 0.75);
          r.lineWidth = (1 + (1 - W) * 5) * (0.6 + _.strength);
          r.shadowColor = o;
          r.shadowBlur = F * 10 * A;
          r.stroke();
          r.shadowBlur = 0;
        });
        const R = r.createRadialGradient(E, N, 0, E, N, h * (0.1 + s * 0.32));
        R.addColorStop(0, hexVersRgba(c, 0.2 + s * 0.5));
        R.addColorStop(0.5, hexVersRgba(o, 0.08 + s * 0.16));
        R.addColorStop(1, "rgba(0,0,0,0)");
        r.fillStyle = R;
        r.fillRect(0, 0, b, h);
        legendeBasseDouce(
          r,
          b,
          h,
          v.silence
            ? "silence · de grands anneaux presque immobiles"
            : `souffle ${Math.round(s * 100)} · ${f.length} anneaux`,
          `${p.name} · émission ${O.toFixed(1)} s`,
        );
      },
    };
  }
  function creerPortrait() {
    const f = [];
    let l = -1;
    let s = -1;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, preset: p, intensity: A, engine: u, revision: c } = m;
        const [o, g, y, E] = p.colors;
        const N = b / 2;
        const L = h * 0.5;
        const M = Math.min(b, h) * 0.42;
        const D = v.time;
        if (c !== l) {
          l = c;
          f.length = 0;
          const _ = u.getAnalysis();
          if (_ && !u.isMic()) {
            for (let P = Math.max(0, D - 24); P <= D; P += 0.2) {
              const B = Math.max(0, Math.min(_.frameCount - 1, Math.round(P * _.fps)));
              f.push({
                angle: (P / 24) * DEUX_PI,
                centroid: borner(_.centroidCurve[B] / 9000),
                level: borner(_.rmsCurve[B] * 3),
                flat: _.flatnessCurve[B],
              });
            }
          }
          s = D;
        }
        for (
          (D - s >= 0.2 || D < s) &&
          (f.push({
            angle: (D / 24) * DEUX_PI,
            centroid: borner(v.centroid / 9000),
            level: borner(v.rms * 3),
            flat: v.flatness,
          }),
          (s = D));
          f.length > 120;
        ) {
          f.shift();
        }
        fondDegrade(r, b, h, "#05070c", "#020304", {
          x: N,
          y: L,
          r: M * 1.4,
          color: hexVersRgba(E, 0.11),
        });
        for (let _ = 1; _ <= 5; _++) {
          r.strokeStyle = hexVersRgba(E, 0.1);
          r.lineWidth = 0.6;
          r.beginPath();
          r.arc(N, L, (M * _) / 5, 0, DEUX_PI);
          r.stroke();
        }
        for (let _ = 0; _ < 12; _++) {
          const P = (_ / 12) * DEUX_PI - Math.PI / 2;
          r.strokeStyle = hexVersRgba(E, 0.08);
          r.beginPath();
          r.moveTo(N + Math.cos(P) * M * 0.06, L + Math.sin(P) * M * 0.06);
          r.lineTo(N + Math.cos(P) * M * 1.02, L + Math.sin(P) * M * 1.02);
          r.stroke();
        }
        const O = Math.round(p.mode) % 3;
        f.forEach((_, P) => {
          const B = P / Math.max(1, f.length - 1);
          const W = _.angle - Math.PI / 2;
          const j = M * (0.12 + _.centroid * 0.82) * (0.85 + _.level * 0.3);
          const F = (0.9 + _.level * 4.2) * (0.7 + A * 0.4);
          const q =
            O === 1
              ? _.flat > 0.2
                ? g
                : o
              : O === 2
                ? _.level > 0.5
                  ? o
                  : y
                : _.centroid > 0.55
                  ? o
                  : _.centroid > 0.28
                    ? g
                    : y;
          const w = N + Math.cos(W) * j;
          const C = L + Math.sin(W) * j;
          r.beginPath();
          r.fillStyle = hexVersRgba(q, 0.16 + _.level * 0.72 * (0.4 + B * 0.6));
          r.arc(w, C, F, 0, DEUX_PI);
          r.fill();
        });
        r.beginPath();
        f.forEach((_, P) => {
          const B = _.angle - Math.PI / 2;
          const W = M * (0.12 + _.centroid * 0.82) * (0.85 + _.level * 0.3);
          const j = N + Math.cos(B) * W;
          const F = L + Math.sin(B) * W;
          if (P === 0) {
            r.moveTo(j, F);
          } else {
            r.lineTo(j, F);
          }
        });
        if (f.length > 4) {
          r.closePath();
        }
        r.strokeStyle = hexVersRgba(o, (0.4 + A * 0.6) * 0.34);
        r.lineWidth = 0.8;
        r.stroke();
        const R = f[f.length - 1];
        if (R) {
          const _ = R.angle - Math.PI / 2;
          const P = M * (0.12 + R.centroid * 0.82) * (0.85 + R.level * 0.3);
          const B = N + Math.cos(_) * P;
          const W = L + Math.sin(_) * P;
          r.strokeStyle = hexVersRgba(o, 0.5);
          r.beginPath();
          r.moveTo(N, L);
          r.lineTo(B, W);
          r.stroke();
          r.fillStyle = o;
          r.beginPath();
          r.arc(B, W, 2.6, 0, DEUX_PI);
          r.fill();
        }
        etiquette(r, "grave", N, L + M * 1.16, 7, "rgba(226,232,216,0.3)", "center");
        etiquette(r, "clair", N, L - M * 1.16, 7, "rgba(226,232,216,0.3)", "center");
        legendeBasseDouce(
          r,
          b,
          h,
          v.silence ? "silence · la fleur se replie vers le centre" : `${f.length} relevés · 24 s pliés en une roue`,
          p.name,
        );
      },
    };
  }
  function creerChamp() {
    const i = SimplexNoise.createNoise2D();
    let f = [];
    let l = -1;
    let s = 0;
    let m = 0;
    return {
      draw(r) {
        const { ctx: b, w: h, h: v, frame: p, preset: A, intensity: u, revision: c, time: o } = r;
        const g = borner(s ? o - s : 0.016, 0.001, 0.05);
        s = o;
        const [y, E, N, L] = A.colors;
        if (c !== l) {
          l = c;
          f = [];
          b.fillStyle = "#04060a";
          b.fillRect(0, 0, h, v);
        }
        const M = Math.round(A.density * 760);
        while (f.length < M) {
          f.push({
            x: Math.random() * h,
            y: Math.random() * v,
            vx: 0,
            vy: 0,
            band: Math.floor(Math.random() * 32),
            age: Math.random(),
          });
        }
        if (f.length > M) {
          f.length = M;
        }
        b.fillStyle = `rgba(4,6,10,${0.075 - A.texture * 0.045})`;
        b.fillRect(0, 0, h, v);
        if (p.silence) {
          const R = b.createRadialGradient(h / 2, v / 2, 0, h / 2, v / 2, v * 0.5);
          R.addColorStop(0, hexVersRgba(L, 0.035 + Math.sin(o * 0.7) * 0.02));
          R.addColorStop(1, "rgba(0,0,0,0)");
          b.fillStyle = R;
          b.fillRect(0, 0, h, v);
        }
        m = Math.max(0, m - g * 1.6);
        if (p.onset > 0.12) {
          m = Math.min(1, m + p.onset * 1.3);
        }
        const D = p.time * 0.045 * A.speed;
        const O = 40 + p.rms * 620 * A.gain + m * 320;
        b.lineWidth = 0.85;
        for (const R of f) {
          const _ = R.x / h - 0.5;
          const P = R.y / v - 0.5;
          const B = i(_ * 2.1 * A.texture + D, P * 2.1 * A.texture - D * 0.6) * DEUX_PI * (0.7 + A.texture * 0.9);
          const W = i(_ * 0.9 - D * 0.4, P * 0.9 + D * 0.3) * 0.7;
          const j = (0.9 + O * 0.02) * A.speed;
          R.vx = melanger(R.vx, Math.cos(B + W) * j + m * Math.cos(Math.atan2(P, _)) * 2.2, 0.14);
          R.vy = melanger(R.vy, Math.sin(B + W) * j + m * Math.sin(Math.atan2(P, _)) * 2.2, 0.14);
          const F = R.x;
          const q = R.y;
          R.x += R.vx * g * 60 * 0.6;
          R.y += R.vy * g * 60 * 0.6;
          R.age += g;
          if (R.x < -20 || R.x > h + 20 || R.y < -20 || R.y > v + 20 || R.age > 26) {
            R.x = Math.random() * h;
            R.y = Math.random() * v;
            R.vx = R.vy = 0;
            R.age = 0;
            R.band = Math.floor(Math.random() * 32);
          }
          const w = borner(spectreHistorique(r.history, 0, Math.round((R.band / 31) * 95)) * (0.6 + p.rms * 2.2));
          const C = R.band < 11 ? N : R.band < 23 ? E : y;
          b.strokeStyle = hexVersRgba(C, (0.05 + w * 0.42) * (0.6 + u * 0.5));
          b.beginPath();
          b.moveTo(F, q);
          b.lineTo(R.x, R.y);
          b.stroke();
        }
        if (m > 0.02) {
          b.strokeStyle = hexVersRgba(y, m * 0.35);
          b.lineWidth = 1.2;
          for (let R = 0; R < 7; R++) {
            const _ = (R / 7) * DEUX_PI + o * 0.2;
            b.beginPath();
            b.moveTo(h / 2 + Math.cos(_) * 30, v / 2 + Math.sin(_) * 30);
            b.lineTo(h / 2 + Math.cos(_) * (v * 0.42) * (0.4 + m), v / 2 + Math.sin(_) * (v * 0.42) * (0.4 + m));
            b.stroke();
          }
        }
        legendeBasseDouce(
          b,
          h,
          v,
          p.silence
            ? "silence · le vent retombe, les graines dérivent"
            : `champ ${Math.round(O)} · ${f.length} graines`,
          A.name,
        );
      },
    };
  }
  function creerCathedrale() {
    return {
      draw(i) {
        const { ctx: f, w: l, h: s, history: m, preset: r, intensity: b, frame: h, time: v } = i;
        const [p, A, u, c] = r.colors;
        const o = l / 2;
        const g = s * 0.52;
        const y = Math.round(r.mode) % 3;
        if (y === 1) {
          fondDegrade(f, l, s, "#0a0713", "#04030a", {
            x: o,
            y: g,
            r: s * 0.75,
            color: hexVersRgba(c, 0.16),
          });
        } else {
          fondDegrade(f, l, s, "#0b0906", "#050403", {
            x: o,
            y: g,
            r: s * 0.8,
            color: hexVersRgba(u, 0.1),
          });
        }
        const E = Math.round(60 + r.density * 50);
        const N = 42;
        if (y === 1) {
          const D = Math.min(l, s) * 0.42;
          for (let O = 0; O < E; O++) {
            const R = O / E;
            const _ = D * (0.08 + R * 0.92);
            f.beginPath();
            for (let B = 0; B <= N; B++) {
              const W = (B / N) * DEUX_PI - Math.PI / 2 + v * 0.03 * r.speed;
              const j = spectreHistorique(m, O * 2, Math.round((B / N) * 95)) ** (0.7 + r.gain * 0.5);
              const F = _ * (0.55 + j * 0.75);
              const q = o + Math.cos(W) * F;
              const w = g + Math.sin(W) * F * 0.86;
              if (B === 0) {
                f.moveTo(q, w);
              } else {
                f.lineTo(q, w);
              }
            }
            f.closePath();
            const P = (0.05 + (1 - R) * 0.32) * (0.6 + b * 0.5);
            f.strokeStyle = hexVersRgba(R > 0.72 ? p : R > 0.36 ? A : u, P);
            f.lineWidth = R > 0.85 ? 1.4 : 0.7;
            f.stroke();
          }
          for (let O = 0; O < 12; O++) {
            const R = (O / 12) * DEUX_PI - Math.PI / 2 + v * 0.03 * r.speed;
            f.strokeStyle = hexVersRgba(c, 0.16);
            f.lineWidth = 0.6;
            f.beginPath();
            f.moveTo(o + Math.cos(R) * D * 0.07, g + Math.sin(R) * D * 0.06);
            f.lineTo(o + Math.cos(R) * D, g + Math.sin(R) * D * 0.86);
            f.stroke();
          }
        } else {
          const D = y === 2;
          const O = D ? s * 0.46 : g;
          for (let R = 0; R < E; R++) {
            const P = 1 - R / E;
            const B = 0.14 + Math.pow(P, 1.5) * 0.86;
            const W = l * 0.06 + l * 0.5 * B;
            const j = s * (0.06 + B * 0.36) * r.gain * (D ? 1.32 : 1);
            f.beginPath();
            for (let w = 0; w <= N; w++) {
              const C = spectreHistorique(m, R * 2, Math.round((w / N) * 95)) ** (0.65 + r.gain * 0.55);
              const S = o + (w / N - 0.5) * 2 * W;
              const U = O - C * j;
              if (w === 0) {
                f.moveTo(S, U);
              } else {
                f.lineTo(S, U);
              }
            }
            for (let w = N; w >= 0; w--) {
              const C = spectreHistorique(m, R * 2, Math.round((w / N) * 95)) ** (0.65 + r.gain * 0.55);
              const S = o + (w / N - 0.5) * 2 * W;
              const U = O + C * j;
              f.lineTo(S, U);
            }
            f.closePath();
            const F = (0.035 + P * 0.24) * (0.55 + b * 0.5);
            const q = f.createLinearGradient(0, O - j, 0, O + j);
            q.addColorStop(0, hexVersRgba(p, F));
            q.addColorStop(0.5, hexVersRgba(A, F * 0.8));
            q.addColorStop(1, hexVersRgba(u, F * 0.5));
            f.fillStyle = q;
            f.fill();
            f.strokeStyle = hexVersRgba(p, F * 0.9);
            f.lineWidth = P > 0.9 ? 1.1 : 0.5;
            f.stroke();
          }
          if (D) {
            for (let _ = -5; _ <= 5; _++) {
              f.strokeStyle = hexVersRgba(c, 0.16);
              f.lineWidth = 0.85;
              f.beginPath();
              const P = (_ / 5) * l * 0.52;
              f.moveTo(o + P, O - s * 0.44);
              f.quadraticCurveTo(o + P * 0.36, O, o + P, O + s * 0.44);
              f.stroke();
            }
            const R = f.createLinearGradient(0, O - s * 0.5, 0, O + s * 0.5);
            R.addColorStop(0, "rgba(0,0,0,0.55)");
            R.addColorStop(0.5, "rgba(0,0,0,0)");
            R.addColorStop(1, "rgba(0,0,0,0.55)");
            f.fillStyle = R;
            f.fillRect(0, 0, l, s);
          }
          for (let R = -4; R <= 4; R++) {
            f.strokeStyle = hexVersRgba(c, 0.1);
            f.lineWidth = 0.6;
            f.beginPath();
            f.moveTo(o + (R / 4) * l * 0.56, O + (D ? 12 : s * 0.34));
            f.lineTo(o + (R / 4) * l * 0.07, O);
            f.stroke();
          }
        }
        const L = h.silence ? 0 : borner(h.rms * 3);
        const M = f.createRadialGradient(o, g, 0, o, g, s * (0.2 + L * 0.3));
        M.addColorStop(0, hexVersRgba(p, 0.1 + L * 0.16));
        M.addColorStop(1, "rgba(0,0,0,0)");
        f.fillStyle = M;
        f.fillRect(0, 0, l, s);
        legendeBasseDouce(
          f,
          l,
          s,
          h.silence
            ? "silence · la nef reste vide, la lumière s’y pose"
            : `${["nef", "rosace", "voûte"][y]} · ${E} tranches de mémoire`,
          r.name,
        );
      },
    };
  }
  function creerPlanetes() {
    let i = [];
    let f = -1;
    let l = 0;
    let s = 0;
    return {
      draw(m) {
        const { ctx: r, w: b, h, frame: v, history: p, preset: A, intensity: u, revision: c, time: o } = m;
        const g = borner(l ? o - l : 0.016, 0.001, 0.05);
        l = o;
        const [y, E, N, L] = A.colors;
        const M = b / 2;
        const D = h * 0.5;
        const O = Math.min(b, h) * 0.42;
        if (c !== f) {
          f = c;
          i = Array.from(
            {
              length: 26,
            },
            (j, F) => ({
              angle: Math.random() * DEUX_PI,
              band: F,
              r: 0,
              speed: 0.12 + (F / 26) * 0.85,
              trail: [],
            }),
          );
        }
        fondDegrade(r, b, h, "#05060c", "#020308", {
          x: M,
          y: D,
          r: O * 1.5,
          color: hexVersRgba(L, 0.12),
        });
        for (let j = 1; j <= 5; j++) {
          r.strokeStyle = hexVersRgba(L, 0.09);
          r.lineWidth = 0.6;
          r.beginPath();
          r.ellipse(M, D, (O * j) / 5, ((O * j) / 5) * (0.62 + (A.mode % 3) * 0.12), 0, 0, DEUX_PI);
          r.stroke();
        }
        s = Math.max(0, s - g * 1.5);
        if (v.onset > 0.15) {
          s = Math.min(1, s + v.onset);
        }
        const R = 0.62 + (A.mode % 3) * 0.12;
        const _ = [];
        i.forEach((j, F) => {
          const q = borner(spectreHistorique(p, 0, Math.round((j.band / 25) * 95)) * (0.75 + v.rms * 1.6));
          j.r = melanger(j.r, q, 0.16);
          j.angle += g * j.speed * (0.22 + j.r * 1.5) * A.speed * (v.silence ? 0.22 : 1);
          const w = O * (0.1 + (F / 26) * 0.9) * (0.72 + j.r * 0.5);
          const C = M + Math.cos(j.angle) * w;
          const S = D + Math.sin(j.angle) * w * R;
          j.trail.push(C, S);
          if (j.trail.length > 46) {
            j.trail.splice(0, 2);
          }
          _.push({
            x: C,
            y: S,
            e: j.r,
          });
          r.beginPath();
          for (let U = 0; U < j.trail.length; U += 2) {
            if (U === 0) {
              r.moveTo(j.trail[0], j.trail[1]);
            } else {
              r.lineTo(j.trail[U], j.trail[U + 1]);
            }
          }
          r.strokeStyle = hexVersRgba(F < 9 ? N : F < 18 ? E : y, 0.16 + j.r * 0.3);
          r.lineWidth = 0.7;
          r.stroke();
        });
        const P = [];
        for (let j = 0; j < _.length; j++) {
          for (let F = j + 1; F < _.length; F++) {
            const q = 400 ** (i[j].band / 25) * 40;
            const C = (400 ** (i[F].band / 25) * 40) / q;
            const S = [2, 1.5, 1.33, 1.25, 3, 2.5, 4].some((k) => Math.abs(C - k) < 0.06);
            const U = Math.min(_[j].e, _[F].e);
            if (S && U > 0.32) {
              P.push({
                x1: _[j].x,
                y1: _[j].y,
                x2: _[F].x,
                y2: _[F].y,
                a: U * 0.42,
              });
            }
          }
        }
        P.slice(0, 90).forEach((j) => {
          const F = r.createLinearGradient(j.x1, j.y1, j.x2, j.y2);
          F.addColorStop(0, hexVersRgba(y, 0.02));
          F.addColorStop(0.5, hexVersRgba(y, j.a * (0.5 + u * 0.5)));
          F.addColorStop(1, hexVersRgba(y, 0.02));
          r.strokeStyle = F;
          r.lineWidth = 0.65;
          r.beginPath();
          r.moveTo(j.x1, j.y1);
          r.lineTo(j.x2, j.y2);
          r.stroke();
        });
        _.forEach((j, F) => {
          const q = (1.4 + j.e * 5.5) * (0.7 + u * 0.4);
          const w = F < 9 ? N : F < 18 ? E : y;
          const C = r.createRadialGradient(j.x, j.y, 0, j.x, j.y, q * 3);
          C.addColorStop(0, hexVersRgba(w, 0.85));
          C.addColorStop(0.35, hexVersRgba(w, 0.25));
          C.addColorStop(1, hexVersRgba(w, 0));
          r.fillStyle = C;
          r.beginPath();
          r.arc(j.x, j.y, q * 3, 0, DEUX_PI);
          r.fill();
        });
        const B = borner(v.low * 2.4 + v.rms * 2 + s * 0.7);
        const W = r.createRadialGradient(M, D, 0, M, D, O * (0.1 + B * 0.16));
        W.addColorStop(0, hexVersRgba(y, 0.75 + s * 0.25));
        W.addColorStop(0.4, hexVersRgba(N, 0.3));
        W.addColorStop(1, "rgba(0,0,0,0)");
        r.fillStyle = W;
        r.beginPath();
        r.arc(M, D, O * (0.1 + B * 0.16), 0, DEUX_PI);
        r.fill();
        legendeBasseDouce(
          r,
          b,
          h,
          `${P.length} liens harmoniques · ${Math.round(v.low * 100)} % de graves`,
          `${A.name} · ${i.length} astres`,
        );
      },
    };
  }
  function creerVolcan() {
    const l = new Float32Array(459);
    const s = [];
    let m = 0;
    let r = 0;
    let b = 0;
    return {
      draw(h) {
        const { ctx: v, w: p, h: A, history: u, frame: c, preset: o, intensity: g, engine: y, time: E } = h;
        const N = borner(r ? E - r : 0.016, 0.001, 0.05);
        r = E;
        b += N * 0.12 * o.speed;
        const [L, M, D, O] = o.colors;
        fondDegrade(v, p, A, "#0a0503", "#050302", {
          x: p * 0.5,
          y: A * 0.72,
          r: A * 0.9,
          color: hexVersRgba(D, 0.14),
        });
        for (let j = 0; j < 17; j++) {
          for (let F = 0; F < 27; F++) {
            const q = spectreHistorique(u, (16 - j) * 7, Math.round((F / 26) * 95));
            l[j * 27 + F] = melanger(l[j * 27 + F], q ** (0.7 + o.gain * 0.5), 0.16);
          }
        }
        if (y.onsets.length !== m) {
          const j = y.onsets[y.onsets.length - 1];
          if (j && y.onsets.length > m) {
            s.push({
              angle: Math.random() * DEUX_PI,
              born: E,
              strength: j.strength,
            });
            if (s.length > 18) {
              s.shift();
            }
          }
          m = y.onsets.length;
        }
        const R = A * 0.24;
        const _ = Math.sin(b) * p * 0.012;
        const P = (j, F, q) => {
          const w = F / 16;
          const C = p * (0.13 + w * 0.44);
          const S = p / 2 + (j / 26 - 0.5) * 2 * C + _ * (1 - w);
          const U = R + w * A * 0.62 - q * A * (0.1 + w * 0.3) * o.gain;
          return [S, U];
        };
        for (let j = 0; j < 16; j++) {
          for (let F = 0; F < 26; F++) {
            const q = (l[j * 27 + F] + l[j * 27 + F + 1] + l[(j + 1) * 27 + F] + l[(j + 1) * 27 + F + 1]) / 4;
            const [w, C] = P(F, j, l[j * 27 + F]);
            const [S, U] = P(F + 1, j, l[j * 27 + F + 1]);
            const [k, G] = P(F + 1, j + 1, l[(j + 1) * 27 + F + 1]);
            const [X, H] = P(F, j + 1, l[(j + 1) * 27 + F]);
            const Y = borner(q * 1.5);
            const K = Math.round(o.mode) % 3;
            const Z = K === 1 ? O : K === 2 ? M : Y > 0.62 ? L : Y > 0.34 ? M : D;
            v.beginPath();
            v.moveTo(w, C);
            v.lineTo(S, U);
            v.lineTo(k, G);
            v.lineTo(X, H);
            v.closePath();
            v.fillStyle = hexVersRgba(Z, 0.06 + Y * 0.5 * (0.55 + g * 0.5));
            v.fill();
            v.strokeStyle = hexVersRgba(L, 0.05 + Y * 0.2);
            v.lineWidth = 0.5;
            v.stroke();
          }
        }
        s.forEach((j) => {
          const F = E - j.born;
          if (F > 2.4) {
            return;
          }
          const q = 1 - F / 2.4;
          const w = A * (0.2 + j.strength * 0.5);
          v.strokeStyle = hexVersRgba(L, q * 0.65 * j.strength * (0.5 + g * 0.5));
          v.lineWidth = 1 + q * 2.4 * j.strength;
          v.shadowColor = M;
          v.shadowBlur = q * 16 * g;
          v.beginPath();
          for (let C = 0; C <= 12; C++) {
            const S = (C / 12) * w;
            const U = Math.sin(C * 2.1 + j.angle * 7) * 14 * (C / 12);
            const k = p / 2 + Math.cos(j.angle) * S + U;
            const G = R + A * 0.42 - S * 0.55;
            if (C === 0) {
              v.moveTo(k, G);
            } else {
              v.lineTo(k, G);
            }
          }
          v.stroke();
          v.shadowBlur = 0;
        });
        const B = borner(c.rms * 3 + c.low * 1.4);
        const W = v.createLinearGradient(0, R - A * 0.18, 0, R + A * 0.3);
        W.addColorStop(0, "rgba(0,0,0,0)");
        W.addColorStop(0.5, hexVersRgba(M, 0.06 + B * 0.14));
        W.addColorStop(1, "rgba(0,0,0,0)");
        v.fillStyle = W;
        v.fillRect(0, R - A * 0.18, p, A * 0.48);
        legendeBasseDouce(
          v,
          p,
          A,
          c.silence
            ? "silence · le cratère se refroidit"
            : `relief ${Math.round(B * 100)} · ${s.length} fissures récentes`,
          o.name,
        );
      },
    };
  }
  function creerLac() {
    const i = [];
    const f = Array.from(
      {
        length: 90,
      },
      () => ({
        x: Math.random(),
        y: Math.random() * 0.42,
        r: Math.random() * 1.3 + 0.3,
      }),
    );
    let l = 0;
    return {
      draw(s) {
        const { ctx: m, w: r, h: b, history: h, frame: v, preset: p, intensity: A, engine: u, time: c } = s;
        const [o, g, y, E] = p.colors;
        fondDegrade(m, r, b, "#05080e", "#0a0f18");
        const N = b * 0.58;
        f.forEach((P) => {
          const B = 0.35 + Math.abs(Math.sin(c * 0.7 + P.x * 24)) * 0.65;
          m.fillStyle = `rgba(232,238,255,${B * 0.5 * (v.silence ? 1 : 0.55)})`;
          m.fillRect(P.x * r, P.y * N, P.r, P.r);
        });
        if (u.onsets.length !== l) {
          const P = u.onsets[u.onsets.length - 1];
          if (P && u.onsets.length > l) {
            i.push({
              born: c,
              strength: P.strength,
              x: 0.2 + Math.random() * 0.6,
            });
          }
          l = u.onsets.length;
        }
        const L = 96;
        const M = [];
        for (let P = 0; P < L; P++) {
          const B = Math.round((P / (L - 1)) * 95);
          const W = spectreHistorique(h, 0, B) ** (0.6 + p.gain * 0.55);
          const j = 0.25 + (0.5 + Math.sin((P / L) * Math.PI * 2.4 + 1.2) * 0.5) * 0.75;
          M.push(W * j);
        }
        const D = (P) => {
          m.beginPath();
          m.moveTo(0, N);
          for (let B = 0; B < L; B++) {
            const W = (B / (L - 1)) * r;
            const j = M[B];
            const F = P ? Math.sin(c * 1.1 + W * 0.02) * (2 + p.texture * 8) * (0.3 + j) : 0;
            const q = N - j * b * 0.33 + F;
            m.lineTo(W, q);
          }
          m.lineTo(r, N);
          m.closePath();
        };
        D(false);
        const O = m.createLinearGradient(0, N - b * 0.34, 0, N);
        O.addColorStop(0, hexVersRgba(y, 0.55));
        O.addColorStop(1, hexVersRgba(E, 0.85));
        m.fillStyle = O;
        m.fill();
        m.strokeStyle = hexVersRgba(o, 0.4 + A * 0.3);
        m.lineWidth = 0.9;
        m.stroke();
        m.save();
        m.globalAlpha = 0.42;
        D(true);
        const R = m.createLinearGradient(0, N, 0, N + b * 0.34);
        R.addColorStop(0, hexVersRgba(E, 0.65));
        R.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = R;
        m.fill();
        m.restore();
        i.forEach((P) => {
          const B = c - P.born;
          if (B > 4) {
            return;
          }
          const W = 1 - B / 4;
          for (let j = 0; j < 3; j++) {
            const F = (B * 90 + j * 46) * (0.5 + P.strength);
            m.strokeStyle = hexVersRgba(o, (W * 0.3 * P.strength * (0.5 + A * 0.5)) / (1 + j * 0.6));
            m.lineWidth = 0.8;
            m.beginPath();
            m.ellipse(P.x * r, N + F * 0.12, F, F * 0.19, 0, 0, DEUX_PI);
            m.stroke();
          }
        });
        while (i.length > 14) {
          i.shift();
        }
        m.strokeStyle = hexVersRgba(o, 0.22);
        m.lineWidth = 1;
        m.beginPath();
        m.moveTo(0, N + 0.5);
        m.lineTo(r, N + 0.5);
        m.stroke();
        const _ = v.silence ? 0 : borner(v.flatness * 1.6 + v.rms * 1.2);
        legendeBasseDouce(
          m,
          r,
          b,
          v.silence
            ? "silence · le miroir redevient parfait"
            : `eau ${Math.round(_ * 100)} % agitée · ${i.length} gouttes`,
          p.name,
        );
      },
    };
  }

  // Identifiant de la vision → fabrique
  const USINES_SPECTACLES = {
    champ: creerChamp,
    cathedrale: creerCathedrale,
    planetes: creerPlanetes,
    volcan: creerVolcan,
    lac: creerLac,
    aurore: creerAurore,
    fresque: creerFresque,
    eclat: creerEclat,
    souffle: creerSouffle,
    portrait: creerPortrait,
  };

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { USINES_SPECTACLES });
})((window.Sillage = window.Sillage || {}));
