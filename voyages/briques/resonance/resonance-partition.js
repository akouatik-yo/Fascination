// Résonance — partition automatique (tableaux du morceau), directions musicales et pilotage de la scène Lumière selon la musique.
(function (R) {
  "use strict";

  const {
    OPTIONS_SCENE,
    creerHoteLumiere,
    dureeEtape,
    fondreImages,
    imageDeConduite,
    projetExemple,
    rigsEffectifs,
    transformerImage,
  } = R; // ponts
  const { borner01, h, useEffect, useRef } = R; // noyau

  const DIRECTIONS = ["Boréale", "Magma", "Atlantide", "Électrique"];
  const SCENES_AUTOMATIQUES = projetExemple().scenes;
  const TEINTES_DIRECTIONS = [
    [184, 265, 321, 37],
    [345, 16, 43, 278],
    [214, 189, 165, 240],
    [279, 317, 195, 223],
  ];
  const VISIONS_DIRECTIONS = [
    ["nacre", "aurore", "iris", "exode"],
    ["lac", "bspirale", "volcan", "beclairs"],
    ["champ", "bvoile", "bsphere", "cathedrale"],
    ["bondes", "bjulia", "bmandala", "eclat"],
  ];
  // Découpe le morceau en tableaux (6 à 13 s, calés sur les temps et les sections de l'analyse). Chaque tableau reçoit une
  // énergie, une teinte, une vision de Sillage, un mouvement de lumière et une scène, selon la direction musicale choisie.
  function construirePartition(analyse, direction) {
    const r = Array.from(analyse?.beats || []),
      o = analyse?.duration || 96;
    let l = [0],
      s = 60 / (analyse?.tempo.bpm || 120),
      d = Math.min(13, Math.max(6, s * 16, o / 80)),
      f = 0;
    for (; f + d * 1.38 < o; ) {
      let h =
        analyse?.sections.find((b) => b.start >= f + d * 0.66 && b.start < f + d * 1.25)?.start ?? f + d;
      ((f = r.find((b) => b >= h - 0.18 && b <= h + 0.26) ?? h), l.push(f));
    }
    const g = l.map((v, h) => {
        const b = l[h + 1] || o;
        let A = 0,
          M = 0,
          P = 0;
        if (analyse)
          for (let H = Math.floor(v * analyse.fps); H < Math.min(b * analyse.fps, analyse.frameCount); H++)
            ((A += analyse.rmsCurve[H] ** 2), (M += analyse.centroidCurve[H]), P++);
        return { start: v, end: b, power: Math.sqrt(A / (P || 1)), brightness: M / (P || 1) };
      }),
      m = Math.max(1e-4, ...g.map((v) => v.power)),
      p = g.findIndex((v) => v.power === m),
      u = [];
    for (const [v, h] of g.entries()) {
      let b = h.power / m,
        A = analyse?.recurrences.find((D) => D.to >= h.start && D.to < h.end && D.from < h.start - 2),
        M = A && u.find((D) => D.start <= A.from && D.end > A.from),
        P = v === 0 ? 0 : v === p ? 3 : (M?.k ?? (b < 0.45 ? 0 : b > 0.83 ? 2 : 1));
      analyse || (P = v % 4);
      const H = TEINTES_DIRECTIONS[direction][P],
        y =
          SCENES_AUTOMATIQUES[
            [4, direction === 2 ? 3 : 0, direction === 1 ? 2 : 1, direction === 3 ? 3 : 2][P]
          ];
      u.push({
        ...h,
        k: P,
        energy: b,
        hue: H,
        look: y,
        view: VISIONS_DIRECTIONS[direction][P],
        fx: ["tide", "orbit", h.brightness > 1800 ? "cross" : "fan", "rainbow"][P],
        label:
          v === 0
            ? "Ouverture"
            : v === p
              ? "Apogée"
              : M
                ? "Réminiscence"
                : v === g.length - 1
                  ? "Coda"
                  : ["Suspension", "Ascension", "Pulsation", "Éclat"][P],
      });
    }
    return u;
  }
  // Compose à chaque image la scène Lumière du tableau en cours (fondu d'entrée, intensité, battement, montée avant le
  // tableau suivant) et la passe à l'hôte de rendu. Composant sans interface propre : un seul <div class="rs-lighting">.
  // La vision sur l'écran LED du fond de scène : Sillage la dessine dans un canevas hors de la page (creerVisions sans
  // boucle propre), que le rendu de la scène reçoit dans l'image (frame.ecran) : il l'affiche sur l'écran du lieu
  // (LIEUX[lieu].ecran) et sa couleur éclaire la salle, la brume et le sol.
  const LUMIERE_ECRAN = false; // chaîne de lumière de Sillage sur l'écran : mesurée plus lente sans gain visible (voir NOTES)
  function creerEcranLED(engine, obtenir) {
    if (!window.Sillage || !Sillage.creerVisions) return null;
    const toile = document.createElement("canvas");
    let taille = { largeur: 480, hauteur: 270 }, vision = "";
    const visions = Sillage.creerVisions(toile, engine, {
      boucle: false,
      lumiere: LUMIERE_ECRAN,
      taille: () => taille,
      densite: 1,
      obtenirPreset: () => obtenir().preset,
      obtenirIntensite: () => obtenir().intensite,
    });
    return {
      canevas: toile,
      // proportions de l'écran du lieu (rectangle logique [x0, y0, x1, y1]), 480 px de large
      cadrer(rect) {
        if (!rect) return;
        const r = Array.isArray(rect) ? rect : [rect.x0, rect.y0, rect.x1, rect.y1];
        const k = Math.max(0.25, Math.min(1.2, (r[3] - r[1]) / Math.max(1, r[2] - r[0])));
        const t = { largeur: 480, hauteur: Math.round(480 * k) };
        if (t.hauteur !== taille.hauteur) { taille = t; visions.redimensionner(); }
      },
      dessiner(id) {
        if (id !== vision) { vision = id; visions.choisir(id); }
        visions.dessiner();
      },
      detruire() { visions.detruire(); },
    };
  }
  function ScenePartition(n) {
    const i = useRef(null),
      r = useRef(n);
    return (
      (r.current = n),
      useEffect(() => {
        const o = creerHoteLumiere(i.current);
        let ecranLED = null;
        let l,
          s = 0,
          d = "",
          f = 0.6;
        function g(m) {
          l = requestAnimationFrame(g);
          const { engine: p, plan: u, show: v, look: hh, quality: b, level: A, style: M, ecran: surEcran } = r.current;
          if (document.hidden || o.busy || m - s < (b === "eco" ? 48 : 24)) return;
          // la vision sur l'écran LED : dessinée à chaque image de scène (elle bouge même quand la scène se répète)
          if (surEcran && !ecranLED) ecranLED = creerEcranLED(p, () => r.current);
          const P = p.clock(),
            H = p.getAnalysis(),
            y = p.getState().isPlaying || p.keysLive() || p.isMic(), // le micro aussi (« La salle t'écoute »)
            D = p.peek(),
            z = [
              hh?.id,
              v?.id,
              b,
              A,
              P,
              M,
              !!H,
              r.current.index,
              u[r.current.index]?.custom?.id,
              u[r.current.index]?.fx,
            ].join();
          if (!y && P > 0 && d === z) return;
          ((d = z), (s = m));
          const T = y || P ? P : m / 1e3,
            X = { ...OPTIONS_SCENE, quality: b };
          let S = Math.max(
            0,
            u.findIndex((L) => L.end > P),
          );
          P >= u.at(-1).end && (S = u.length - 1);
          const q = u[S],
            F = p.getBeat(),
            k = F.period || 0.5,
            U = y
              ? Math.exp(-6 * (((((T - F.ref) / k) % 1) + 1) % 1)) * Math.min(1, (F.confidence || 0) * 2)
              : 0;
          f += ((y ? Math.min(1, 3.8 * D.rms + D.low * 0.28 + D.onset * 0.25) : 0.65) - f) * 0.36;
          function B(L) {
            let R = hh || L.custom || L.look,
              j = { room: R.room, rigs: rigsEffectifs(R), quality: b, env: { ...X, haze: R.haze } };
            return hh
              ? j
              : L.custom
                ? transformerImage(j, { fx: L.fx, speed: 0.65 }, T)
                : ((j.rigs = j.rigs.map((V, W) => ({
                    ...V,
                    laserMode: "pattern",
                    p: {
                      ...V.p,
                      hue: (L.hue + (W % 3 === 0 ? 58 : W % 3 === 1 ? 0 : 316) + 360) % 360,
                      pattern: [46, 35, 68, 23][L.k],
                    },
                  }))),
                  transformerImage(
                    j,
                    {
                      fx: L.fx,
                      fall: ["flies", "snow", "none", "gold"][L.k],
                      speed: 0.35 + L.energy * 0.8,
                      density: 0.53,
                    },
                    T,
                  ));
          }
          let C = B(q);
          if (v?.cues.length) {
            let L = v.cues.reduce((R, j) => R + dureeEtape(j), 0);
            C = imageDeConduite(v, q.look, (P / (p.getState().duration || 96)) * L, X);
          } else
            !hh &&
              S &&
              P - q.start < 1.3 &&
              (C = fondreImages(B(u[S - 1]), C, (P - q.start) / 1.3, "smooth"));
          let E = u[S + 1]?.energy > q.energy + 0.09 ? borner01(1 - (q.end - P) / 2) : 0;
          ((C.rigs = C.rigs.map((L, R) => ({
            ...L,
            p: {
              ...L.p,
              dim: L.p.dim * (0.46 + 0.76 * f + 0.24 * U + 0.19 * (R % 2 ? D.high : D.low) + 0.24 * E),
              pan: L.p.pan + (hh || v ? 0 : 0.14 * Math.sin(T * 0.7 + R) * f),
              tilt: L.p.tilt - 0.18 * E,
            },
          }))),
            (C.level = A * (H ? Math.min(1, Math.max(0.05, (H.duration - P) / 1.5)) : 1)),
            surEcran && ecranLED && (ecranLED.cadrer(o.ecran(C.lieu || C.room)), ecranLED.dessiner(r.current.vision), (C.ecran = ecranLED.canevas)),
            // la musique pour la foule : énergie, temps (phase du temps en cours), tempo
            (C.musique = y
              ? { energie: Math.min(1, f), temps: F.bpm ? ((((T - F.ref) / k) % 1) + 1) % 1 : undefined, bpm: F.bpm || null }
              : null),
            o.render(T, C));
        }
        return (
          (l = requestAnimationFrame(g)),
          () => {
            (cancelAnimationFrame(l), ecranLED && ecranLED.detruire(), o.close());
          }
        );
      }, []),
      h("div", { className: "rs-lighting", ref: i })
    );
  }
  Object.assign(R, { DIRECTIONS, ScenePartition, construirePartition });
})(window.Resonance);
