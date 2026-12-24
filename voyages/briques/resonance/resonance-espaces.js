// Résonance — les trois espaces (Écouter, Éclairer, Jouer), la régie plein écran, les expériences,
// et deux utilitaires communs : le filtre One Euro (gestes sans tremblement) et le maintien de l'écran allumé.
(function (R) {
  "use strict";
  const { h, useEffect, useRef, useState, etat, redessiner, ecrireStockage, lireStockage } = R; // noyau

  // ---------------------------------------------------------------------------------------------------------------
  // Filtre One Euro (2012) : lisse un doigt lent sans retarder un geste vif.
  // ---------------------------------------------------------------------------------------------------------------
  function UnEuro({ frequenceMin = 1.4, beta = 0.015, coupureDerivee = 1 } = {}) {
    let x0 = null, d0 = 0, t0 = 0;
    const alpha = (fc, dt) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    return {
      filtrer(x, t = performance.now() / 1000) {
        if (x0 === null) { x0 = x; t0 = t; return x; }
        const dt = Math.max(1e-3, t - t0);
        t0 = t;
        const d = (x - x0) / dt;
        d0 += alpha(coupureDerivee, dt) * (d - d0);
        const fc = frequenceMin + beta * Math.abs(d0);
        x0 += alpha(fc, dt) * (x - x0);
        return x0;
      },
      reinitialiser() { x0 = null; d0 = 0; },
    };
  }
  // un point (x, y) filtré : deux filtres
  function UnEuroPoint(options) {
    const fx = UnEuro(options), fy = UnEuro(options);
    return {
      filtrer(x, y, t) { return { x: fx.filtrer(x, t), y: fy.filtrer(y, t) }; },
      reinitialiser() { fx.reinitialiser(); fy.reinitialiser(); },
    };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Écran allumé (Wake Lock) : pendant une écoute, un spectacle, la régie. Repris au retour sur la page.
  // ---------------------------------------------------------------------------------------------------------------
  const eveil = (() => {
    let verrou = null, voulu = false;
    async function prendre() {
      try {
        if (navigator.wakeLock && !verrou && !document.hidden) {
          verrou = await navigator.wakeLock.request("screen");
          verrou.addEventListener("release", () => (verrou = null));
        }
      } catch { verrou = null; }
    }
    document.addEventListener("visibilitychange", () => { if (voulu && !document.hidden) prendre(); });
    return {
      garder(on) {
        if (on === voulu) return;
        voulu = on;
        if (on) prendre();
        else if (verrou) { verrou.release().catch(() => {}); verrou = null; }
      },
      get actif() { return !!verrou; },
    };
  })();

  // ---------------------------------------------------------------------------------------------------------------
  // Les espaces
  // ---------------------------------------------------------------------------------------------------------------
  const ESPACES = [
    { id: "ecouter", nom: "Écouter" },
    { id: "eclairer", nom: "Éclairer" },
    { id: "jouer", nom: "Jouer" },
  ];
  etat.espace = lireStockage("espace", "ecouter");
  if (!ESPACES.some((e) => e.id === etat.espace)) etat.espace = "ecouter";
  etat.experience = "";
  etat.fusionEcran = lireStockage("ecran", true);
  etat.atelier = etat.espace === "ecouter" ? "" : etat.espace;
  // ouverture directe depuis la boutique de Voyages, sans changer l'espace mémorisé :
  // resonance/index.html#lumiere (Éclairer) ou #sillage (l'atelier d'écoute de Sillage, dans Jouer)
  {
    const cible = (location.hash || "").slice(1);
    if (cible === "lumiere") { etat.espace = "eclairer"; etat.atelier = "eclairer"; }
    else if (cible === "sillage") { etat.espace = "jouer"; etat.experience = "atelier"; etat.atelier = "jouer"; }
  }

  // Change d'espace. Le lecteur se met en pause en quittant Écouter pour Éclairer (Lumière a ses propres musiques).
  function changerEspace(id, options = {}) {
    if (etat.espace === "eclairer" && id !== "eclairer") {
      // l'espace Éclairer enregistre son projet à la fermeture de la page : on lui donne le même signal
      window.dispatchEvent(new Event("pagehide"));
      etat.projetLumiere = R.chargerProjet();
      etat.sceneImposee = etat.conduiteImposee = "";
    }
    if (id === "eclairer") {
      etat.lectureVoulue = false;
      R.moteur.pause();
    }
    etat.espace = id;
    etat.experience = options.experience || "";
    etat.pageLumiere = options.page || "";
    etat.tiroir = "";
    etat.clavierOuvert = !!options.clavier;
    // les raccourcis du lecteur (espace, flèches, F) ne valent que dans Écouter
    etat.atelier = id === "ecouter" ? "" : id;
    if (id !== "jouer" || !options.experience) ecrireStockage("espace", id);
    redessiner();
  }

  // Éclairer : le studio Lumière (Atelier, Console, Conduite, Laser, Catalogue, Spectacles), monté dans la page.
  function EspaceEclairer({ page }) {
    const hote = useRef(null);
    useEffect(() => {
      if (!window.Lumiere || !Lumiere.monter) return undefined;
      const monte = Lumiere.monter(hote.current, { audio: R.optionsAudio(), integre: true, page });
      etat.atelierMonte = monte;
      eveil.garder(true);
      return () => {
        etat.atelierMonte = null;
        monte.demonter();
      };
    }, []);
    useEffect(() => { if (page && etat.atelierMonte) etat.atelierMonte.aller(page); }, [page]);
    return h("div", { className: "rs-eclairer", ref: hote });
  }

  // Sillage complet (atelier d'écoute : galerie, analyse, micro), monté dans la page.
  function AtelierEcoute() {
    const hote = useRef(null);
    useEffect(() => {
      if (!window.Sillage || !Sillage.monter) return undefined;
      const monte = Sillage.monter(hote.current, { audio: R.optionsAudio() });
      eveil.garder(true);
      return () => {
        monte.demonter();
      };
    }, []);
    return h(
      "div",
      { className: "rs-atelier" },
      h("button", { className: "rs-retour", onClick: () => changerEspace("jouer") }, h(R.IconeChevronLeft, null), " Jouer"),
      h("div", { className: "rs-atelier-hote", ref: hote }),
    );
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Jouer : les expériences
  // ---------------------------------------------------------------------------------------------------------------
  const EXPERIENCES = [
    {
      id: "spectacle", titre: "Ta musique en spectacle", image: "orbites",
      texte: "Choisis un morceau sur ton appareil : il est analysé, découpé en tableaux, puis joué en lumières et en visions sur l'écran de la scène.",
    },
    {
      id: "salle", titre: "La salle t'écoute", image: "voix",
      texte: "Le micro s'ouvre : chante, parle, applaudis. Les projecteurs et les visions répondent à ta voix.",
    },
    {
      id: "regie", titre: "Régie", image: "matieres",
      texte: "Les scènes sous tes doigts, en grand : fondus, scène B, groupes, noir général. La Prise enregistre ton jeu pour le rejouer.",
    },
    {
      id: "clavier", titre: "Clavier", image: "aube",
      texte: "Un clavier à plusieurs doigts, quatre timbres et cinq gammes, ou l'improvisation : les visions dessinent ce que tu joues.",
    },
    {
      id: "atelier", titre: "Atelier d'écoute", image: "pluie",
      texte: "Le sillage complet : la galerie des visions, l'analyse détaillée du son, le micro en direct.",
    },
    {
      id: "observatoire", titre: "Observatoire", image: "vide",
      texte: "Les instruments justes et lisibles : niveaux, spectre, stéréo, attente, silences… pour regarder le son tel qu'il est.",
    },
  ];

  function lancerExperience(id, fichier) {
    const moteur = R.moteur;
    if (id === "spectacle") {
      if (!fichier) return;
      etat.attendreAnalyse = true;
      etat.modeScene = "Fusion";
      etat.sceneImposee = etat.conduiteImposee = etat.visionImposee = "";
      changerEspace("ecouter");
      R.importerFichiers([fichier]);
      if (!etat.immersion) R.basculerImmersion();
      R.afficherMessage("Analyse du morceau, puis le spectacle commence");
    } else if (id === "salle") {
      etat.modeScene = "Fusion";
      changerEspace("ecouter");
      moteur.startMic().then(
        () => R.afficherMessage("Le micro est ouvert : la salle t'écoute"),
        (e) => R.afficherMessage(e && e.etat === "sans" ? "Sans micro : un morceau, le clavier ou la démonstration" : "Le micro n'est pas disponible sur cet appareil"),
      );
    } else if (id === "clavier") {
      changerEspace("ecouter", { clavier: true });
    } else if (id === "regie") {
      changerEspace("jouer", { experience: "regie" });
    } else if (id === "atelier") {
      changerEspace("jouer", { experience: "atelier" });
    } else if (id === "observatoire") {
      etat.modeScene = "Sillage";
      changerEspace("ecouter");
      etat.tiroir = "Visions";
      etat.ongletVisions = "observatoire";
      redessiner();
    }
  }

  function EspaceJouer() {
    const fichier = useRef(null);
    if (etat.experience === "regie") return h(VueRegie, null);
    if (etat.experience === "atelier") return h(AtelierEcoute, null);
    const I = R.IMAGES || {};
    return h(
      "div",
      { className: "rs-jouer" },
      h("input", {
        hidden: true, ref: fichier, type: "file", accept: "audio/*,.flac,.opus,.m4a",
        onChange: (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) lancerExperience("spectacle", f); },
      }),
      h("div", { className: "rs-jouer-tete" },
        h("p", { className: "rs-surtitre" }, "Jouer"),
        h("h1", null, "Prends la main sur le son et la lumière"),
      ),
      h(
        "div",
        { className: "rs-cartes" },
        EXPERIENCES.map((x) =>
          h(
            "button",
            {
              key: x.id,
              className: "rs-carte",
              onClick: () => (x.id === "spectacle" ? fichier.current.click() : lancerExperience(x.id)),
            },
            h("span", { className: "rs-carte-image", style: { backgroundImage: I[x.image] ? "url(" + I[x.image] + ")" : "none" } }),
            h("span", { className: "rs-carte-texte" }, h("strong", null, x.titre), h("small", null, x.texte)),
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Régie plein écran : la scène Lumière en grand, la régie générique en feuille sous le pouce.
  // ---------------------------------------------------------------------------------------------------------------
  const CHOREGRAPHIES = [
    ["", "Immobile"], ["tide", "Marée"], ["orbit", "Orbites"], ["fan", "Éventail"], ["cross", "Croisement"],
    ["rainbow", "Prisme"], ["pulse", "Respiration"], ["chase", "Chenillard"],
  ];
  function VueRegie() {
    const scene = useRef(null);
    const panneau = useRef(null);
    const [replie, replier] = useState(false);
    const [chore, choisirChore] = useState(lireStockage("regie.chore", "tide"));
    const [musique, suivreMusique] = useState(lireStockage("regie.musique", true));
    const vivant = useRef({ chore, musique });
    vivant.current = { chore, musique };
    useEffect(() => {
      const moteur = R.moteur;
      const hoteScene = R.creerHoteLumiere(scene.current);
      let look = null, info = { general: 1, noir: false, groupes: {} }, eclair = 0, t = 0, avant = performance.now(), raf = 0, f = 0.6;
      const scenes = () => {
        const p = etat.projetLumiere;
        return p.scenes && p.scenes.length ? p.scenes : R.projetExemple().scenes;
      };
      const regie = window.Lumiere && Lumiere.creerRegie
        ? Lumiere.creerRegie({
            hote: panneau.current,
            scenes,
            appliquer(l, i) { look = l; info = i; },
            actions: [
              { id: "eclair", nom: "Éclair", couleur: "#ffffff", declencher: () => (eclair = 1) },
            ],
            cle: "voyages-resonance-regie",
            surPrise(programme, conduite) {
              // la prise rejoint les conduites de Lumière (espace Éclairer) et la liste des prises de la régie
              if (!conduite) return;
              try {
                const projet = R.chargerProjet();
                projet.shows = [...projet.shows, conduite];
                localStorage.setItem(R.cleProjetLumiere, JSON.stringify(projet));
                etat.projetLumiere = projet;
              } catch {}
              R.afficherMessage("Prise enregistrée : « " + conduite.name + " », dans Éclairer › Conduite");
            },
          })
        : null;
      etat.regie = regie;
      eveil.garder(true);
      function boucle(maintenant) {
        raf = requestAnimationFrame(boucle);
        const dt = Math.min(0.1, (maintenant - avant) / 1000);
        avant = maintenant;
        if (document.hidden || hoteScene.busy || !look) return;
        if (!info.noir) t += dt; // le noir général gèle l'horloge de la scène
        const { chore: fx, musique: suivre } = vivant.current;
        const l = window.Lumiere.interne.console.appliquerGroupes(look, info);
        let image = { room: l.room, rigs: R.rigsEffectifs(l), quality: etat.qualite, env: { ...R.OPTIONS_SCENE, haze: l.haze } };
        if (fx) image = R.transformerImage(image, { fx, speed: 0.7 }, t);
        // la musique du lecteur (ou le micro) module les intensités
        const ecoute = suivre && (moteur.getState().isPlaying || moteur.isMic() || moteur.keysLive());
        const d = moteur.peek();
        f += ((ecoute ? Math.min(1, 3.8 * d.rms + d.low * 0.28 + d.onset * 0.25) : 0.75) - f) * 0.3;
        if (ecoute) image.rigs = image.rigs.map((r, i) => ({ ...r, p: { ...r.p, dim: r.p.dim * (0.5 + 0.7 * f + 0.2 * (i % 2 ? d.high : d.low)) } }));
        image.musique = ecoute ? { energie: Math.min(1, f), bpm: moteur.getBeat().bpm || null } : null; // la foule suit la musique
        image.level = info.noir ? 0 : info.general * (1 + eclair * 1.6);
        if (eclair) {
          image.rigs = image.rigs.map((r) => ({ ...r, p: { ...r.p, dim: Math.min(1, r.p.dim + eclair * 0.8) } }));
          eclair = Math.max(0, eclair - dt * 3.2);
        }
        hoteScene.render(t, image);
      }
      raf = requestAnimationFrame(boucle);
      return () => {
        cancelAnimationFrame(raf);
        if (regie) regie.detruire();
        etat.regie = null;
        hoteScene.close();
      };
    }, []);
    const reglage = (cle, v, fn) => { fn(v); ecrireStockage(cle, v); };
    return h(
      "div",
      { className: "rs-regie" + (replie ? " rs-replie" : "") },
      h("div", { className: "rs-regie-scene", ref: scene }),
      h(
        "div",
        { className: "rs-regie-barre" },
        h("button", { className: "rs-retour", onClick: () => changerEspace("jouer") }, h(R.IconeChevronLeft, null), " Jouer"),
        h(
          "select",
          { "aria-label": "Mouvement des projecteurs", value: chore, onChange: (e) => reglage("regie.chore", e.target.value, choisirChore) },
          CHOREGRAPHIES.map(([id, nom]) => h("option", { key: id, value: id }, nom)),
        ),
        h(
          "button",
          { className: musique ? "rs-on" : "", onClick: () => reglage("regie.musique", !musique, suivreMusique), title: "Les intensités suivent la musique du lecteur ou le micro" },
          "Suivre la musique",
        ),
      ),
      h(
        "section",
        { className: "rs-feuille" },
        h("button", { className: "rs-poignee", "aria-label": replie ? "Déplier la régie" : "Replier la régie", onClick: () => replier(!replie) }, h("i", null)),
        h("div", { className: "rs-regie-panneau", ref: panneau }),
      ),
    );
  }

  Object.assign(R, { UnEuro, UnEuroPoint, eveil, ESPACES, changerEspace, EspaceEclairer, EspaceJouer, VueRegie, lancerExperience });
})(window.Resonance);
