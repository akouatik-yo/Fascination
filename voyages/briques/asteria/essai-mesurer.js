/* Page d'essai seulement (construire.mjs --essai) : le bouton « Mesurer », toujours visible en bas de l'écran.
   Il passe par des vues choisies, compte les images par seconde, la pire image, le calcul du processeur, les triangles et les
   appels, puis affiche un tableau lisible en une seule capture de 1333 × 657. Toucher le bouton pendant la mesure l'arrête. */
(() => {
  const VUES = [
      ["Le système", (s) => s.vueSysteme(true)],
      ["Confins (Oort)", (s) => aller(s, null, 1700)],
      ["Terre entière", (s) => sol(s, "earth", 1.9)],
      ["Alpes", (s) => sol(s, "earth", 0.09, 45.5, 9)],
      ["Himalaya", (s) => sol(s, "earth", 0.09, 28, 86)],
      ["Lune", (s) => sol(s, "moon", 0.35)],
      ["Mars", (s) => sol(s, "mars", 0.35)],
      ["Jupiter", (s) => sol(s, "jupiter", 0.6)],
      ["Saturne, anneaux", (s) => sol(s, "saturn", 1.1)],
      ["Soleil", (s) => sol(s, "star-g", 0.4)],
      ["Piliers (ancienne)", null, "pillars"],
    ],
    attendre = (ms) => new Promise((ok) => setTimeout(ok, ms)),
    image = () => new Promise((ok) => requestAnimationFrame(ok));
  function aller(s, id, D) {
    id ? s.selectBody(id, true) : s.vueSysteme(true);
    s.finirTrajet(true);
    const R = s.rayonRepere;
    s.userInteracted = true;
    s.targetDistance = id ? R * (1 + D) : D;
    s.recalerZoom();
    s.suivi = 3;
  }
  // un astre, à une altitude en rayons ; avec une latitude et une longitude : ce lieu-là, à midi
  function sol(s, id, alt, lat, lon) {
    if (lat !== undefined) {
      const d = new Date(Date.UTC(2026, 5, 21, 0, 0) + (((9.5 - lon / 15 + 24) % 24) * 3600e3));
      s.setOption("date", d.toISOString());
    }
    aller(s, id, alt);
    if (lat === undefined) return;
    const r = s.records.get(id),
      k = Math.PI / 180,
      v = new THREE.Vector3(Math.cos(lat * k) * Math.cos(lon * k), Math.sin(lat * k), -Math.cos(lat * k) * Math.sin(lon * k)).applyQuaternion(r.corps.quaternion).applyQuaternion(s.repereVue().invert());
    s.targetAzimuth = s.currentAzimuth = Math.atan2(v.x, v.z);
    s.targetElevation = s.currentElevation = Math.asin(v.y);
  }
  window.ESSAI = { aller, sol };
  const bouton = document.createElement("button"),
    panneau = document.createElement("div");
  bouton.textContent = "Mesurer";
  bouton.style.cssText = "position:fixed;left:50%;bottom:78px;transform:translateX(-50%);z-index:99999;padding:14px 34px;border-radius:30px;border:2px solid #fff;background:#d42a2a;color:#fff;font:700 20px/1 system-ui;box-shadow:0 4px 20px #000";
  panneau.style.cssText = "position:fixed;inset:0;z-index:99998;background:#05070c;color:#e8edf5;padding:10px 26px;font:16px/1.25 system-ui;display:none;overflow:auto";
  document.body.append(panneau, bouton);
  let encours = false,
    stop = false;
  const passages = [];
  bouton.onclick = async () => {
    if (panneau.style.display !== "none") return ((panneau.style.display = "none"), (bouton.textContent = "Mesurer"));
    if (encours) return void (stop = true);
    ((encours = true), (stop = false));
    const m = etat.moteur,
      lignes = [];
    for (const [nom, f, dest] of VUES) {
      if (stop) break;
      bouton.textContent = `${lignes.length + 1}/${VUES.length} ${nom} (toucher : arrêter)`;
      const id = dest || "solar";
      if (etat.sortie.id !== id) {
        m.go(id);
        for (let i = 0; i < 200 && etat.sortie.id !== id; i++) await attendre(100);
      }
      const s = m.scene();
      f && f(s);
      // on laisse arriver les données fines (15 s au plus), puis 1,5 s de calme
      const t0 = performance.now(),
        g = f && s.repere && GLOBE.de(s.repere.def.id);
      await attendre(1500);
      while (g && !g.pret && performance.now() - t0 < 15000 && !stop) await attendre(200);
      const pretEn = performance.now() - t0;
      await attendre(1800);
      const n = (s.renderer || window.__rendu)?.info,
        cpu = s.update.bind(s);
      let calcul = 0,
        appels = 0,
        tri = 0,
        nb = 0;
      s.update = (...a) => {
        const r = a[2];
        r.info.autoReset = false;
        r.info.reset();
        const t = performance.now();
        cpu(...a);
        calcul += performance.now() - t;
        appels += r.info.render.calls;
        tri += r.info.render.triangles;
        r.info.autoReset = true;
        nb++;
      };
      let avant = await image(),
        debut = avant,
        k = 0,
        pire = 0;
      while (avant - debut < 5000 && !stop) {
        const t = await image();
        ((pire = Math.max(pire, t - avant)), (avant = t), k++);
      }
      delete s.update;
      const cv = document.querySelector("#stage canvas");
      nb = Math.max(1, nb);
      lignes.push([nom, ((k * 1000) / (avant - debut)).toFixed(1).replace(".", ","), Math.round(pire), (calcul / nb).toFixed(1).replace(".", ","), Math.round(appels / nb), Math.round(tri / nb / 1000) + " k", `${cv.width}×${cv.height}`, g ? (g.pret ? (pretEn / 1000).toFixed(1).replace(".", ",") + " s" : "NON PRÊT") : "–"]);
    }
    passages.push(lignes);
    const c = (t, g, i) => `<t${g ? "h" : "d"} style="padding:5px 16px 5px 0;text-align:${i ? "right" : "left"};border-bottom:1px solid #2a3346;white-space:nowrap">${t}</t${g ? "h" : "d"}>`;
    panneau.innerHTML =
      `<b>Astéria, système solaire</b> · écran ${innerWidth}×${innerHeight}, densité ${devicePixelRatio} · passage ${passages.length} · ${new Date().toLocaleString("fr-FR")}` +
      `<table style="border-collapse:collapse;margin-top:6px"><tr>${["Vue", "Images/s", "Pire (ms)", "Calcul (ms)", "Appels", "Triangles", "Définition", "Détail prêt en"].map((x, i) => c(x, 1, i)).join("")}</tr>` +
      lignes.map((l) => `<tr>${l.map((x, i) => c(x, 0, i)).join("")}</tr>`).join("") +
      "</table>";
    panneau.style.display = "block";
    bouton.textContent = "Fermer";
    encours = false;
  };
})();
