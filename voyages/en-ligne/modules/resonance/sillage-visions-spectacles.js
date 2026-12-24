/* Sillage — visions « spectacles » : L'aurore, La fresque, L'éclat, Le souffle, Le portrait, Le champ, La cathédrale,
   Les planètes, Le volcan, Le lac. Chaque fabrique renvoie { draw(contexte) }. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { borner } = interne;
  // depuis sillage-visions-commun.js
  const { DEUX_PI, etiquette, fondDegrade, hexVersRgba, indexHistorique, melanger, rgba, spectreHistorique, spectreN, vif } = interne;
  // depuis sillage-lumiere.js (fond peint, éclairé par la chaîne de lumière)
  // (sans sillage-lumiere.js, un fond uni)
  const poserFond = (o, ...a) => {
    if (interne.poserFond) return interne.poserFond(o, ...a);
    o.ctx.fillStyle = "#04060a";
    o.ctx.fillRect(0, 0, o.w, o.h);
    return false;
  };

  // Les spectacles ne portent plus de légende sur l'image : le titre et la fiche sont dans la scène.
  function legendeBasseDouce() {}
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
    c.width = 16;
    c.height = 256;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, hexVersRgba(teintes[0], 0));
    g.addColorStop(0.1, hexVersRgba(teintes[0], 1));
    g.addColorStop(0.2, hexVersRgba(teintes[1], 0.6));
    g.addColorStop(0.55, hexVersRgba(teintes[2], 0.16));
    g.addColorStop(1, hexVersRgba(teintes[2], 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 16, 256);
    // bords doux : profil en cloche dans la largeur
    const hz = x.createLinearGradient(0, 0, 16, 0);
    hz.addColorStop(0, "rgba(0,0,0,0)");
    hz.addColorStop(0.5, "rgba(0,0,0,1)");
    hz.addColorStop(1, "rgba(0,0,0,0)");
    x.globalCompositeOperation = "destination-in";
    x.fillStyle = hz;
    x.fillRect(0, 0, 16, 256);
    return c;
  }
  // L'aurore : trois rideaux de rayons sur un ciel peint ; chaque rideau écoute une région du spectre,
  // les attaques font courir une vague de lumière le long des plis ; la lumière éclaire les montagnes.
  function creerAurore() {
    const bruit = SimplexNoise.createNoise2D();
    const niveaux = new Float32Array(3);
    const vagues = [];
    const attaques = suivreAttaques();
    let sprites = null;
    let idSprites = "";
    const etoiles = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * 0.6, p: Math.random() * 6.3 }));
    return {
      lumiere: { amb: 0.55, portee: 0.3, halo: 0.38, expo: 0.95, taus: [0.12, 0.8], vignette: 0.3, budget: 3.6e5 },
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
        for (const f of attaques(e)) {
          vagues.push({ t0: u, rideau: Math.floor(Math.random() * 3), force: f, sens: Math.random() < 0.5 ? -1 : 1 });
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
          const largeur = pas * (1.6 + niv * 1.2);
          for (let j = 0; j < n; j++) {
            const x0 = -r * 0.15 + j * pas;
            // plis du rideau : on décale les rayons le long d'une courbe lente
            const pli = bruit(x0 / r * 1.4 + k * 7, u * vitesse) * r * 0.12;
            const x = x0 + pli + bruit(j * 0.05, u * 0.3 + k) * pas * 2;
            const y = base + bruit(x / r * 1.8 + k * 3, u * vitesse * 0.8) * b * 0.07;
            const scint = 0.55 + 0.45 * bruit(j * 0.33 + k * 11, u * 2.4);
            // le rideau n'est pas uniforme : de grands pans lumineux et des trouées qui glissent lentement
            const pan = borner((bruit(x / r * 2.2 + k * 5, u * 0.06 * p.speed) + 0.25) * 1.4);
            let vague = 0;
            for (const w of vagues) {
              if (w.rideau !== k) continue;
              const pos = (w.sens > 0 ? 0 : 1) + w.sens * (u - w.t0) * 0.55;
              const dx = x / r - pos;
              vague += w.force * Math.exp(-dx * dx * 60) * Math.exp(-(u - w.t0) * 0.9);
            }
            // hauteur propre à chaque rayon (sinon le rideau a l'air découpé en blocs)
            const propre = 0.55 + 0.45 * bruit(j * 0.27 + k * 13, u * 0.35);
            const haut = hautMax * (0.22 + niv * 0.7 + vague * 0.35) * (0.55 + 0.45 * pan) * propre * (0.85 + 0.15 * scint);
            const alpha = Math.min(1, (0.1 + niv * 0.75 + vague * 0.9 + nrj * 0.25) * scint * (0.15 + pan) * (1 - loin * 0.4) * (0.55 + A * 0.6) * calme) * 0.2;
            if (alpha < 0.01) continue;
            m.globalAlpha = alpha;
            m.drawImage(sprites[(j + k) % 3], x, y - haut, largeur, haut * 1.04);
            // voile large et doux autour des rayons les plus vifs : le volume du rideau
            if (j % 4 === 0) {
              m.globalAlpha = alpha * 0.07;
              m.drawImage(sprites[0], x - pas * 4, y - haut * 0.8, pas * 9, haut * 0.88);
            }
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
  // ── visions éclairées par la chaîne de lumière (sillage-lumiere.js) ──
  // Petit disque lumineux doux, dessiné une fois et posé par drawImage (fumée, astres, lucioles)
  function spriteDoux(taille = 64) {
    const c = document.createElement("canvas");
    c.width = c.height = taille;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(taille / 2, taille / 2, 0, taille / 2, taille / 2, taille / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.55)");
    g.addColorStop(0.6, "rgba(255,255,255,0.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, taille, taille);
    return c;
  }
  // Teinte un sprite blanc (une fois par couleur)
  function teinterSprite(sprite, c) {
    const t = document.createElement("canvas");
    t.width = sprite.width;
    t.height = sprite.height;
    const x = t.getContext("2d");
    x.drawImage(sprite, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = rgba(c, 1);
    x.fillRect(0, 0, t.width, t.height);
    return t;
  }
  // Attaques nouvelles du moteur depuis la dernière image : [force 0..1]
  // (la liste du moteur est bornée à 120 : on suit l'instant de la dernière attaque vue, pas la longueur)
  function suivreAttaques() {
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

  // Le champ : des lucioles et des graines portées par un vent fait du son, au-dessus d'une prairie de nuit ;
  // la persistance de l'œil tire leurs trajets en fils de lumière, les attaques lèvent des rafales.
  function creerChamp() {
    const bruit = SimplexNoise.createNoise2D();
    const graines = [];
    const attaques = suivreAttaques();
    const rafales = [];
    let couleursId = "";
    let couleurs = null;
    return {
      lumiere: { amb: 0.75, portee: 0.55, halo: 0.55, expo: 1, taus: [0.3, 1.9], budget: 4.2e5, saturation: 1.15, vignette: 0.4 },
      draw(o) {
        const { ctx: b, w: W, h: H, frame: p, preset: A, intensity: u, time: t, dt, engine: e, agc } = o;
        poserFond(o, "prairie", { derive: 0.03, ancreY: 0.8, repli: "#03060c" });
        if (couleursId !== A.id) {
          couleursId = A.id;
          couleurs = [vif(A.colors[1], 0.95, 0.62), vif(A.colors[2], 0.9, 0.6), vif(A.colors[0], 0.6, 0.8), [255, 214, 120]];
        }
        const nrj = agc ? agc.rms : p.rms;
        const n = Math.round(A.density * Math.min(1600, (W * H) / 380));
        while (graines.length < n) graines.push(nouvelle(W, H, true));
        if (graines.length > n) graines.length = n;
        for (const f of attaques(e)) {
          rafales.push({ x: W * (0.2 + Math.random() * 0.6), y: H * (0.25 + Math.random() * 0.45), t0: t, f: 0.5 + f });
          if (rafales.length > 6) rafales.shift();
        }
        const vent = (0.35 + nrj * 2.4) * A.speed * (p.silence ? 0.4 : 1);
        const T = t * 0.05 * A.speed;
        // trajets regroupés par couleur et par niveau : peu d'appels de tracé
        const chemins = [];
        for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) chemins.push([]);
        for (const g of graines) {
          const nx = g.x / W, ny = g.y / H;
          const a = bruit(nx * 1.7 + T, ny * 1.7 - T * 0.7) * Math.PI * 1.6 + bruit(nx * 0.5 - T, ny * 0.5) * 1.2;
          let vx = Math.cos(a) * vent + vent * 0.6;
          let vy = Math.sin(a) * vent * 0.7 - 0.08;
          for (const r of rafales) {
            const age = t - r.t0;
            const dx = g.x - r.x, dy = g.y - r.y;
            const d = Math.hypot(dx, dy) + 30;
            const front = Math.exp(-Math.pow((d - age * W * 0.55) / (W * 0.12), 2)) * Math.exp(-age * 1.2);
            vx += (dx / d) * front * r.f * 9;
            vy += (dy / d) * front * r.f * 9;
          }
          g.vx = melanger(g.vx, vx, 0.12);
          g.vy = melanger(g.vy, vy, 0.12);
          const x0 = g.x, y0 = g.y;
          g.x += g.vx * dt * 60;
          g.y += g.vy * dt * 60;
          g.age += dt;
          if (g.x < -30 || g.x > W + 30 || g.y < -30 || g.y > H + 30 || g.age > g.vie) {
            Object.assign(g, nouvelle(W, H, false));
            continue;
          }
          const niv = borner(spectreN(o, 0, g.bande) * 1.2 * A.gain);
          const clign = 0.55 + 0.45 * Math.sin(t * g.f + g.ph);
          const vie = Math.min(1, g.age * 2, (g.vie - g.age) * 1.5);
          const k = Math.min(3, Math.floor((0.15 + niv * 0.9) * clign * vie * 4));
          chemins[g.c * 4 + k].push(x0, y0, g.x, g.y);
        }
        b.globalCompositeOperation = "lighter";
        b.lineCap = "round";
        for (let c = 0; c < 4; c++) {
          for (let k = 0; k < 4; k++) {
            const l = chemins[c * 4 + k];
            if (!l.length) continue;
            b.strokeStyle = rgba(couleurs[c], (0.08 + k * 0.13) * (0.6 + u * 0.5));
            b.lineWidth = 1.1 + k * 0.55;
            b.beginPath();
            for (let i = 0; i < l.length; i += 4) {
              b.moveTo(l[i], l[i + 1]);
              b.lineTo(l[i + 2] + 0.01, l[i + 3]);
            }
            b.stroke();
          }
        }
        b.globalCompositeOperation = "source-over";
      },
    };
    function nouvelle(W, H, partout) {
      return {
        x: partout ? Math.random() * W : -20 + Math.random() * W * 0.3,
        y: H * (0.08 + Math.random() * 0.86),
        vx: 0, vy: 0, age: 0, vie: 6 + Math.random() * 14,
        bande: Math.floor(Math.random() * 90) + 2,
        c: Math.random() < 0.12 ? 3 : Math.floor(Math.random() * 3),
        f: 1 + Math.random() * 4, ph: Math.random() * 6.3,
      };
    }
  }

  // Les planètes : chaque région du spectre est un astre qui tourne autour d'une étoile ; la persistance trace
  // leurs orbites, les harmoniques s'attirent (un fil de lumière relie deux astres qui sonnent ensemble).
  function creerPlanetes() {
    const astres = Array.from({ length: 8 }, (_, i) => ({ a: Math.random() * DEUX_PI, niv: 0, i }));
    const etoiles = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random(), p: Math.random() * 6.3 }));
    const attaques = suivreAttaques();
    let eruption = 0;
    let sprite = null;
    const teintes = {};
    return {
      lumiere: { amb: 0.6, portee: 0.4, halo: 0.75, expo: 1, taus: [0.2, 1.6], budget: 4.2e5, saturation: 1.2, vignette: 0.45, fond: [0.006, 0.007, 0.016] },
      draw(o) {
        const { ctx: b, w: W, h: H, frame: p, preset: A, intensity: u, time: t, dt, engine: e, agc } = o;
        poserFond(o, "espace", { derive: 0.05, repli: "#02030a" });
        sprite ??= spriteDoux(64);
        const cles = [A.colors[0], A.colors[1], A.colors[2], "#ffd28a", "#8fd0ff", "#ff9bd0", "#b6ff9b", "#ffe9c2"];
        const portrait = H > W * 1.15;
        const cx = W / 2, cy = H / 2;
        const R = Math.min(W, H) * (portrait ? 0.62 : 0.46);
        const incl = 0.38;
        const rot = portrait ? -1.2 : -0.18;
        const nrj = agc ? agc.rms : p.rms;
        for (const f of attaques(e)) eruption = Math.min(1.4, eruption + f * 0.8);
        eruption *= Math.exp(-dt * 2.2);
        b.globalCompositeOperation = "lighter";
        // poussière d'étoiles fixe
        for (const s of etoiles) {
          b.fillStyle = `rgba(210,220,255,${(0.12 + s.r * 0.35) * (0.7 + 0.3 * Math.sin(t * 0.8 + s.p * 9))})`;
          b.fillRect(s.x * W, s.y * H, 1 + s.r, 1 + s.r);
        }
        const pos = (rayon, a) => {
          const x = Math.cos(a) * rayon, y = Math.sin(a) * rayon * incl;
          return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot), Math.sin(a)];
        };
        // orbites, très fines
        b.lineWidth = 1;
        for (let k = 0; k < 8; k++) {
          const rayon = R * (0.2 + k * 0.105);
          b.strokeStyle = `rgba(160,180,230,${0.012 + astres[k].niv * 0.03})`;
          b.beginPath();
          for (let s = 0; s <= 72; s++) {
            const [x, y] = pos(rayon, (s / 72) * DEUX_PI);
            s ? b.lineTo(x, y) : b.moveTo(x, y);
          }
          b.stroke();
        }
        // l'étoile : respire avec la sonie, éruption sur les attaques
        const rs = R * (0.07 + nrj * 0.05 + eruption * 0.05);
        b.globalAlpha = 0.9;
        b.drawImage(teinte("#ffe2b0"), cx - rs * 2.5, cy - rs * 2.5, rs * 5, rs * 5);
        b.globalAlpha = 0.08 + eruption * 0.25;
        b.drawImage(teinte("#ff9a5a"), cx - rs * 6, cy - rs * 6, rs * 12, rs * 12);
        b.globalAlpha = 1;
        // les astres
        const pts = [];
        for (let k = 0; k < 8; k++) {
          const as = astres[k];
          let s = 0;
          const b0 = 4 + k * 11;
          for (let q = b0; q < b0 + 11; q += 2) s += spectreN(o, 0, q);
          as.niv = melanger(as.niv, borner((s / 6) * 1.3 * A.gain), 0.12);
          const rayon = R * (0.2 + k * 0.105);
          as.a += dt * A.speed * (0.5 / Math.pow(0.2 + k * 0.105, 1.5)) * 0.12 * (0.6 + nrj * 1.2);
          const [x, y, z] = pos(rayon, as.a);
          const taille = R * (0.012 + as.niv * 0.04) * (1 + z * 0.15);
          pts.push([x, y, as.niv, k]);
          b.globalAlpha = Math.min(1, 0.35 + as.niv * 0.9) * (0.65 + u * 0.4);
          b.drawImage(teinte(cles[k]), x - taille * 3, y - taille * 3, taille * 6, taille * 6);
          b.globalAlpha = 0.5 + as.niv * 0.5;
          b.drawImage(teinte("#ffffff"), x - taille, y - taille, taille * 2, taille * 2);
        }
        b.globalAlpha = 1;
        // les harmoniques s'attirent : fil entre deux astres forts
        for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
          const f = pts[i][2] * pts[j][2];
          if (f < 0.12) continue;
          b.strokeStyle = `rgba(255,236,210,${Math.min(0.35, (f - 0.12) * 0.9)})`;
          b.lineWidth = 0.8 + f * 1.5;
          b.beginPath();
          b.moveTo(pts[i][0], pts[i][1]);
          b.quadraticCurveTo(cx, cy, pts[j][0], pts[j][1]);
          b.stroke();
        }
        b.globalCompositeOperation = "source-over";
      },
    };
    function teinte(hex) {
      return (teintes[hex] ??= teinterSprite(sprite, vif(hex, 0.85, 0.66)));
    }
  }

  // L'éclat : une vitre sombre se fend sous les attaques (étoile de fêlures, cercles de rupture),
  // la lumière court dans les fissures, puis la matière se recolle lentement.
  function creerEclat() {
    const impacts = [];
    const attaques = suivreAttaques();
    let couleursId = "";
    let c1, c2, c3;
    let fines = 0;
    return {
      lumiere: { amb: 0.85, portee: 0.9, halo: 0.6, expo: 1, taus: [0.1, 0.9], budget: 4.5e5, saturation: 1.1, vignette: 0.45 },
      draw(o) {
        const { ctx: b, w: W, h: H, frame: p, preset: A, intensity: u, time: t, dt, engine: e, agc } = o;
        poserFond(o, "nacre", { derive: 0.04, repli: "#05060a" });
        if (couleursId !== A.id) {
          couleursId = A.id;
          c1 = vif(A.colors[1], 0.9, 0.65);
          c2 = vif(A.colors[2], 0.9, 0.6);
          c3 = [255, 250, 240];
        }
        const nrj = agc ? agc.rms : p.rms;
        const nouveau = (f, petit) => {
          const m = Math.min(W, H);
          impacts.push(fendre(W * (0.12 + Math.random() * 0.76), H * (0.12 + Math.random() * 0.76), m * (petit ? 0.22 : 0.34 + f * 0.38), petit ? 6 : 10 + Math.round(f * 6), t, Math.max(0.35, f), petit));
          if (impacts.length > 34) impacts.shift();
        };
        for (const f of attaques(e)) nouveau(f, f < 0.1);
        // jamais une vitre presque vide : quelques frappes d'avance
        if (impacts.length < 5) { nouveau(0.45, false); impacts[impacts.length - 1].t0 = t - 0.25 - impacts.length * 1.3; }
        // sur une musique calme, de fines fêlures naissent quand même au rythme de l'énergie
        fines += dt * (0.9 + nrj * 4.5);
        if (fines > 1) { fines = 0; nouveau(0.2, true); }
        b.globalCompositeOperation = "lighter";
        b.lineCap = "round";
        for (let n = impacts.length - 1; n >= 0; n--) {
          const im = impacts[n];
          const age = t - im.t0;
          const vie = im.petit ? 8 : 14;
          if (age > vie) { impacts.splice(n, 1); continue; }
          const pousse = Math.min(1, age / 0.22);
          const gueri = Math.pow(1 - age / vie, 1.6);
          // les fissures : un cœur vif, un liseré coloré (la lumière décomposée dans la cassure)
          for (const [coul, larg, al] of [[c2, 5, 0.12], [c1, 2, 0.32], [c3, 0.8, 0.5]]) {
            b.strokeStyle = rgba(coul, al * gueri * (0.6 + im.f * 0.8) * (0.6 + u * 0.5));
            b.lineWidth = larg * (im.petit ? 0.7 : 1);
            b.beginPath();
            for (const s of im.segs) {
              if (s.d > pousse) continue;
              const k = Math.min(1, (pousse - s.d) * 6);
              b.moveTo(s.x1, s.y1);
              b.lineTo(s.x1 + (s.x2 - s.x1) * k, s.y1 + (s.y2 - s.y1) * k);
            }
            b.stroke();
          }
          // le point d'impact
          if (age < 0.6) {
            const g = b.createRadialGradient(im.x, im.y, 0, im.x, im.y, im.r * 0.4);
            g.addColorStop(0, rgba(c3, 0.5 * (1 - age / 0.6) * im.f));
            g.addColorStop(1, rgba(c1, 0));
            b.fillStyle = g;
            b.fillRect(im.x - im.r, im.y - im.r, im.r * 2, im.r * 2);
          }
        }
        b.globalCompositeOperation = "source-over";
      },
    };
    // une étoile de fêlures : des rayons brisés, puis des arcs qui les relient (comme une vitre frappée)
    function fendre(x, y, r, n, t0, f, petit) {
      const segs = [];
      const rayons = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * DEUX_PI + Math.random() * 0.5;
        const pts = [[x, y]];
        let px = x, py = y, aa = a;
        const pas = 6 + Math.round(Math.random() * 4);
        for (let k = 1; k <= pas; k++) {
          aa += (Math.random() - 0.5) * 0.35;
          const l = (r / pas) * (0.6 + Math.random() * 0.8);
          const nx = px + Math.cos(aa) * l, ny = py + Math.sin(aa) * l;
          segs.push({ x1: px, y1: py, x2: nx, y2: ny, d: k / pas });
          pts.push([nx, ny]);
          px = nx; py = ny;
          if (!petit && Math.random() < 0.18) {
            const ab = aa + (Math.random() < 0.5 ? 0.7 : -0.7);
            segs.push({ x1: px, y1: py, x2: px + Math.cos(ab) * l * 1.4, y2: py + Math.sin(ab) * l * 1.4, d: Math.min(1, k / pas + 0.1) });
          }
        }
        rayons.push(pts);
      }
      if (!petit) {
        for (const anneau of [2, 4, 6]) {
          for (let i = 0; i < n; i++) {
            const a = rayons[i][anneau], c = rayons[(i + 1) % n][anneau];
            if (!a || !c || Math.random() < 0.3) continue;
            segs.push({ x1: a[0], y1: a[1], x2: c[0], y2: c[1], d: anneau / 7 + 0.1 });
          }
        }
      }
      return { x, y, r, segs, t0, f, petit };
    }
  }

  // Le souffle : des anneaux de fumée lumineuse montent du centre, gonflés par le son ; chaque temps ou
  // chaque attaque en exhale un nouveau, la sonie les élargit, ils se défont en montant.
  function creerSouffle() {
    const anneaux = [];
    const attaques = suivreAttaques();
    let sprite = null;
    let teinteId = "";
    let sp1, sp2;
    let dernier = 0;
    return {
      lumiere: { amb: 0.6, portee: 0.6, halo: 0.55, expo: 1, taus: [0.15, 1.2], budget: 4e5, saturation: 1.1, vignette: 0.45 },
      draw(o) {
        const { ctx: b, w: W, h: H, frame: p, preset: A, intensity: u, time: t, dt, engine: e, agc } = o;
        poserFond(o, "nacre", { derive: 0.05, repli: "#05060a" });
        sprite ??= spriteDoux(48);
        if (teinteId !== A.id) {
          teinteId = A.id;
          sp1 = teinterSprite(sprite, vif(A.colors[1], 0.7, 0.64));
          sp2 = teinterSprite(sprite, vif(A.colors[2], 0.8, 0.58));
        }
        const nrj = agc ? agc.rms : p.rms;
        const m = Math.min(W, H);
        const exhaler = (f) => {
          anneaux.push({ t0: t, f, a: Math.random() * DEUX_PI, x: W / 2 + (Math.random() - 0.5) * m * 0.08, tilt: 0.28 + Math.random() * 0.12, n: 70 + Math.round(f * 40), ph: Math.random() * 9 });
          if (anneaux.length > 16) anneaux.shift();
          dernier = t;
        };
        for (const f of attaques(e)) if (t - dernier > 0.25) exhaler(0.4 + f * 0.6);
        // la respiration continue : même sans attaque, un anneau toutes les 2,5 s environ
        if (t - dernier > 2.6 - nrj * 1.5) exhaler(0.3 + nrj * 0.5);
        b.globalCompositeOperation = "lighter";
        const base = H * 0.78;
        for (let n = anneaux.length - 1; n >= 0; n--) {
          const an = anneaux[n];
          const age = t - an.t0;
          const vie = 7.5;
          if (age > vie) { anneaux.splice(n, 1); continue; }
          const k = age / vie;
          const y = base - H * 0.62 * (1 - Math.pow(1 - k, 1.7));
          const rx = m * (0.06 + k * 0.32) * (1 + nrj * 0.5) * (0.7 + an.f * 0.5);
          const ry = rx * an.tilt;
          const alpha = Math.min(1, age * 3) * Math.pow(1 - k, 1.3) * (0.1 + an.f * 0.16) * (0.6 + u * 0.5);
          const taille = m * (0.012 + k * 0.035);
          for (let i = 0; i < an.n; i++) {
            const a = (i / an.n) * DEUX_PI + an.a + age * 0.35;
            // le tore se défait : chaque bouffée dérive un peu, de plus en plus
            const turb = Math.sin(a * 3 + an.ph + age * 1.3) * k * 0.25;
            const px = an.x + Math.cos(a) * rx * (1 + turb);
            const py = y + Math.sin(a) * ry * (1 + turb) - k * k * 30 * Math.sin(a * 2 + an.ph);
            const devant = Math.sin(a) > 0;
            b.globalAlpha = alpha * (devant ? 1 : 0.55);
            b.drawImage(i % 3 ? sp1 : sp2, px - taille, py - taille, taille * 2, taille * 2);
          }
        }
        // la bouche : une braise qui respire avec la sonie
        b.globalAlpha = 0.4 + nrj * 0.5;
        const r0 = m * (0.05 + nrj * 0.04);
        b.drawImage(sp2, W / 2 - r0 * 2, base - r0, r0 * 4, r0 * 2);
        b.globalAlpha = 1;
        b.globalCompositeOperation = "source-over";
      },
    };
  }

  // Le portrait : les dernières secondes pliées en une fleur. L'angle est le temps (le présent en haut),
  // la longueur de chaque filament est le niveau, sa couleur le timbre (net → chaud, bruité → froid).
  function creerPortrait() {
    let couleursId = "";
    let chaud, froid, blanc;
    return {
      lumiere: { amb: 0.55, portee: 0.4, halo: 0.35, expo: 1, taus: [0.1, 0.7], budget: 4.5e5, saturation: 1.2, vignette: 0.45 },
      draw(o) {
        const { ctx: b, w: W, h: H, frame: p, preset: A, intensity: u, time: t, history: hist, agc } = o;
        poserFond(o, "nacre", { derive: 0.04, repli: "#05060a" });
        if (couleursId !== A.id) {
          couleursId = A.id;
          chaud = vif(A.colors[1], 0.95, 0.62);
          froid = vif(A.colors[2], 0.85, 0.58);
          blanc = [255, 246, 228];
        }
        const cx = W / 2, cy = H / 2;
        const R = Math.min(W, H) * 0.44;
        const n = Math.min(hist.count, hist.max);
        if (!n) return;
        // contraste : le niveau est lu entre le plus faible et le plus fort des dernières secondes (en dB)
        let lmin = 0, lmax = -120;
        const db = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const v = 20 * Math.log10(hist.levels[indexHistorique(hist, i)] + 1e-6);
          db[i] = v;
          if (v > lmax) lmax = v;
        }
        lmin = lmax - 30;
        b.globalCompositeOperation = "lighter";
        b.lineCap = "round";
        const pointes = [];
        // filaments regroupés en 6 teintes × 3 niveaux
        const lots = Array.from({ length: 18 }, () => []);
        for (let i = 0; i < n; i++) {
          const j = indexHistorique(hist, i);
          const niv = borner(Math.pow(borner((db[i] - lmin) / (lmax - lmin)), 1.6) * A.gain);
          const plat = borner(hist.flatness[j] * 2.5);
          const brillance = borner(hist.centroid[j] / 5000);
          const a = -Math.PI / 2 - (i / hist.max) * DEUX_PI;
          const r0 = R * (0.08 + brillance * 0.18);
          const r1 = r0 + R * (0.06 + niv * 0.8) * (1 - i / hist.max * 0.35);
          const ri = r0 + (r1 - r0) * 0.5;
          const x0 = cx + Math.cos(a) * ri, y0 = cy + Math.sin(a) * ri;
          const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1;
          pointes.push(x1, y1);
          const teinte = Math.min(5, Math.floor(plat * 6));
          const lv = Math.min(2, Math.floor(niv * 3 * (1 - i / hist.max * 0.5)));
          lots[teinte * 3 + lv].push(x0, y0, x1, y1);
        }
        for (let q = 0; q < 18; q++) {
          const l = lots[q];
          if (!l.length) continue;
          const tq = Math.floor(q / 3) / 5, lv = q % 3;
          const c = [chaud[0] + (froid[0] - chaud[0]) * tq, chaud[1] + (froid[1] - chaud[1]) * tq, chaud[2] + (froid[2] - chaud[2]) * tq].map(Math.round);
          b.strokeStyle = rgba(c, (0.035 + lv * 0.05) * (0.6 + u * 0.5));
          b.lineWidth = 0.7 + lv * 0.5;
          b.beginPath();
          for (let i = 0; i < l.length; i += 4) { b.moveTo(l[i], l[i + 1]); b.lineTo(l[i + 2], l[i + 3]); }
          b.stroke();
        }
        // le contour de la corolle, et le présent en haut
        b.strokeStyle = rgba(blanc, 0.22);
        b.lineWidth = 1.1;
        b.beginPath();
        for (let i = 0; i < pointes.length; i += 2) i ? b.lineTo(pointes[i], pointes[i + 1]) : b.moveTo(pointes[i], pointes[i + 1]);
        b.stroke();
        const g = b.createRadialGradient(pointes[0], pointes[1], 0, pointes[0], pointes[1], R * 0.12);
        g.addColorStop(0, rgba(blanc, 0.5 + (agc ? agc.rms : p.rms) * 0.5));
        g.addColorStop(1, rgba(chaud, 0));
        b.fillStyle = g;
        b.fillRect(pointes[0] - R * 0.12, pointes[1] - R * 0.12, R * 0.24, R * 0.24);
        const c0 = b.createRadialGradient(cx, cy, 0, cx, cy, R * 0.2);
        c0.addColorStop(0, rgba(chaud, 0.1 + Math.sin(t * 0.6) * 0.03));
        c0.addColorStop(1, rgba(chaud, 0));
        b.fillStyle = c0;
        b.fillRect(cx - R * 0.2, cy - R * 0.2, R * 0.4, R * 0.4);
        b.globalCompositeOperation = "source-over";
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
