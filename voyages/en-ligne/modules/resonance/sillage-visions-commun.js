/* Sillage — outils communs aux visions : réglage courant (palette de la variation choisie), couleurs, lecture de l'historique,
   fonds, repères et textes dessinés sur le canevas. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { BANDES_SPECTRE } = interne;

  // Réglage courant (palette et caractère de la variation choisie), lu à chaque image par les visions :
  // objet unique, mis à jour sur place pour que les autres fichiers le voient changer.
  const presetCourant = {
    colors: ["#f6ead6", "#ffb27b", "#d9c7a3", "#c9df91"],
    gain: 1,
    density: 1,
    texture: 0.5,
    mode: 0,
  };
  function fixerPresetCourant(i) {
    for (const cle of Object.keys(presetCourant)) delete presetCourant[cle];
    Object.assign(presetCourant, i);
  }
  const melanger = (i, f, l) => i + (f - i) * l;
  const sortieCubique = (i) => 1 - (1 - i) ** 3;
  function hexVersRgba(i, f) {
    const l = i.replace("#", "");
    const s = Number.parseInt(
      l.length === 3
        ? l
            .split("")
            .map((h) => h + h)
            .join("")
        : l,
      16,
    );
    const m = (s >> 16) & 255;
    const r = (s >> 8) & 255;
    const b = s & 255;
    return `rgba(${m}, ${r}, ${b}, ${f})`;
  }
  function indexHistorique(i, f) {
    return (((i.head - 1 - f) % i.max) + i.max) % i.max;
  }
  function niveauHistorique(i, f = 0) {
    if (i.count) {
      return i.levels[indexHistorique(i, Math.min(f, i.count - 1))];
    } else {
      return 0;
    }
  }
  function spectreHistorique(i, f, l, s = BANDES_SPECTRE) {
    const m = indexHistorique(i, Math.min(f, Math.max(0, i.count - 1)));
    return i.spectra[m * s + Math.min(l, s - 1)] ?? 0;
  }
  function fondSombre(i, f, l, s = {}) {
    if (i.fondPeint || i.toutEmission) return; // la chaîne de lumière pose le fond (peint ou uni)
    i.fillStyle = COULEURS.ink;
    i.fillRect(0, 0, f, l);
    const m = s.warm ?? 0.045;
    const r = s.cool ?? 0.035;
    const b = i.createRadialGradient(f * 0.34, l * 0.54, 0, f * 0.34, l * 0.54, Math.max(f, l) * 0.68);
    b.addColorStop(0, `rgba(204, 126, 80, ${m})`);
    b.addColorStop(0.48, `rgba(36, 62, 54, ${r})`);
    b.addColorStop(1, "rgba(3, 5, 4, 0)");
    i.fillStyle = b;
    i.fillRect(0, 0, f, l);
    const h = i.createLinearGradient(0, 0, 0, l);
    h.addColorStop(0, "rgba(255, 250, 235, 0.025)");
    h.addColorStop(0.5, "rgba(0,0,0,0)");
    h.addColorStop(1, "rgba(0,0,0,0.25)");
    i.fillStyle = h;
    i.fillRect(0, 0, f, l);
  }
  function reperesDeCoin(i, f, l, s = 18) {
    i.strokeStyle = "rgba(226, 230, 214, 0.12)";
    i.lineWidth = 1;
    const m = 7;
    i.beginPath();
    i.moveTo(s, s + m);
    i.lineTo(s, s);
    i.lineTo(s + m, s);
    i.moveTo(f - s - m, s);
    i.lineTo(f - s, s);
    i.lineTo(f - s, s + m);
    i.moveTo(s, l - s - m);
    i.lineTo(s, l - s);
    i.lineTo(s + m, l - s);
    i.moveTo(f - s - m, l - s);
    i.lineTo(f - s, l - s);
    i.lineTo(f - s, l - s - m);
    i.stroke();
  }
  function repereCentral(i, f, l, s, m = 1) {
    const r = 0.5 + Math.sin(s * 0.7) * 0.5;
    const b = i.createRadialGradient(f / 2, l / 2, 0, f / 2, l / 2, Math.min(f, l) * 0.42);
    b.addColorStop(0, `rgba(207, 224, 196, ${(0.025 + r * 0.017) * m})`);
    b.addColorStop(0.6, `rgba(98, 137, 117, ${(0.017 + r * 0.011) * m})`);
    b.addColorStop(1, "rgba(0,0,0,0)");
    i.fillStyle = b;
    i.fillRect(0, 0, f, l);
    i.strokeStyle = `rgba(201, 220, 189, ${0.085 + r * 0.03})`;
    i.lineWidth = 1;
    i.beginPath();
    i.moveTo(f * 0.36, l / 2);
    i.lineTo(f * 0.64, l / 2);
    i.stroke();
    i.fillStyle = "rgba(205, 218, 192, 0.45)";
    i.beginPath();
    i.arc(f / 2, l / 2, 1.8 + r * 0.8, 0, Math.PI * 2);
    i.fill();
  }
  // Texte dessiné sur le canevas : lisible sur tablette (11 px au moins, contraste relevé, capitales peu espacées)
  function etiquette(i, f, l, s, m = 11, r = "rgba(225, 229, 214, 0.72)", b = "left", h = 0.6, v = 500) {
    const taille = Math.max(11, m);
    const couleur = r.replace(/rgba\(([^)]*),\s*([0-9.]+)\)$/, (t, c, a) => `rgba(${c}, ${Math.max(0.66, Number(a))})`);
    i.save();
    i.font = `${v} ${taille}px "Helvetica Neue", Avenir, system-ui, sans-serif`;
    i.fillStyle = couleur;
    i.textAlign = b;
    i.textBaseline = "middle";
    if ("letterSpacing" in i) {
      i.letterSpacing = `${Math.min(0.8, h ?? 0)}px`;
    }
    // un voile sombre derrière le texte, pour qu'il reste lisible sur les traits
    i.shadowColor = "rgba(0,0,0,0.85)";
    i.shadowBlur = 4;
    i.fillText(f.toUpperCase(), l, s);
    i.restore();
  }
  function poussiereGraine(i, f, l, s) {
    let m = i;
    const r = [];
    for (let b = 0; b < f; b++) {
      m = (m * 9301 + 49297) % 233280;
      const h = (m / 233280) * l;
      m = (m * 9301 + 49297) % 233280;
      const v = (m / 233280) * s;
      m = (m * 9301 + 49297) % 233280;
      const p = 0.3 + (m / 233280) * 1.2;
      r.push({
        x: h,
        y: v,
        r: p,
        a: 0.08 + (m / 233280) * 0.22,
      });
    }
    return r;
  }

  // Normalisation par la sonie à court terme : une musique calme réagit aussi amplement qu'une musique forte.
  // On vise −17 LUFS ; au-dessous de −58 (silence, souffle), rien n'est amplifié. Une seule par boucle de dessin.
  function creerNormalisation() {
    let db = 0;
    const n = {
      db: 0,
      k: 1,
      rms: 0,
      // spectre de l'historique (0..1, échelle en dB du moteur) relevé du même gain
      spectre(v) {
        if (n.db <= 0.01) return v;
        const b = Math.pow(Math.max(0, v), 1 / 1.35) + n.db / 86;
        return Math.pow(Math.min(1, b), 1.35);
      },
      maj(frame, dt) {
        const st = frame.shortTerm ?? -70;
        const cible = st < -58 ? 0 : Math.min(22, Math.max(0, -17 - st));
        db += (cible - db) * (1 - Math.exp(-Math.min(0.1, dt) / 1.2));
        n.db = db;
        n.k = Math.pow(10, db / 20);
        n.rms = Math.min(1, (frame.rms || 0) * n.k);
        return n;
      },
    };
    return n;
  }

  // spectre de l'historique relevé par la normalisation (o.agc) quand elle existe
  function spectreN(o, age, bande) {
    const v = spectreHistorique(o.history, age, bande);
    return o.agc ? o.agc.spectre(v) : v;
  }
  // une teinte de palette (souvent pastel) rendue vive pour l'émission lumineuse : [r, g, b] 0..255
  function vif(hex, sat = 0.9, lum = 0.6) {
    const n = Number.parseInt(hex.replace("#", ""), 16);
    const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let hh = 0;
    if (mx !== mn) {
      const d = mx - mn;
      hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hh /= 6;
    }
    const q = lum < 0.5 ? lum * (1 + sat) : lum + sat - lum * sat, p = 2 * lum - q;
    const f = (t) => {
      t = (t + 1) % 1;
      return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    };
    return [f(hh + 1 / 3) * 255, f(hh) * 255, f(hh - 1 / 3) * 255].map(Math.round);
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const DEUX_PI = Math.PI * 2;
  function fondDegrade(i, f, l, s, m, r) {
    if (i.fondPeint || i.toutEmission) return; // la chaîne de lumière pose le fond (peint ou uni)
    const b = i.createLinearGradient(0, 0, 0, l);
    b.addColorStop(0, s);
    b.addColorStop(1, m);
    i.fillStyle = b;
    i.fillRect(0, 0, f, l);
    if (r) {
      const h = i.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.r);
      h.addColorStop(0, r.color);
      h.addColorStop(1, "rgba(0,0,0,0)");
      i.fillStyle = h;
      i.fillRect(0, 0, f, l);
    }
  }
  const COULEURS = {
    ink: "#070908",
    bone: "#f1eee2",
    mint: "#9ce6ca",
    ember: "#ffb27b",
    sand: "#d9c7a3",
    sky: "#8ab8c8",
    red: "#ff866d",
  };
  function spectreHistoriqueCourt(i, f, l, s = 64) {
    const m = indexHistorique(i, Math.min(f, Math.max(0, i.count - 1)));
    return i.spectra[m * 96 + Math.round((Math.min(l, 63) * 95) / 63)] ?? 0;
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, {
    COULEURS,
    DEUX_PI,
    creerNormalisation,
    rgba,
    spectreN,
    vif,
    etiquette,
    fixerPresetCourant,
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
  });
})((window.Sillage = window.Sillage || {}));
