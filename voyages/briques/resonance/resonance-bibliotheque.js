// Résonance — état du lecteur, bibliothèque locale (IndexedDB), étiquettes ID3, listes M3U8, file de lecture, minuterie, raccourcis.
(function (R) {
  "use strict";

  const { ecrireStockage, etat, lireStockage, redessiner } = R; // noyau
  const { CATALOGUE_DEMOS } = R; // musiques
  const { MIXAGE_PAR_DEFAUT, MoteurAudio } = R; // moteur
  const { chargerProjet, cleProjetLumiere } = R; // ponts
  const { TravailleurAnalyse, analyserMorceau } = R; // analyse

  const baseAudio = new Promise((n, i) => {
    const r = indexedDB.open("resonance-v1", 1);
    ((r.onupgradeneeded = () => r.result.createObjectStore("audio")),
      (r.onsuccess = () => n(r.result)),
      (r.onerror = i));
  });
  baseAudio.catch(() => {});
  async function accesAudio(cle, valeur) {
    const r = await baseAudio;
    return new Promise((o, l) => {
      const s = r.transaction("audio", valeur === void 0 ? "readonly" : "readwrite"),
        d = s.objectStore("audio"),
        f = valeur === null ? d.delete(cle) : valeur ? d.put(valeur, cle) : d.get(cle);
      ((s.oncomplete = () => o(f.result)), (s.onabort = l), (s.onerror = l));
    });
  }
  function lireEtiquettes(fichier, rappel) {
    try {
      jsmediatags.read(fichier, {
        onSuccess: ({ tags: r }) => {
          const o = {
            name: r.title || fichier.name.replace(/\.[^.]+$/, ""),
            artist: r.artist || "Fichier local",
            album: r.album || "",
          };
          if ((rappel(o), r.picture?.data?.length < 6e6)) {
            const l = new Image(),
              s = URL.createObjectURL(
                new Blob([Uint8Array.from(r.picture.data)], { type: r.picture.format }),
              );
            ((l.onload = () => {
              URL.revokeObjectURL(s);
              let d = document.createElement("canvas");
              ((d.width = d.height = 180),
                d.getContext("2d").drawImage(l, 0, 0, 180, 180),
                rappel({ cover: d.toDataURL("image/jpeg", 0.77) }));
            }),
              (l.onerror = () => URL.revokeObjectURL(s)),
              (l.src = s));
          }
        },
        onError: () => {},
      });
    } catch {}
  }
  const dernierTitreId = lireStockage("last", "");
  const TITRES_DEMO = CATALOGUE_DEMOS.map((n) => ({ ...n, artist: n.subtitle, demo: !0 }));
  etat.bibliotheque = lireStockage("lib", TITRES_DEMO);
  etat.listes = lireStockage("lists", []);
  etat.favoris = lireStockage("fav", []);
  etat.titreCourant = etat.bibliotheque.find((n) => n.id === dernierTitreId) || etat.bibliotheque[0];
  etat.fileActive = lireStockage("queue", "all");
  etat.modeScene = lireStockage("mode", "Fusion");
  etat.mixage = lireStockage("mix", MIXAGE_PAR_DEFAUT);
  etat.direction = lireStockage("style", 0);
  etat.qualite = lireStockage("quality", "auto");
  etat.volumeMemorise = lireStockage("volume", 0.74);
  etat.muet = !1;
  etat.intensite = 0.91;
  etat.attendreAnalyse = lireStockage("wait", !1);
  etat.enAttenteAnalyse = !1;
  etat.lectureImpossible = !1;
  etat.projetLumiere = chargerProjet();
  etat.visionImposee = "";
  etat.variationVision = 0;
  etat.sceneImposee = "";
  etat.conduiteImposee = "";
  etat.analyse = null;
  etat.progressionAnalyse = 0;
  etat.jetonChargement = 0;
  etat.travailleurAnalyse = undefined;
  etat.controleAnalyse = undefined;
  etat.preparation = !1;
  etat.lectureVoulue = !1;
  etat.retouches = lireStockage("edits", {});
  etat.aleatoire = !1;
  etat.repetition = 1;
  etat.historiqueAleatoire = [];
  etat.resteAleatoire = [];
  etat.boucleA = null;
  etat.boucleB = null;
  etat.minuterieFin = 0;
  etat.message = "";
  etat.minuterieMessage = undefined;
  etat.tiroir = "";
  etat.immersion = !1;
  etat.atelier = "";
  etat.clavierOuvert = !1;
  function exporterM3U8() {
    const n = ["#EXTM3U"];
    for (const r of titresDeLaListe())
      n.push(
        "#EXTINF:" + Math.round(r.duration || -1) + "," + r.artist + " - " + r.name,
        r.demo ? "resonance:" + r.id : r.filename || r.name,
      );
    const i = document.createElement("a");
    ((i.download = (etat.listes.find((r) => r.id === etat.fileActive)?.name || "Résonance") + ".m3u8"),
      (i.href = URL.createObjectURL(
        new Blob(
          [
            n.join(`
`),
          ],
          { type: "audio/x-mpegurl" },
        ),
      )),
      document.body.appendChild(i),
      i.click(),
      i.remove(),
      setTimeout(() => URL.revokeObjectURL(i.href), 5e3));
  }
  async function lireListeM3U(fichier) {
    const i = (await fichier.text())
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#")),
      r = i
        .map(
          (l) =>
            etat.bibliotheque.find((s) => l === "resonance:" + s.id || s.filename === l.split(/[\\/]/).pop())
              ?.id,
        )
        .filter(Boolean);
    if (!r.length) return afficherMessage("Importe les fichiers audio de cette liste en premier");
    const o = String(Date.now());
    (etat.listes.push({ id: o, name: fichier.name.replace(/\.m3u8?$/i, ""), ids: [...new Set(r)] }),
      choisirListe(o),
      sauverBibliotheque(),
      afficherMessage(r.length + " / " + i.length + " titres retrouvés"));
  }
  try {
    localStorage.getItem(cleProjetLumiere) ||
      localStorage.setItem(cleProjetLumiere, JSON.stringify(etat.projetLumiere));
  } catch {}
  const fichiersEnAttente = new Map();
  const moteur = new MoteurAudio(() => redessiner());
  function afficherMessage(texte) {
    ((etat.message = texte),
      clearTimeout(etat.minuterieMessage),
      (etat.minuterieMessage = setTimeout(() => {
        ((etat.message = ""), redessiner());
      }, 3600)),
      redessiner());
  }
  function sauverBibliotheque() {
    (ecrireStockage(
      "lib",
      etat.bibliotheque.map(({ cover: n, ...i }) => i),
    ) || afficherMessage("Mémoire locale pleine"),
      ecrireStockage("lists", etat.listes),
      ecrireStockage("fav", etat.favoris),
      redessiner());
  }
  function changerMixage(modifications = {}) {
    ((etat.mixage = { ...etat.mixage, ...modifications }),
      ecrireStockage("mix", etat.mixage),
      (moteur.mix = {
        ...etat.mixage,
        adjust:
          etat.mixage.norm && etat.analyse ? Math.max(-10, Math.min(8, -18 - etat.analyse.metrics.rmsDb)) : 0,
      }),
      moteur.fx?.(moteur.mix),
      redessiner());
  }
  function changerVolume(volume) {
    ((etat.volumeMemorise = volume),
      (etat.muet = !1),
      ecrireStockage("volume", volume),
      moteur.setVolume(volume));
  }
  function titresDeLaListe(listeId = etat.fileActive) {
    return listeId === "all"
      ? etat.bibliotheque
      : (listeId === "fav" ? etat.favoris : etat.listes.find((i) => i.id === listeId)?.ids || [])
          .map((i) => etat.bibliotheque.find((r) => r.id === i))
          .filter(Boolean);
  }
  // Passe au titre suivant ou précédent selon la file (liste, favoris, aléatoire, répétition).
  function changerTitre(sens = 1, automatique = !1) {
    let r = titresDeLaListe(),
      o = r.length,
      l = r.findIndex((d) => d.id === etat.titreCourant.id);
    if (!o) {
      afficherMessage("Liste vide");
      return;
    }
    if (automatique && etat.repetition === 2) {
      (moteur.seek(0), moteur.play());
      return;
    }
    if (sens < 0 && moteur.currentTime() > 3) {
      moteur.seek(0);
      return;
    }
    let s = r[l < 0 ? (sens > 0 ? 0 : o - 1) : (l + sens + o) % o];
    if (etat.aleatoire && sens > 0) {
      if (
        ((etat.resteAleatoire = etat.resteAleatoire.filter((d) => d !== etat.titreCourant && r.includes(d))),
        !etat.resteAleatoire.length)
      ) {
        if (automatique && !etat.repetition && etat.historiqueAleatoire.length >= o - 1) return;
        etat.resteAleatoire = r.filter((d) => d !== etat.titreCourant);
      }
      etat.resteAleatoire.length &&
        (s = etat.resteAleatoire.splice(Math.floor(Math.random() * etat.resteAleatoire.length), 1)[0]);
    } else if (etat.aleatoire && etat.historiqueAleatoire.length) s = etat.historiqueAleatoire.pop();
    else if (automatique && !etat.repetition && l === o - 1) return;
    (sens > 0 && etat.historiqueAleatoire.push(etat.titreCourant), chargerTitre(s, !0));
  }
  moteur.ended = () => changerTitre(1, !0);
  // Analyse un morceau décodé : dans un Worker (sinon sur le fil principal), avec progression ; le résultat est gardé en base.
  function lancerAnalyse(tampon, jeton) {
    const r = (l) => {
        jeton === etat.jetonChargement &&
          ((etat.analyse = l),
          (etat.progressionAnalyse = 1),
          moteur.setAnalysis(etat.analyse),
          changerMixage(),
          etat.titreCourant.demo || accesAudio("score-v1" + etat.titreCourant.id, l).catch(() => {}),
          etat.enAttenteAnalyse && etat.lectureVoulue && moteur.play(),
          (etat.enAttenteAnalyse = !1),
          redessiner());
      },
      o = () => {
        (etat.travailleurAnalyse?.terminate(),
          (etat.controleAnalyse = new AbortController()),
          analyserMorceau(
            tampon,
            (l) => {
              jeton === etat.jetonChargement && ((etat.progressionAnalyse = l), redessiner());
            },
            etat.controleAnalyse.signal,
          )
            .then(r)
            .catch(() => {
              jeton === etat.jetonChargement &&
                ((etat.progressionAnalyse = -1),
                etat.enAttenteAnalyse && etat.lectureVoulue && moteur.play(),
                (etat.enAttenteAnalyse = !1),
                afficherMessage("Analyse indisponible · animation directe"));
            }));
      };
    try {
      ((etat.travailleurAnalyse = new TravailleurAnalyse()),
        (etat.travailleurAnalyse.onerror = o),
        (etat.travailleurAnalyse.onmessage = ({ data: d }) => {
          if (jeton === etat.jetonChargement) {
            if (d.fail) return o();
            d.a
              ? (etat.travailleurAnalyse.terminate(), r(d.a))
              : ((etat.progressionAnalyse = d.progress), redessiner());
          }
        }));
      const l = tampon.sampleRate >= 44100 && tampon.duration > 330 ? 2 : 1,
        s = [];
      for (let d = 0; d < Math.min(2, tampon.numberOfChannels); d++) {
        let f = tampon.getChannelData(d);
        if (l === 1) s.push(f.slice());
        else {
          let g = new Float32Array(Math.floor(f.length / 2));
          for (let m = 0; m < g.length; m++) g[m] = (f[2 * m] + f[2 * m + 1]) * 0.5;
          s.push(g);
        }
      }
      etat.travailleurAnalyse.postMessage(
        {
          duration: tampon.duration,
          length: s[0].length,
          sampleRate: tampon.sampleRate / l,
          numberOfChannels: s.length,
          audio: s,
        },
        s.map((d) => d.buffer),
      );
    } catch {
      o();
    }
  }
  // Charge un titre (démo ou fichier local), reprend son analyse gardée ou la lance, et lance la lecture si demandé.
  async function chargerTitre(titre, lire) {
    const r = ++etat.jetonChargement;
    (etat.travailleurAnalyse?.terminate(),
      etat.controleAnalyse?.abort(),
      (etat.lectureVoulue = lire),
      (etat.enAttenteAnalyse = etat.lectureImpossible = !1),
      (etat.preparation = !0),
      (etat.boucleA = etat.boucleB = null),
      (etat.analyse = null),
      (etat.progressionAnalyse = 0),
      (etat.titreCourant = titre),
      lire && moteur.prime(),
      moteur.pause(),
      moteur.setAnalysis(null),
      changerMixage(),
      ecrireStockage("last", titre.id));
    try {
      let o = titre.demo ? null : fichiersEnAttente.get(titre.id) || (await accesAudio(titre.id));
      if (r !== etat.jetonChargement) return;
      if (!titre.demo && !o) throw Error();
      const l = await (titre.demo ? moteur.loadDemo(titre.id) : moteur.loadFile(o));
      if (r !== etat.jetonChargement) return;
      ((etat.preparation = !1),
        (titre.duration = l.duration),
        sauverBibliotheque(),
        (etat.enAttenteAnalyse = etat.attendreAnalyse),
        etat.lectureVoulue && !etat.enAttenteAnalyse && moteur.play());
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: titre.name, artist: titre.artist });
      } catch {}
      const s = titre.demo ? null : await accesAudio("score-v1" + titre.id).catch(() => null);
      if (r !== etat.jetonChargement) return;
      s && Math.abs(s.duration - l.duration) < 0.1
        ? ((etat.analyse = s),
          (etat.progressionAnalyse = 1),
          moteur.setAnalysis(etat.analyse),
          changerMixage(),
          etat.enAttenteAnalyse && etat.lectureVoulue && moteur.play(),
          (etat.enAttenteAnalyse = !1),
          redessiner())
        : lancerAnalyse(l, r);
    } catch {
      r === etat.jetonChargement &&
        ((etat.preparation = !1),
        (etat.lectureImpossible = !0),
        (etat.progressionAnalyse = -1),
        afficherMessage("Lecture impossible · vérifie le format ou réimporte le morceau"));
    }
  }
  function basculerLecture() {
    etat.preparation || etat.enAttenteAnalyse
      ? ((etat.lectureVoulue = !etat.lectureVoulue), moteur.prime(), redessiner())
      : etat.lectureImpossible
        ? chargerTitre(etat.titreCourant, !0)
        : moteur.toggle();
  }
  function basculerFavori(titre) {
    ((etat.favoris = etat.favoris.includes(titre.id)
      ? etat.favoris.filter((i) => i !== titre.id)
      : [...etat.favoris, titre.id]),
      sauverBibliotheque());
  }
  function choisirListe(listeId) {
    ((etat.fileActive = listeId),
      ecrireStockage("queue", listeId),
      (etat.resteAleatoire = []),
      (etat.historiqueAleatoire = []),
      redessiner());
  }
  async function importerFichiers(fichiers) {
    const i = Array.from(fichiers).filter(
      (l) => l.type.startsWith("audio/") || /\.(mp3|wav|flac|aac|ogg|opus|m4a|webm|aif)$/i.test(l.name),
    );
    if (!i.length) return afficherMessage("Choisis un ou plusieurs fichiers audio");
    moteur.prime();
    const r = etat.listes.find((l) => l.id === etat.fileActive);
    choisirListe(r ? etat.fileActive : "all");
    const o = i.map((l) => {
      let s = l.name + "-" + l.size + "-" + l.lastModified,
        d = etat.bibliotheque.find((f) => f.id === s);
      return (
        d ||
          ((d = { id: s, filename: l.name, name: l.name.replace(/\.[^.]+$/, ""), artist: "Fichier local" }),
          etat.bibliotheque.push(d)),
        r && !r.ids.includes(s) && r.ids.push(s),
        fichiersEnAttente.set(s, l),
        d
      );
    });
    (sauverBibliotheque(), chargerTitre(o[0], !0));
    for (const [l, s] of o.entries()) {
      let d = i[l];
      lireEtiquettes(d, (f) => {
        (Object.assign(s, f),
          f.cover && accesAudio("art" + s.id, f.cover).catch(() => {}),
          sauverBibliotheque());
      });
      try {
        (await accesAudio(s.id, new Blob([d], { type: d.type })), fichiersEnAttente.delete(s.id));
      } catch {
        afficherMessage("Stockage indisponible · import pour cette session");
      }
    }
  }
  function basculerImmersion() {
    ((etat.immersion = !etat.immersion),
      (etat.tiroir = ""),
      (etat.clavierOuvert = !1),
      etat.immersion &&
        setTimeout(() => {
          etat.immersion &&
            document
              .querySelector(".rs-player")
              ?.dispatchEvent(new PointerEvent("pointermove", { bubbles: !0 }));
        }, 200),
      window.Android ||
        (etat.immersion
          ? document.documentElement.requestFullscreen?.().catch(() => {})
          : document.fullscreenElement && document.exitFullscreen()),
      redessiner());
  }
  function retourArriere() {
    if (etat.atelier)
      (etat.atelier === "Lumière" &&
        // l'atelier Lumière enregistre son projet à la fermeture de la page : même signal qu'avec l'iframe d'origine
        (window.dispatchEvent(new Event("pagehide")),
        (etat.projetLumiere = chargerProjet()),
        (etat.sceneImposee = etat.conduiteImposee = "")),
        (etat.atelier = ""));
    else if (etat.tiroir) etat.tiroir = "";
    else if (etat.clavierOuvert) etat.clavierOuvert = !1;
    else if (etat.immersion) basculerImmersion();
    else return !1;
    return (redessiner(), !0);
  }
  window.backStudio = retourArriere;
  window.playerCommand = (n) => {
    etat.atelier ||
      (n === "next"
        ? changerTitre()
        : n === "prev"
          ? changerTitre(-1)
          : n === "pause"
            ? ((etat.lectureVoulue = !1), moteur.pause())
            : n === "play" && !moteur.getState().isPlaying && basculerLecture());
  };
  document.onfullscreenchange = () => {
    !document.fullscreenElement && etat.immersion && ((etat.immersion = !1), redessiner());
  };
  document.onkeydown = (n) => {
    /INPUT|SELECT|TEXTAREA/.test(n.target.tagName) ||
      (n.key === "Escape" && retourArriere(),
      !etat.atelier &&
        (n.code === "Space" && (n.preventDefault(), basculerLecture()),
        (n.key === "ArrowRight" || n.key === "ArrowLeft") &&
          moteur.seek(moteur.currentTime() + (n.key === "ArrowLeft" ? -5 : 5)),
        n.key === "f" && basculerImmersion()));
  };
  for (const [n, i] of Object.entries({
    play: "play",
    pause: "pause",
    nexttrack: "next",
    previoustrack: "prev",
  }))
    try {
      navigator.mediaSession.setActionHandler(n, () => window.playerCommand(i));
    } catch {}
  setInterval(() => {
    (etat.boucleB != null &&
      moteur.getState().isPlaying &&
      moteur.currentTime() >= etat.boucleB &&
      moteur.seek(etat.boucleA),
      etat.minuterieFin &&
        Date.now() >= etat.minuterieFin &&
        ((etat.minuterieFin = 0),
        (etat.lectureVoulue = !1),
        moteur.pause(),
        afficherMessage("Minuterie terminée")));
  }, 50);
  window.installSave = (n) => {
    window.Android &&
      n.addEventListener(
        "click",
        async (i) => {
          let r = i.target.closest?.("a[download]");
          if (!r || !r.href.startsWith("blob:")) return;
          i.preventDefault();
          let o = await fetch(r.href).then((s) => s.blob()),
            l = new FileReader();
          ((l.onload = () => window.Android.save(r.download, l.result.split(",")[1])), l.readAsDataURL(o));
        },
        !0,
      );
  };
  window.installSave(document);
  Object.assign(R, {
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
  });
})(window.Resonance);
