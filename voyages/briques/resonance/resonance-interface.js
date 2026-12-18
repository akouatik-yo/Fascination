// Résonance — coquille de l'application : en-tête et trois espaces (Écouter, Éclairer, Jouer) ; dans Écouter, le lecteur,
// la scène (visions, Fusion, scène seule) et les tiroirs Musique, Visions, Spectacle, Mixage, Lecture, Crédits.
(function (R) {
  "use strict";
  const {
    Fragment,
    ecrireStockage,
    etat,
    formaterDuree,
    h,
    memo,
    redessiner,
    render,
    useEffect,
    useMemo,
    useRef,
    useState,
  } = R; // noyau
  const {
    accesAudio,
    afficherMessage,
    basculerFavori,
    basculerImmersion,
    basculerLecture,
    changerMixage,
    changerTitre,
    changerVolume,
    chargerTitre,
    choisirListe,
    exporterM3U8,
    fichiersEnAttente,
    importerFichiers,
    lireListeM3U,
    moteur,
    retourArriere,
    sauverBibliotheque,
    titresDeLaListe,
  } = R; // bibliotheque
  const {
    IconeArrowDown,
    IconeArrowUp,
    IconeAudioLines,
    IconeChevronLeft,
    IconeChevronRight,
    IconeEllipsis,
    IconeEye,
    IconeInfo,
    IconeMic,
    IconeFolderOpen,
    IconeHeart,
    IconeListMusic,
    IconeMaximize2,
    IconeMinimize2,
    IconeOrbit,
    IconePause,
    IconePiano,
    IconePlay,
    IconePlus,
    IconeRepeat,
    IconeRepeat1,
    IconeSettings2,
    IconeShuffle,
    IconeSkipBack,
    IconeSkipForward,
    IconeSlidersHorizontal,
    IconeSparkles,
    IconeTrash2,
    IconeVolume2,
    IconeVolumeX,
    IconeX,
  } = R; // icones
  const { DIRECTIONS, ScenePartition, construirePartition } = R; // partition
  const { HoteVisions, catalogueVisions, optionsAudio, presetsMilkdrop, presetsVisions } = R; // ponts
  const { LICENCES_TIERCES } = R; // licences
  const { Clavier } = R; // clavier
  const { FREQUENCES_EGALISEUR, MIXAGE_PAR_DEFAUT, PRESETS_EGALISEUR } = R; // moteur
  const { ESPACES, EspaceEclairer, EspaceJouer, changerEspace, eveil } = R; // espaces
  const IMAGES = R.IMAGES || {};
  // pochettes générées des musiques de l'appareil
  const POCHETTES = { orbites: "orbites", aube: "aube", pluie: "pluie", impacts: "matieres", voix: "voix", piece: "vide" };
  // noms affichés des trois modes de la scène (les valeurs gardées restent celles d'origine)
  const MODES = [["Sillage", "Visions"], ["Fusion", "Fusion"], ["Lumière", "Scène"]];

  function Pochette({ t: n }) {
    const image = n.cover || (n.demo && IMAGES[POCHETTES[n.id]]);
    return h(
      "div",
      {
        className: "rs-cover",
        style: {
          backgroundImage: image ? "url(" + image + ")" : void 0,
          "--h": etat.bibliotheque.indexOf(n) * 51 + 176 + "deg",
        },
      },
      !image && h(IconeAudioLines, null),
    );
  }
  // Tiroir Visions : la galerie des visions de Sillage, et l'Observatoire (instruments), hors du voyage automatique.
  function TiroirVisions({ idVision }) {
    const onglet = etat.ongletVisions || "visions";
    const familles = {};
    for (const v of catalogueVisions) {
      if (v.family === "echo" || v.id === "milkdrop" && onglet !== "observatoire") continue; // variantes : fondues avec leur original
      if ((onglet === "observatoire") !== R.estObservatoire(v)) continue;
      const nom = R.famillesVisions[v.family] || v.family || "Visions";
      (familles[nom] = familles[nom] || []).push(v);
    }
    const choisir = (id) => {
      etat.visionImposee = id;
      etat.variationVision = 0;
      if (etat.modeScene === "Lumière") etat.modeScene = "Sillage";
      redessiner();
    };
    return h(
      Fragment,
      null,
      h(
        "div",
        { className: "rs-row rs-onglets" },
        [["visions", "Visions"], ["observatoire", "Observatoire"]].map(([id, nom]) =>
          h("button", { key: id, className: onglet === id ? "rs-on" : "", onClick: () => ((etat.ongletVisions = id), redessiner()) }, nom),
        ),
      ),
      onglet === "visions"
        ? h(
            "button",
            { className: "rs-auto " + (!etat.visionImposee ? "rs-on" : ""), onClick: () => choisir("") },
            h(IconeSparkles, null),
            " Voyage automatique · selon la musique",
          )
        : h("p", null, "Des instruments pour regarder le son tel qu'il est. Ils ne passent pas dans le voyage automatique."),
      Object.entries(familles).map(([famille, liste]) =>
        h(
          Fragment,
          { key: famille },
          h("h3", null, famille),
          h(
            "div",
            { className: "rs-galerie" },
            liste.map((v) =>
              h(
                "button",
                { key: v.id, className: v.id === idVision && etat.visionImposee ? "rs-on" : "", onClick: () => choisir(v.id) },
                h("strong", null, v.name),
                v.eyebrow && h("small", null, v.eyebrow),
              ),
            ),
          ),
        ),
      ),
    );
  }
  // En-tête commun aux trois espaces : emblème, nom, navigation entre les espaces.
  function Tete({ fin }) {
    return h(
      "header",
      { className: "rs-tete" },
      h(
        "button",
        { className: "rs-marque", onClick: () => changerEspace("ecouter"), "aria-label": "Résonance · Écouter" },
        IMAGES.embleme ? h("img", { src: IMAGES.embleme, alt: "" }) : h(IconeAudioLines, null),
        h("span", null, "Résonance"),
      ),
      h(
        "nav",
        { className: "rs-espaces", "aria-label": "Espaces" },
        ESPACES.map((e) =>
          h(
            "button",
            {
              key: e.id,
              "data-espace": e.id,
              "aria-current": etat.espace === e.id ? "page" : undefined,
              onClick: () => changerEspace(e.id),
            },
            e.nom,
          ),
        ),
      ),
      h("div", { className: "rs-tete-fin" }, fin),
    );
  }
  const FormeOnde = memo(function ({ analysis: i }) {
    let r = useMemo(() => {
      let o = i?.rmsCurve,
        l = 420,
        s = o ? Math.max(0.001, ...o) : 1;
      return Array.from({ length: l }, (d, f) => {
        let g = o
            ? o[Math.floor((f * o.length) / l)] / s
            : 0.23 + 0.12 * Math.sin(f * 0.27) * Math.cos(f * 0.05),
          m = 1 + Math.sqrt(g || 0) * 17;
        return "M" + f * 3 + " " + (20 - m) + "v" + 2 * m;
      }).join("");
    }, [i]);
    return h(
      "svg",
      { viewBox: "0 0 1260 40", preserveAspectRatio: "none" },
      h("path", { d: r, stroke: "currentColor", strokeWidth: "2" }),
    );
  });
  // Application : lecteur (en-tête, scène, frise, commandes), tiroirs Musique / Spectacle / Mixage / Lecture / Studio.
  // L'état vit dans `etat` (resonance-bibliotheque.js) ; ce composant se redessine par R.majInterface().
  function Application() {
    const [, majTick] = useState(0);
    R.majInterface = () => majTick((j) => j + 1);
    const [recherche, definirRecherche] = useState(""),
      [nomNouvelleListe, definirNomNouvelleListe] = useState(""),
      [listeCibleId, definirListeCibleId] = useState(""),
      [controlesVisibles, definirControlesVisibles] = useState(!0),
      minuterieControles = useRef(),
      refFichier = useRef(),
      montrerControles = () => {
        (definirControlesVisibles(!0),
          clearTimeout(minuterieControles.current),
          (minuterieControles.current = setTimeout(() => definirControlesVisibles(!1), 2700)));
      },
      etatMoteur = moteur.getState(),
      temps = etat.lectureImpossible || etat.preparation ? 0 : etatMoteur.currentTime,
      duree =
        etat.lectureImpossible || etat.preparation
          ? etat.titreCourant.duration || 1
          : etatMoteur.duration || etat.titreCourant.duration || 1,
      enLecture = etatMoteur.isPlaying,
      tableaux = useMemo(
        () =>
          construirePartition(etat.analyse, etat.direction).map((j, V) => ({
            ...j,
            ...etat.retouches[etat.titreCourant.id]?.[V],
            custom: etat.projetLumiere.scenes.find(
              (W) => W.id === etat.retouches[etat.titreCourant.id]?.[V]?.lookId,
            ),
          })),
        [etat.analyse, etat.direction, etat.retouches, etat.titreCourant, etat.projetLumiere],
      ),
      indexTableau = Math.max(
        0,
        tableaux.findIndex((j) => j.end > temps),
      ),
      tableau = tableaux[indexTableau],
      idVision = etat.visionImposee || tableau.view,
      variations = idVision === "milkdrop" ? presetsMilkdrop : presetsVisions[idVision],
      variation = variations[etat.variationVision] || variations[0],
      titres = titresDeLaListe(),
      listeActive = etat.listes.find((j) => j.id === etat.fileActive),
      listeCible = etat.listes.find((j) => j.id === listeCibleId) || etat.listes[0],
      sceneChoisie = etat.projetLumiere.scenes.find((j) => j.id === etat.sceneImposee),
      conduiteChoisie = etat.projetLumiere.shows.find((j) => j.id === etat.conduiteImposee),
      ouvrirTiroir = (j) => {
        ((etat.tiroir = etat.tiroir === j ? "" : j), redessiner());
      },
      changerMode = (j) => {
        ((etat.modeScene = j), ecrireStockage("mode", j), redessiner());
      },
      boutonTiroir = (j, V) =>
        h(
          "button",
          {
            className: etat.tiroir === j ? "rs-on" : "",
            "aria-label": j,
            title: j,
            onClick: () => ouvrirTiroir(j),
          },
          h(V, null),
          h("span", null, j),
        ),
      boutonIcone = (j, V, W, N = !1) =>
        h("button", { className: N ? "rs-on" : "", title: j, "aria-label": j, onClick: W }, h(V, null)),
      curseur = (j, V, W, N, Z, G, Y = "") =>
        h(
          "label",
          { className: "rs-slider" },
          j,
          h("input", {
            type: "range",
            min: W,
            max: N,
            step: Z,
            value: V,
            onInput: (_) => G(+_.target.value),
          }),
          h("b", null, V, Y),
        );
    function retoucher(j, V) {
      ((etat.retouches = {
        ...etat.retouches,
        [etat.titreCourant.id]: {
          ...etat.retouches[etat.titreCourant.id],
          [j]: { ...etat.retouches[etat.titreCourant.id]?.[j], ...V },
        },
      }),
        ecrireStockage("edits", etat.retouches),
        redessiner());
    }
    function ouvrirAtelier(j) {
      ((etat.lectureVoulue = !1),
        moteur.pause(),
        (etat.clavierOuvert = !1),
        (etat.atelier = j),
        redessiner());
    }
    // écran allumé pendant une écoute, en immersion, et dans Éclairer et Jouer (géré par leurs vues)
    useEffect(() => {
      if (etat.espace === "ecouter") eveil.garder(enLecture || etat.immersion || moteur.isMic());
    });
    if (etat.espace !== "ecouter")
      return h(
        "div",
        { className: "rs-app", "data-espace": etat.espace },
        !(etat.espace === "jouer" && etat.experience) && h(Tete, null),
        etat.espace === "eclairer" ? h(EspaceEclairer, { page: etat.pageLumiere }) : h(EspaceJouer, null),
        etat.message && h("div", { className: "rs-toast" }, etat.message),
      );
    return (
      (moteur.dark = etat.modeScene === "Lumière"),
      (moteur.pixels = etat.qualite === "eco" ? 44e4 : etat.qualite === "fine" ? 25e5 : 12e5),
      useEffect(() => {
        window.Android?.playing(enLecture, etat.titreCourant.name, etat.titreCourant.artist);
      }, [enLecture, etat.titreCourant]),
      h(
            "main",
            {
              "data-espace": "ecouter",
              className:
                "rs-player rs-app " +
                (etat.immersion ? "rs-full " : "") +
                (etat.immersion && !controlesVisibles ? "rs-quiet" : ""),
              onPointerMove: montrerControles,
              onPointerDown: montrerControles,
              onDragOver: (j) => j.preventDefault(),
              onDrop: (j) => {
                (j.preventDefault(), importerFichiers(j.dataTransfer.files));
              },
            },
            h("input", {
              hidden: !0,
              ref: refFichier,
              multiple: !0,
              type: "file",
              accept: "audio/*,.flac,.opus,.m4a",
              onChange: (j) => {
                (importerFichiers(j.target.files), (j.target.value = ""));
              },
            }),
            h(Tete, {
              fin: h(
                Fragment,
                null,
                h("nav", { className: "rs-tiroirs" },
                  boutonTiroir("Musique", IconeListMusic),
                  boutonTiroir("Visions", IconeEye),
                  boutonTiroir("Spectacle", IconeOrbit),
                  boutonTiroir("Mixage", IconeSlidersHorizontal),
                  boutonTiroir("Crédits", IconeInfo),
                ),
                h(
                  "button",
                  { className: "rs-import", onClick: () => refFichier.current.click(), "aria-label": "Ouvrir un son", title: "Ouvrir un son de ton appareil" },
                  h(IconePlus, null),
                  h("span", null, "Ouvrir un son"),
                ),
              ),
            }),
            h(
              "section",
              { className: "rs-screen rs-" + etat.modeScene },
              etat.modeScene !== "Sillage" &&
                h(ScenePartition, {
                  engine: moteur,
                  plan: tableaux,
                  show: conduiteChoisie,
                  look: sceneChoisie,
                  quality: etat.qualite,
                  level: etat.intensite,
                  style: etat.direction,
                  index: indexTableau,
                  // Fusion : la vision sur l'écran LED du fond de scène (et son reflet), ou en voile devant la scène
                  ecran: etat.modeScene === "Fusion" && etat.fusionEcran,
                  vision: idVision === "milkdrop" ? "nacre" : idVision,
                  preset: variation,
                  intensite: etat.intensite,
                }),
              etat.modeScene !== "Lumière" && !(etat.modeScene === "Fusion" && etat.fusionEcran) && h(HoteVisions, {
                engine: moteur,
                isPlaying: enLecture,
                currentTime: temps,
                viewId: moteur.dark ? "meters" : idVision,
                intensity: etat.intensite,
                viewPreset: moteur.dark
                  ? presetsVisions.meters[0]
                  : idVision === "milkdrop"
                    ? presetsVisions.milkdrop[etat.variationVision % presetsVisions.milkdrop.length]
                    : variation,
                presetId: variation.id,
              }),
              h(
                "div",
                { className: "rs-hud" },
                h(
                  "button",
                  { className: "rs-cue", onClick: () => ouvrirTiroir("Spectacle") },
                  h("i", null),
                  " ",
                  conduiteChoisie?.name || sceneChoisie?.name || DIRECTIONS[etat.direction],
                  " ",
                  h("em", null, " / "),
                  " ",
                  tableau.label,
                ),
                h(
                  "div",
                  { className: "rs-modes" },
                  MODES.map(([j, nom]) =>
                    h(
                      "button",
                      { className: etat.modeScene === j ? "rs-on" : "", onClick: () => changerMode(j), key: j },
                      nom,
                    ),
                  ),
                  etat.modeScene === "Fusion" &&
                  h(
                    "button",
                    {
                      className: "rs-fusion-choix",
                      title: "La vision sur l'écran du fond de scène, ou en voile devant toute la scène",
                      onClick: () => ((etat.fusionEcran = !etat.fusionEcran), ecrireStockage("ecran", etat.fusionEcran), redessiner()),
                    },
                    etat.fusionEcran ? "Sur l'écran" : "En voile",
                  ),
                ),
                boutonIcone("Immersion", etat.immersion ? IconeMinimize2 : IconeMaximize2, basculerImmersion),
              ),
            ),
            etat.clavierOuvert && h(Clavier, { engine: moteur }),
            h(
              "footer",
              null,
              h(
                "div",
                { className: "rs-timeline" },
                h("time", null, formaterDuree(temps)),
                h(
                  "div",
                  { className: "rs-wave" },
                  h(FormeOnde, { analysis: etat.analyse }),
                  h(
                    "div",
                    {
                      className: "rs-played",
                      style: { clipPath: "inset(0 " + (100 - (100 * temps) / duree) + "% 0 0)" },
                    },
                    h(FormeOnde, { analysis: etat.analyse }),
                  ),
                  etat.analyse &&
                    tableaux.map((j, V) =>
                      h("i", {
                        style: {
                          left: (j.start / duree) * 100 + "%",
                          width: ((j.end - j.start) / duree) * 100 + "%",
                          background: "hsl(" + j.hue + " 80% 66%)",
                        },
                        key: V,
                      }),
                    ),
                  [etat.boucleA, etat.boucleB].map(
                    (j, V) =>
                      j != null &&
                      h("u", { style: { left: (j / duree) * 100 + "%" }, key: V }, V ? "B" : "A"),
                  ),
                  h("input", {
                    "aria-label": "Position",
                    type: "range",
                    min: "0",
                    max: duree,
                    step: ".01",
                    value: temps,
                    disabled: etat.preparation || etat.lectureImpossible,
                    onInput: (j) => moteur.seek(+j.target.value),
                  }),
                ),
                h("time", null, formaterDuree(duree)),
              ),
              h(
                "div",
                { className: "rs-deck" },
                h(
                  "div",
                  { className: "rs-now" },
                  h(Pochette, { t: etat.titreCourant }),
                  h(
                    "button",
                    { onClick: () => ouvrirTiroir("Musique") },
                    h("strong", null, etat.titreCourant.name),
                    h(
                      "small",
                      null,
                      etat.preparation
                        ? "Préparation…"
                        : etat.progressionAnalyse < 0
                          ? "Analyse indisponible"
                          : etat.analyse
                            ? etat.titreCourant.artist
                            : "Analyse · " + Math.round(etat.progressionAnalyse * 100) + " %",
                    ),
                  ),
                  boutonIcone(
                    "Favori",
                    IconeHeart,
                    () => basculerFavori(etat.titreCourant),
                    etat.favoris.includes(etat.titreCourant.id),
                  ),
                ),
                h(
                  "div",
                  { className: "rs-transport" },
                  boutonIcone(
                    "Aléatoire",
                    IconeShuffle,
                    () => {
                      ((etat.aleatoire = !etat.aleatoire), choisirListe(etat.fileActive));
                    },
                    etat.aleatoire,
                  ),
                  boutonIcone("Précédent", IconeSkipBack, () => changerTitre(-1)),
                  h(
                    "button",
                    {
                      className: "rs-play",
                      "aria-label":
                        enLecture || ((etat.preparation || etat.enAttenteAnalyse) && etat.lectureVoulue)
                          ? "Pause"
                          : "Lecture",
                      onClick: basculerLecture,
                    },
                    enLecture || ((etat.preparation || etat.enAttenteAnalyse) && etat.lectureVoulue)
                      ? h(IconePause, null)
                      : h(IconePlay, null),
                  ),
                  boutonIcone("Suivant", IconeSkipForward, () => changerTitre()),
                  boutonIcone(
                    ["Répétition désactivée", "Répéter la liste", "Répéter ce titre"][etat.repetition],
                    etat.repetition === 2 ? IconeRepeat1 : IconeRepeat,
                    () => {
                      ((etat.repetition = (etat.repetition + 1) % 3), redessiner());
                    },
                    !!etat.repetition,
                  ),
                ),
                h(
                  "div",
                  { className: "rs-sound" },
                  boutonIcone(
                    "Clavier",
                    IconePiano,
                    () => {
                      ((etat.clavierOuvert = !etat.clavierOuvert), (etat.tiroir = ""), redessiner());
                    },
                    etat.clavierOuvert,
                  ),
                  boutonIcone(
                    "Couper ou rétablir le son",
                    etat.muet || !etat.volumeMemorise ? IconeVolumeX : IconeVolume2,
                    () => {
                      ((etat.muet = !etat.muet), moteur.setVolume(etat.muet ? 0 : etat.volumeMemorise));
                    },
                  ),
                  h("input", {
                    "aria-label": "Volume",
                    type: "range",
                    min: "0",
                    max: "1",
                    step: ".01",
                    value: etat.muet ? 0 : etat.volumeMemorise,
                    onInput: (j) => changerVolume(+j.target.value),
                  }),
                  boutonIcone("Lecture et minuterie", IconeEllipsis, () => ouvrirTiroir("Lecture")),
                ),
              ),
              h(
                "nav",
                { className: "rs-outils" },
                boutonTiroir("Musique", IconeListMusic),
                boutonTiroir("Visions", IconeEye),
                boutonTiroir("Spectacle", IconeOrbit),
                boutonTiroir("Mixage", IconeSlidersHorizontal),
                boutonTiroir("Crédits", IconeInfo),
              ),
            ),
            etat.tiroir &&
              h(
                "aside",
                { className: "rs-drawer" },
                h(
                  "div",
                  { className: "rs-head" },
                  h("h2", null, etat.tiroir),
                  boutonIcone("Fermer", IconeX, () => ouvrirTiroir("")),
                ),
                h(
                  "div",
                  { className: "rs-scroll" },
                  etat.tiroir === "Musique" &&
                    h(
                      Fragment,
                      null,
                      h(
                        "div",
                        { className: "rs-row" },
                        h(
                          "select",
                          {
                            "aria-label": "Liste de lecture",
                            value: etat.fileActive,
                            onChange: (j) => {
                              (choisirListe(j.target.value), definirRecherche(""));
                            },
                          },
                          h("option", { value: "all" }, "Bibliothèque"),
                          h("option", { value: "fav" }, "Favoris"),
                          etat.listes.map((j) => h("option", { value: j.id, key: j.id }, j.name)),
                        ),
                        boutonIcone("Ajouter des fichiers", IconeFolderOpen, () =>
                          refFichier.current.click(),
                        ),
                        listeActive &&
                          boutonIcone("Supprimer la liste", IconeTrash2, () => {
                            confirm("Supprimer cette liste ?") &&
                              ((etat.listes = etat.listes.filter((j) => j !== listeActive)),
                              choisirListe("all"),
                              sauverBibliotheque());
                          }),
                      ),
                      h(
                        "div",
                        { className: "rs-row" },
                        h("input", {
                          placeholder: "Nouvelle liste",
                          value: nomNouvelleListe,
                          onInput: (j) => definirNomNouvelleListe(j.target.value),
                        }),
                        boutonIcone("Créer", IconePlus, () => {
                          if (!nomNouvelleListe.trim()) return;
                          let j = String(Date.now());
                          (etat.listes.push({ id: j, name: nomNouvelleListe.trim(), ids: [] }),
                            definirListeCibleId(j),
                            definirNomNouvelleListe(""),
                            choisirListe("all"),
                            sauverBibliotheque(),
                            afficherMessage("Liste créée · ajoute des titres avec +"));
                        }),
                      ),
                      listeCible &&
                        h(
                          "div",
                          { className: "rs-row" },
                          "Ajouter à",
                          h(
                            "select",
                            { value: listeCible.id, onChange: (j) => definirListeCibleId(j.target.value) },
                            etat.listes.map((j) => h("option", { value: j.id, key: j.id }, j.name)),
                          ),
                        ),
                      h("input", {
                        placeholder: "Rechercher un titre, artiste, album…",
                        value: recherche,
                        onInput: (j) => definirRecherche(j.target.value),
                      }),
                      h(
                        "h3",
                        null,
                        titres.length,
                        " titre",
                        titres.length !== 1 ? "s" : "",
                        " · ",
                        formaterDuree(titres.reduce((j, V) => j + (V.duration || 0), 0)),
                        " mesurées",
                      ),
                      titres.map(
                        (j, V) =>
                          [j.name, j.artist, j.album]
                            .join(" ")
                            .toLowerCase()
                            .includes(recherche.toLowerCase()) &&
                          h(
                            "div",
                            { className: "rs-song " + (j === etat.titreCourant ? "rs-selected" : ""), key: j.id },
                            h(Pochette, { t: j }),
                            h(
                              "button",
                              { onClick: () => chargerTitre(j, !0) },
                              h("strong", null, j.name),
                              h(
                                "small",
                                null,
                                j.artist,
                                " ",
                                j.duration ? " · " + formaterDuree(j.duration) : "",
                              ),
                            ),
                            listeActive &&
                              [-1, 1].map((W) =>
                                h(
                                  Fragment,
                                  { key: W },
                                  boutonIcone(
                                    W < 0 ? "Monter" : "Descendre",
                                    W < 0 ? IconeArrowUp : IconeArrowDown,
                                    () => {
                                      let N = listeActive.ids;
                                      V + W >= 0 &&
                                        V + W < N.length &&
                                        (N.splice(V, 1), N.splice(V + W, 0, j.id), sauverBibliotheque());
                                    },
                                  ),
                                ),
                              ),
                            boutonIcone(
                              "Cœur",
                              IconeHeart,
                              () => basculerFavori(j),
                              etat.favoris.includes(j.id),
                            ),
                            listeCible &&
                              listeCible !== listeActive &&
                              boutonIcone(
                                "Ajouter à " + listeCible.name,
                                IconePlus,
                                () => {
                                  (listeCible.ids.includes(j.id) || listeCible.ids.push(j.id),
                                    sauverBibliotheque(),
                                    afficherMessage("Dans " + listeCible.name));
                                },
                                listeCible.ids.includes(j.id),
                              ),
                            (listeActive || (!j.demo && etat.fileActive === "all")) &&
                              boutonIcone("Retirer", IconeX, () => {
                                (listeActive
                                  ? (listeActive.ids = listeActive.ids.filter((W) => W !== j.id))
                                  : confirm("Retirer ce titre et sa copie locale de Résonance ?") &&
                                    (etat.titreCourant === j && chargerTitre(etat.bibliotheque[0], !1),
                                    (etat.bibliotheque = etat.bibliotheque.filter((W) => W !== j)),
                                    (etat.favoris = etat.favoris.filter((W) => W !== j.id)),
                                    etat.listes.forEach((W) => (W.ids = W.ids.filter((N) => N !== j.id))),
                                    fichiersEnAttente.delete(j.id),
                                    accesAudio(j.id, null),
                                    accesAudio("art" + j.id, null),
                                    accesAudio("score-v1" + j.id, null)),
                                  sauverBibliotheque());
                              }),
                          ),
                      ),
                      h(
                        "div",
                        { className: "rs-row" },
                        h("button", { onClick: exporterM3U8 }, "Exporter M3U8"),
                        h(
                          "button",
                          { onClick: () => document.getElementById("playlistFile").click() },
                          "Lire une liste",
                        ),
                        h("input", {
                          id: "playlistFile",
                          type: "file",
                          hidden: !0,
                          accept: ".m3u,.m3u8",
                          onChange: (j) => {
                            (j.target.files.length && lireListeM3U(j.target.files[0]), (j.target.value = ""));
                          },
                        }),
                      ),
                      h("p", null, "Une liste M3U retrouve les fichiers déjà importés par leur nom."),
                      h(
                        "p",
                        null,
                        "Les imports sont copiés localement si le stockage le permet. Supprimer une copie laisse le fichier original intact.",
                      ),
                    ),
                  etat.tiroir === "Mixage" &&
                    h(
                      Fragment,
                      null,
                      h(
                        "div",
                        { className: "rs-row" },
                        h(
                          "button",
                          {
                            className: etat.mixage.bypass ? "rs-on" : "",
                            onClick: () => changerMixage({ bypass: !etat.mixage.bypass }),
                          },
                          etat.mixage.bypass ? "Effets coupés" : "Effets actifs",
                        ),
                        h("button", { onClick: () => changerMixage(MIXAGE_PAR_DEFAUT) }, "Réinitialiser"),
                      ),
                      h("h3", null, "Égaliseur · ±12 dB"),
                      h(
                        "div",
                        { className: "rs-row rs-wrap" },
                        Object.keys(PRESETS_EGALISEUR).map((j) =>
                          h(
                            "button",
                            {
                              className: PRESETS_EGALISEUR[j].join() === etat.mixage.eq.join() ? "rs-on" : "",
                              onClick: () => changerMixage({ eq: PRESETS_EGALISEUR[j] }),
                              key: j,
                            },
                            j,
                          ),
                        ),
                      ),
                      h(
                        "div",
                        { className: "rs-bands" },
                        FREQUENCES_EGALISEUR.map((j, V) =>
                          h(
                            "label",
                            { key: j },
                            etat.mixage.eq[V],
                            h("input", {
                              "aria-label": j + " Hz",
                              type: "range",
                              min: "-12",
                              max: "12",
                              value: etat.mixage.eq[V],
                              onInput: (W) =>
                                changerMixage({
                                  eq: etat.mixage.eq.map((N, Z) => (V === Z ? +W.target.value : N)),
                                }),
                            }),
                            j >= 1e3 ? j / 1e3 + "k" : j,
                          ),
                        ),
                      ),
                      curseur(
                        "Préampli",
                        etat.mixage.pre,
                        -15,
                        6,
                        1,
                        (j) => changerMixage({ pre: j }),
                        " dB",
                      ),
                      curseur(
                        "Basses",
                        etat.mixage.bass,
                        0,
                        15,
                        1,
                        (j) => changerMixage({ bass: j }),
                        " dB",
                      ),
                      curseur(
                        "Stéréo",
                        etat.mixage.width,
                        0,
                        180,
                        1,
                        (j) => changerMixage({ width: j }),
                        " %",
                      ),
                      curseur(
                        "Compresseur",
                        etat.mixage.comp,
                        0,
                        100,
                        1,
                        (j) => changerMixage({ comp: j }),
                        " %",
                      ),
                      curseur(
                        "Réverbération",
                        etat.mixage.space,
                        0,
                        85,
                        1,
                        (j) => changerMixage({ space: j }),
                        " %",
                      ),
                      h(
                        "div",
                        { className: "rs-row rs-wrap" },
                        SORTIE_AUDIO.SALLES.map((salle) =>
                          h(
                            "button",
                            {
                              key: salle.id,
                              className: (etat.mixage.room || "salle") === salle.id ? "rs-on" : "",
                              onClick: () => changerMixage({ room: salle.id, space: etat.mixage.space || 30 }),
                            },
                            salle.nom,
                          ),
                        ),
                      ),
                      curseur("Écho", etat.mixage.echo, 0, 75, 1, (j) => changerMixage({ echo: j }), " %"),
                      curseur(
                        "Retard",
                        etat.mixage.delay,
                        60,
                        900,
                        1,
                        (j) => changerMixage({ delay: j }),
                        " ms",
                      ),
                      h(
                        "div",
                        { className: "rs-row rs-wrap" },
                        h(
                          "button",
                          {
                            onClick: () =>
                              changerMixage({
                                delay: Math.min(900, Math.round(6e4 / (etat.analyse?.tempo.bpm || 120))),
                              }),
                          },
                          "Écho au tempo",
                        ),
                        h(
                          "button",
                          {
                            className: etat.mixage.norm ? "rs-on" : "",
                            onClick: () => changerMixage({ norm: !etat.mixage.norm }),
                          },
                          "Niveler les titres",
                        ),
                      ),
                      h(
                        "p",
                        null,
                        "Compensation de gain et limiteur en sortie. Le nivellement ajuste le niveau moyen après analyse.",
                      ),
                    ),
                  etat.tiroir === "Spectacle" &&
                    h(
                      Fragment,
                      null,
                      h("h3", null, "Direction musicale"),
                      h(
                        "div",
                        { className: "rs-row rs-wrap" },
                        DIRECTIONS.map((j, V) =>
                          h(
                            "button",
                            {
                              className:
                                etat.direction === V &&
                                !sceneChoisie &&
                                !conduiteChoisie &&
                                !etat.visionImposee
                                  ? "rs-on"
                                  : "",
                              onClick: () => {
                                ((etat.direction = V),
                                  ecrireStockage("style", V),
                                  (etat.sceneImposee = etat.conduiteImposee = etat.visionImposee = ""),
                                  (etat.variationVision = 0),
                                  changerMode("Fusion"));
                              },
                              key: j,
                            },
                            j,
                          ),
                        ),
                      ),
                      h("h3", null, "Fusion"),
                      h(
                        "div",
                        { className: "rs-row rs-wrap" },
                        [[true, "Vision sur l’écran du fond de scène"], [false, "Vision en voile devant la scène"]].map(([v, nom]) =>
                          h(
                            "button",
                            {
                              key: nom,
                              className: !!etat.fusionEcran === v ? "rs-on" : "",
                              onClick: () => ((etat.fusionEcran = v), ecrireStockage("ecran", v), changerMode("Fusion")),
                            },
                            nom,
                          ),
                        ),
                      ),
                      h("h3", null, "Visions · ", catalogueVisions.length, " visions"),
                      h(
                        "select",
                        {
                          "aria-label": "Vision",
                          value: etat.visionImposee,
                          onChange: (j) => {
                            ((etat.visionImposee = j.target.value),
                              (etat.variationVision = 0),
                              etat.modeScene === "Lumière" && (etat.modeScene = "Fusion"),
                              redessiner());
                          },
                        },
                        h(
                          "option",
                          { value: "" },
                          "Automatique · ",
                          catalogueVisions.find((j) => j.id === idVision)?.name,
                        ),
                        catalogueVisions.map((j) =>
                          h("option", { value: j.id, key: j.id }, j.name, " · ", j.eyebrow),
                        ),
                      ),
                      h(
                        "select",
                        {
                          "aria-label": "Variation",
                          value: etat.variationVision,
                          onChange: (j) => {
                            ((etat.visionImposee = idVision),
                              (etat.variationVision = +j.target.value),
                              redessiner());
                          },
                        },
                        variations.map((j, V) => h("option", { value: V, key: V }, j.name)),
                      ),
                      h("h3", null, "Lumière · scènes et conduites"),
                      h(
                        "select",
                        {
                          "aria-label": "Lumières",
                          value: sceneChoisie
                            ? "s" + etat.sceneImposee
                            : conduiteChoisie
                              ? "p" + etat.conduiteImposee
                              : "",
                          onChange: (j) => {
                            const V = j.target.value;
                            ((etat.sceneImposee = V[0] === "s" ? V.slice(1) : ""),
                              (etat.conduiteImposee = V[0] === "p" ? V.slice(1) : ""),
                              etat.modeScene === "Sillage" && (etat.modeScene = "Fusion"),
                              redessiner());
                          },
                        },
                        h("option", { value: "" }, "Automatique · selon le morceau"),
                        h(
                          "optgroup",
                          { label: "Scènes" },
                          etat.projetLumiere.scenes.map((j) =>
                            h("option", { value: "s" + j.id, key: j.id }, j.name),
                          ),
                        ),
                        h(
                          "optgroup",
                          { label: "Conduites adaptées à la durée" },
                          etat.projetLumiere.shows.map((j) =>
                            h("option", { value: "p" + j.id, key: j.id }, j.name),
                          ),
                        ),
                      ),
                      h(
                        "button",
                        { onClick: () => changerEspace("eclairer", { page: "console" }) },
                        "Ouvrir la console de Lumière ",
                        h(IconeChevronRight, null),
                      ),
                      curseur(
                        "Intensité",
                        Math.round(etat.intensite * 100),
                        10,
                        100,
                        1,
                        (j) => {
                          ((etat.intensite = j / 100), redessiner());
                        },
                        " %",
                      ),
                      h(
                        "button",
                        {
                          className: etat.attendreAnalyse ? "rs-on" : "",
                          onClick: () => {
                            ((etat.attendreAnalyse = !etat.attendreAnalyse),
                              ecrireStockage("wait", etat.attendreAnalyse),
                              redessiner());
                          },
                        },
                        etat.attendreAnalyse ? "✓ Analyse avant lecture" : "Lecture immédiate",
                      ),
                      h(
                        "p",
                        null,
                        etat.attendreAnalyse
                          ? "Au prochain titre, le spectacle sera calculé avant la première note."
                          : "Touche pour attendre l’analyse complète au prochain titre.",
                      ),
                      h(
                        "h3",
                        null,
                        "Partition · ",
                        etat.analyse ? tableaux.length + " tableaux" : "analyse en cours",
                      ),
                      etat.analyse &&
                        h(
                          Fragment,
                          null,
                          h(
                            "p",
                            null,
                            etat.analyse.tempo.bpm
                              ? Math.round(etat.analyse.tempo.bpm) + " BPM"
                              : "Pulsation libre",
                            " · ",
                            etat.analyse.key.label || "Tonalité libre",
                            " · ",
                            etat.analyse.sections.length,
                            " sections · ",
                            etat.analyse.recurrences.length,
                            " retours estimés · ",
                            Math.round(etat.analyse.metrics.dynamicDb),
                            " dB de dynamique",
                          ),
                          h(
                            "p",
                            null,
                            "Touche un tableau pour le rejoindre. En vision automatique, tu peux choisir sa vision, son mouvement et sa scène.",
                          ),
                          tableaux.map((j, V) =>
                            h(
                              "div",
                              {
                                className: "rs-marker " + (V === indexTableau ? "rs-selected" : ""),
                                style: { borderLeft: "3px solid hsl(" + j.hue + " 80% 65%)" },
                                key: V,
                              },
                              h(
                                "button",
                                { onClick: () => moteur.seek(j.start) },
                                formaterDuree(j.start),
                                " · ",
                                j.label,
                              ),
                              h(
                                "select",
                                {
                                  "aria-label": "Image " + V,
                                  value: j.view,
                                  onChange: (W) => {
                                    ((etat.visionImposee = ""),
                                      (etat.variationVision = 0),
                                      retoucher(V, { view: W.target.value }));
                                  },
                                },
                                catalogueVisions
                                  .filter((W) => W.id !== "milkdrop")
                                  .map((W) => h("option", { value: W.id, key: W.id }, W.name)),
                              ),
                              h(
                                "select",
                                {
                                  "aria-label": "Effet " + V,
                                  value: j.fx,
                                  onChange: (W) => {
                                    ((etat.sceneImposee = etat.conduiteImposee = ""),
                                      retoucher(V, { fx: W.target.value }));
                                  },
                                },
                                Object.entries({
                                  tide: "Marée",
                                  orbit: "Orbite",
                                  cross: "Croix",
                                  fan: "Éventail",
                                  rainbow: "Prisme",
                                  pulse: "Pouls",
                                  chase: "Course",
                                }).map(([W, N]) => h("option", { value: W, key: W }, N)),
                              ),
                              h(
                                "select",
                                {
                                  "aria-label": "Scène " + V,
                                  value: j.custom?.id || "",
                                  onChange: (W) => {
                                    ((etat.sceneImposee = etat.conduiteImposee = ""),
                                      retoucher(V, { lookId: W.target.value }));
                                  },
                                },
                                h("option", { value: "" }, "Scène automatique"),
                                etat.projetLumiere.scenes.map((W) =>
                                  h("option", { value: W.id, key: W.id }, W.name),
                                ),
                              ),
                            ),
                          ),
                          h(
                            "button",
                            {
                              onClick: () => {
                                ((etat.retouches = { ...etat.retouches, [etat.titreCourant.id]: {} }),
                                  ecrireStockage("edits", etat.retouches),
                                  redessiner());
                              },
                            },
                            "Rétablir la partition",
                          ),
                        ),
                    ),
                  etat.tiroir === "Lecture" &&
                    h(
                      Fragment,
                      null,
                      curseur(
                        "Vitesse",
                        Math.round(moteur.rate * 100),
                        50,
                        160,
                        1,
                        (j) => {
                          (moteur.setRate(j / 100), redessiner());
                        },
                        " %",
                      ),
                      h("p", null, "La hauteur varie avec la vitesse."),
                      h("h3", null, "Boucle sur un passage"),
                      h(
                        "div",
                        { className: "rs-row" },
                        h(
                          "button",
                          {
                            onClick: () => {
                              ((etat.boucleA = temps), (etat.boucleB = null), redessiner());
                            },
                          },
                          "A · ",
                          etat.boucleA == null ? "Début" : formaterDuree(etat.boucleA),
                        ),
                        h(
                          "button",
                          {
                            onClick: () => {
                              if (etat.boucleA === null || temps < etat.boucleA + 0.3)
                                return afficherMessage("Place A avant B");
                              ((etat.boucleB = temps), moteur.seek(etat.boucleA), redessiner());
                            },
                          },
                          "B · ",
                          etat.boucleB === null ? "Fin" : formaterDuree(etat.boucleB),
                        ),
                        h(
                          "button",
                          {
                            onClick: () => {
                              ((etat.boucleA = etat.boucleB = null), redessiner());
                            },
                          },
                          "Effacer",
                        ),
                      ),
                      h(
                        "h3",
                        null,
                        "Arrêt automatique ",
                        etat.minuterieFin
                          ? " · " + Math.ceil((etat.minuterieFin - Date.now()) / 6e4) + " min"
                          : "",
                      ),
                      h(
                        "div",
                        { className: "rs-row rs-wrap" },
                        [10, 20, 30, 60, 90, 0].map((j) =>
                          h(
                            "button",
                            {
                              onClick: () => {
                                ((etat.minuterieFin = j ? Date.now() + j * 6e4 : 0), redessiner());
                              },
                              key: j,
                            },
                            j ? j + " min" : "Annuler",
                          ),
                        ),
                      ),
                      h("h3", null, "Rendu"),
                      h(
                        "div",
                        { className: "rs-row" },
                        ["auto", "eco", "fine"].map((j, V) =>
                          h(
                            "button",
                            {
                              className: j === etat.qualite ? "rs-on" : "",
                              onClick: () => {
                                ((etat.qualite = j), ecrireStockage("quality", j), redessiner());
                              },
                              key: j,
                            },
                            ["Adaptatif", "Économe", "Haute qualité"][V],
                          ),
                        ),
                      ),
                    ),
                  etat.tiroir === "Visions" && h(TiroirVisions, { idVision }),
                  etat.tiroir === "Crédits" &&
                    h(
                      Fragment,
                      null,
                      h("h3", null, "Commandes"),
                      h(
                        "p",
                        null,
                        "Espace pour lire ou mettre en pause, flèches pour avancer ou reculer de cinq secondes, F pour l’immersion. En immersion, touche la scène pour retrouver les commandes.",
                      ),
                      h("button", { onClick: () => ouvrirTiroir("Lecture") }, "Lecture, minuterie et qualité"),
                      h("h3", null, "Crédits"),
                      h(
                        "p",
                        null,
                        "Résonance réunit trois modules issus de duels arena.ai : Lumière (la scène et sa régie), Sillage (les visions du son) et Résonance (le lecteur, la partition, le mixage). Les musiques de l’appareil sont calculées dans le navigateur ; les chapitres musicaux sont des estimations.",
                      ),
                      h(
                        "p",
                        null,
                        "Images générées pour le module par l’atelier : l’emblème, les pochettes des musiques, les décors de scène. Graphismes des emojis du laser : Twemoji (CC BY 4.0).",
                      ),
                      h(
                        "details",
                        null,
                        h("summary", null, "Bibliothèques et licences"),
                        h(
                          "p",
                          null,
                          LICENCES_TIERCES.map((lib) => [
                            lib.nom + " · " + lib.depot + " · " + lib.licence,
                            h("br", null),
                          ]),
                        ),
                        h(
                          "pre",
                          null,
                          LICENCES_TIERCES.map((lib) => lib.nom + "\n" + lib.texte).join("\n\n"),
                        ),
                      ),
                    ),
                ),
              ),
            etat.message && h("div", { className: "rs-toast" }, etat.message),
          )
    );
  }
  render(h(Application, null), document.getElementById("root"));
  moteur.setVolume(etat.volumeMemorise);
  changerMixage();
  // le premier titre se fabrique après la première image (Orbites se calcule échantillon par échantillon)
  requestAnimationFrame(() => setTimeout(() => chargerTitre(etat.titreCourant, !1), 120));
  for (const n of etat.bibliotheque)
    n.demo ||
      accesAudio("art" + n.id)
        .then((i) => {
          ((n.cover = i), redessiner());
        })
        .catch(() => {});
})(window.Resonance);
