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
  // La vision sur l'écran LED du fond de scène (et son reflet sur le sol) : un canevas posé sur le rectangle de l'écran,
  // fondu en « écran » avec la scène, que Sillage dessine (creerVisions sans boucle propre) ; le reflet en est une copie
  // retournée, voilée, qui s'efface vers la salle.
  function creerEcranLED(conteneur, engine, obtenir) {
    if (!window.Sillage || !Sillage.creerVisions) return null;
    const fond = document.createElement("div"), led = document.createElement("canvas"), reflet = document.createElement("canvas");
    fond.className = "rs-led-fond"; // la dalle de l'écran : elle masque un peu le décor derrière, trame de pixels
    led.className = "rs-led";
    reflet.className = "rs-reflet";
    conteneur.append(fond, led, reflet);
    let rect = null;
    const visions = Sillage.creerVisions(led, engine, {
      boucle: false,
      taille: () => ({ largeur: Math.max(64, rect ? rect.w : 320), hauteur: Math.max(36, rect ? rect.h : 180) }),
      densite: 1,
      obtenirPreset: () => obtenir().preset,
      obtenirIntensite: () => obtenir().intensite,
    });
    let vision = "", cle = "";
    const rc = reflet.getContext("2d");
    return {
      // pose les deux canevas d'après le cadrage de la scène ; rend false si le lieu n'a pas d'écran
      placer(hote, lieu) {
        const W = conteneur.clientWidth, H = conteneur.clientHeight;
        const { plafond, sol: ySol } = hote.lignes(lieu), e = hote.ecran(lieu);
        const c = hote.versEcran(800, plafond), f = hote.versEcran(800, ySol);
        if (!c || !f || f.v <= c.v) { led.style.display = reflet.style.display = fond.style.display = "none"; return false; }
        let r;
        if (e) {
          // le lieu déclare son écran (rectangle logique)
          const a = hote.versEcran(e.x0, e.y0), b = hote.versEcran(e.x1, e.y1);
          r = { x: a.u * W, y: a.v * H, w: (b.u - a.u) * W, h: (b.v - a.v) * H };
        } else {
          // sinon : au fond de scène, sous les accroches, au-dessus des têtes, centré sur la scène
          const g = hote.versEcran(0, ySol), d = hote.versEcran(1600, ySol);
          const hauteur = (f.v - c.v) * H, haut = c.v * H + 0.07 * hauteur, bas = f.v * H - 0.42 * hauteur;
          const h = Math.max(20, bas - haut), w = Math.min(h * 2.1, (d.u - g.u) * W * 0.62, W * 0.84);
          r = { x: c.u * W - w / 2, y: haut, w, h: Math.min(h, w / 1.25) };
        }
        const sol = f;
        const k = [r.x, r.y, r.w, r.h, sol && sol.v].map(Math.round).join();
        if (k !== cle) {
          cle = k;
          rect = r;
          for (const el of [led, fond]) Object.assign(el.style, { display: "block", left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
          // le reflet sur le plancher de scène, juste devant le pied du décor (vers les pieds des musiciens)
          const pied = (f.v - c.v) * H, ys = f.v * H - 0.1 * pied, hr = Math.min(r.h * 0.5, 0.24 * pied, H - ys);
          Object.assign(reflet.style, { display: hr > 8 ? "block" : "none", left: r.x + "px", top: ys + "px", width: r.w + "px", height: Math.max(0, hr) + "px" });
          reflet.width = Math.max(1, Math.round(r.w / 2));
          reflet.height = Math.max(1, Math.round(Math.max(1, hr) / 2));
          visions.redimensionner();
        }
        return true;
      },
      dessiner(id) {
        if (id !== vision) { vision = id; visions.choisir(id); }
        visions.dessiner();
        // le reflet : l'écran retourné, écrasé, qui s'efface vers la salle
        if (reflet.style.display !== "none" && led.width) {
          const w = reflet.width, h = reflet.height;
          rc.setTransform(1, 0, 0, -1, 0, h);
          rc.globalCompositeOperation = "copy";
          rc.drawImage(led, 0, led.height * 0.35, led.width, led.height * 0.65, 0, 0, w, h);
          rc.setTransform(1, 0, 0, 1, 0, 0);
          rc.globalCompositeOperation = "destination-in";
          const g = rc.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, "rgba(0,0,0,0.55)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          rc.fillStyle = g;
          rc.fillRect(0, 0, w, h);
          rc.globalCompositeOperation = "source-over";
        }
      },
      cacher() { led.style.display = reflet.style.display = fond.style.display = "none"; cle = ""; },
      canevas: led,
      detruire() { visions.detruire(); led.remove(); reflet.remove(); fond.remove(); },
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
          if (surEcran && !ecranLED) ecranLED = creerEcranLED(i.current, p, () => r.current);
          if (ecranLED && !surEcran) ecranLED.cacher();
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
          if (!y && P > 0 && d === z) {
            if (surEcran && ecranLED && ecranLED.placer(o, hh?.room || "concert")) ecranLED.dessiner(r.current.vision);
            return;
          }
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
            surEcran && ecranLED && (C.ecran = ecranLED.canevas), // lisible par le rendu (texture de l'écran LED)
            o.render(T, C));
          if (surEcran && ecranLED && ecranLED.placer(o, C.lieu || C.room)) ecranLED.dessiner(r.current.vision);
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
