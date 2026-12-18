// Résonance — ponts vers les deux autres parties du module : Lumière (rendu de scène et modèle) et Sillage (visions).
// Tout ce que Résonance emprunte à Lumière et à Sillage passe par ce fichier : si une de ces parties change de
// forme, c'est ici qu'on réajuste, rien d'autre.
(function (R) {
  "use strict";
  const { h, useEffect, useRef } = R; // noyau

  // ---------------------------------------------------------------------------------------------------------------
  // Audio : le module Lumière ou Sillage monté dans un atelier reçoit le contexte et l'entrée du moteur de Résonance.
  // ---------------------------------------------------------------------------------------------------------------
  function optionsAudio() {
    const moteur = R.moteur;
    if (!moteur) return undefined;
    return { contexte: moteur.getAudioContext(), entree: moteur.pianoBus() };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Lumière
  // ---------------------------------------------------------------------------------------------------------------
  // Le modèle (projet, scènes, conduites, mélange d'états) est lu dans les internes de Lumière (Lumiere.interne.modele).
  const modele = (window.Lumiere && Lumiere.interne && Lumiere.interne.modele) || null;
  const projetVide = () => ({ version: 3, scenes: [], draft: null, shows: [], showId: "" });
  const chargerProjet = modele ? () => modele.loadProject() : projetVide;
  const projetExemple = modele ? () => modele.exampleProject() : projetVide;
  const cleProjetLumiere = modele ? modele.storeKey : "lumiere-studio-v3";
  // scène effective (groupes appliqués), image de scène à l'instant t, fondu entre deux images, image de conduite
  const rigsEffectifs = modele ? (scene) => modele.effective(scene) : () => [];
  const transformerImage = modele ? (image, etape, t) => modele.transform(image, etape, t) : (image) => image;
  const fondreImages = modele ? (a, b, t, style) => modele.blend(a, b, t, style) : (a) => a;
  const imageDeConduite = modele ? (conduite, scene, instant, options) => modele.sequenceFrame(conduite, scene, instant, options) : (a) => a;
  const dureeEtape = modele ? (etape) => modele.span(etape) : () => 0;
  const OPTIONS_SCENE = modele ? modele.defaults : { cameraAngle: "face", turbulence: 0.8, plumePulse: 0.48, gapMode: 0, flashLimit: 0.65, strobeOn: false, quality: "auto" };

  // Hôte de la scène : crée le canevas dans `conteneur` et le branche sur Lumiere.creerScene.
  // Même forme que l'hôte d'origine : busy, assetsReady, render(t, image), close().
  function creerHoteLumiere(conteneur) {
    const L = window.Lumiere;
    const canevas = document.createElement("canvas");
    canevas.setAttribute("aria-label", "Projection de la scène en temps réel");
    conteneur.replaceChildren(canevas);
    conteneur.dataset.engine = "canvas";
    let scene = null;
    let ferme = false;
    let images = 0;
    let depart = performance.now();
    if (L && L.creerScene) {
      // les tracés (emojis, alphabet laser) se préparent une fois ; la scène ne dessine qu'ensuite
      Promise.resolve(L.interne.rendu.preparerTraces(L.donnees.traces)).then(() => {
        if (!ferme) scene = L.creerScene(canevas, { audio: optionsAudio() });
      });
    }
    return {
      get busy() {
        return !scene;
      },
      get assetsReady() {
        return !!scene;
      },
      render(t, image) {
        if (!scene) return;
        scene.appliquer(image);
        scene.dessiner(t);
        images++;
        const maintenant = performance.now();
        if (maintenant - depart > 1200) {
          conteneur.dataset.fps = ((images * 1000) / (maintenant - depart)).toFixed(1);
          images = 0;
          depart = maintenant;
        }
      },
      // cadrage de la scène (pour poser la vision sur l'écran LED du fond de scène)
      versEcran: (x, y) => (scene && scene.versEcran ? scene.versEcran(x, y) : null),
      ecran: (lieu) => (scene && scene.ecran ? scene.ecran(lieu) : null),
      lignes: (lieu) => (scene && scene.lignes ? scene.lignes(lieu) : { plafond: 171, sol: 671 }),
      close() {
        ferme = true;
        if (scene) scene.detruire();
        conteneur.replaceChildren();
      },
    };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Sillage
  // ---------------------------------------------------------------------------------------------------------------
  // Catalogue des visions (id, name, eyebrow, family…), variations par vision et variations MilkDrop : lus dans les
  // internes de Sillage (Sillage.interne), faute d'interface publique pour la liste des visions.
  const SI = (window.Sillage && Sillage.interne) || {};
  // interface publique de Sillage (Sillage.visions, Sillage.familles), sinon ses internes
  const catalogueVisions = (window.Sillage && Array.isArray(Sillage.visions) ? Sillage.visions : typeof (window.Sillage && Sillage.visions) === "function" ? Sillage.visions() : SI.VISIONS) || [];
  const famillesVisions = (window.Sillage && (typeof Sillage.familles === "function" ? Sillage.familles() : Sillage.familles)) || {};
  // les instruments et les questions vont dans l'Observatoire, hors du voyage automatique
  const estObservatoire = (v) => !!v.observatoire || ["classic", "question", "observatoire", "instrument"].includes(v.family);
  const presetsVisions = SI.PRESETS_PAR_VISION || {};
  const presetsMilkdrop = SI.PRESETS_MILKDROP || [];

  // Hôte des visions : un canevas piloté par Sillage.creerVisions(canevas, analyse, options) ; MilkDrop, qui a son propre
  // canevas WebGL, passe par le composant VisionMilkdrop de Sillage. `engine` est le moteur audio de Résonance : c'est
  // l'objet `analyse` de Sillage (même interface que le moteur de Sillage).
  function HoteVisions({ engine, viewId, intensity, viewPreset, presetId }) {
    const canevas = useRef(null);
    const visions = useRef(null);
    // En mode Lumière, la version d'origine ne dessinait plus rien sur ce canevas opaque (d'où l'écran noir, bogue connu
    // laissé tel quel en P0) : on choisit alors une vision qui n'existe pas.
    const sombre = !!(engine && engine.dark);
    // Les propriétés lues par la boucle de dessin ne changent qu'au moment du choix de la vision (dans l'effet, pas au
    // rendu) : sinon une image pourrait mêler la nouvelle variation à l'ancienne vision.
    const courant = useRef({ viewId, intensity, viewPreset, presetId });

    useEffect(() => {
      if (!engine || !window.Sillage || !Sillage.creerVisions) return undefined;
      const v = Sillage.creerVisions(canevas.current, engine, {
        obtenirPreset: () => courant.current.viewPreset,
        obtenirIntensite: () => courant.current.intensity,
      });
      visions.current = v;
      v.choisir(sombre ? "aucune" : courant.current.viewId);
      const redim = () => v.redimensionner();
      window.addEventListener("resize", redim);
      return () => {
        window.removeEventListener("resize", redim);
        v.detruire();
        visions.current = null;
      };
    }, [engine]);

    useEffect(() => {
      courant.current = { viewId, intensity, viewPreset, presetId };
      if (visions.current) visions.current.choisir(sombre ? "aucune" : viewId);
    }, [viewId, sombre]);
    useEffect(() => {
      courant.current = { viewId, intensity, viewPreset, presetId };
    }, [intensity, viewPreset, presetId]);

    const vision = catalogueVisions.find((u) => u.id === viewId) ?? catalogueVisions[0];
    const VisionMilkdrop = SI.VisionMilkdrop;
    return h(
      "div",
      { id: "rs-visions" },
      h("canvas", {
        ref: canevas,
        "aria-label": "Visualisation " + (vision ? vision.name : ""),
        style: { visibility: viewId === "milkdrop" ? "hidden" : "visible" },
      }),
      viewId === "milkdrop" && VisionMilkdrop
        ? h(VisionMilkdrop, { engine, presetId, active: true, intensity, variant: viewPreset })
        : null,
    );
  }

  Object.assign(R, {
    HoteVisions, OPTIONS_SCENE, catalogueVisions, famillesVisions, estObservatoire, chargerProjet, cleProjetLumiere, creerHoteLumiere, dureeEtape,
    fondreImages, imageDeConduite, optionsAudio, presetsMilkdrop, presetsVisions, projetExemple, rigsEffectifs,
    transformerImage,
  });
})(window.Resonance);
