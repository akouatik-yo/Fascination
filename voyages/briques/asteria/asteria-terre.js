/* Astéria — la plongée vers la Terre : ouvre « La Terre sous cloche » (page à part, briques/terre) dans une iframe
   plein écran, au bout d'une chute vers la planète et d'un hublot de laiton, puis revient au Système solaire.
   Contrat avec la page (postMessage, objet { voyages: "terre", dire }) :
     la Terre dit « avance » (part 0 à 1), « pret », « retour » (date), « erreur » ;
     Astéria dit « dormir » et « reveil » (date) ; elle appelle voyagesBack() de la page pour le retour d'Android.
   Où est la page : un bloc compressé dans ce même fichier (#terre-page, construire.mjs --avec-terre), sinon l'adresse
   donnée par <meta name="voyages-terre"> (posée par l'assemblage de l'application) ou window.VOYAGES_TERRE (essais).
   Sans l'un des deux, TERRE.disponible est faux : ni bouton ni seconde touche.
   La page se prépare sur le même fil que nous et le bloque par moments (textures, nuanceurs) : pendant l'attente, tout
   ce qui bouge (planète, étoiles, lunette) n'est que transform et opacity, joués par le compositeur du navigateur. */
const TERRE = (() => {
  // la page entière est-elle préparée dès que la Terre est approchée ? Non : sa préparation fige le Système solaire
  // (gels de 0,8 et 3 s mesurés). Seul ce qui se fait à part (décompression) est pris d'avance.
  const PAGE_D_AVANCE = false;
  const GARDE = 60000, // la page endormie est gardée ce temps-là après le retour
    SILENCE = 45000, // sans aucune nouvelle de la page : on renonce
    CHUTE = 2000, // chute dessinée par la scène, avant que la page ne prenne le fil
    R_SCENE = 0.2, // rayon de la planète, en hauteurs d'écran : à la fin de cette chute…
    R_TERRE = 0.281, // … et à l'arrivée, le même que dans la page Terre (vue entière)
    R_HUBLOT = 0.36, // rayon de l'ouverture de la lunette
    OUVERT = 3.3; // échelle de la lunette quand elle est sortie de l'écran
  const bloc = document.getElementById("terre-page");
  const meta = document.querySelector('meta[name="voyages-terre"]');
  const adresse = window.VOYAGES_TERRE || (meta && meta.content) || "";
  const disponible = !!(bloc ? window.DecompressionStream : adresse);
  let M = null, // le moteur : { chute, figer, reveiller, toile, reduit, appel }
    phase = "", // "", "chute", "ouverte", "retour"
    cadre = null, // l'iframe
    prete = false,
    endormie = false,
    ouvre = false, // la lunette s'ouvre sur la page (2,3 s)
    octets = null, // promesse de l'adresse blob de la page embarquée
    dom = null,
    arrivee = 0,
    dateDepart = "",
    chuteFinie = false,
    minuteries = [],
    silence = 0,
    garde = 0;
  const plusTard = (f, ms) => minuteries.push(setTimeout(f, ms));
  const oublier = () => {
    minuteries.forEach(clearTimeout);
    minuteries = [];
    clearTimeout(silence);
  };
  const dire = (mot, plus) => {
    try {
      cadre && cadre.contentWindow.postMessage({ voyages: "terre", dire: mot, ...plus }, "*");
    } catch {}
  };

  // ── la page
  function preparerOctets() {
    if (octets || !bloc) return octets || (octets = Promise.resolve(adresse));
    const code = `onmessage=async(e)=>{try{const t=e.data,m=[],pas=4194304;
for(let i=0;i<t.length;i+=pas){const s=atob(t.slice(i,i+pas)),u=new Uint8Array(s.length);for(let j=0;j<s.length;j++)u[j]=s.charCodeAt(j);m.push(u)}
const b=await new Response(new Blob(m).stream().pipeThrough(new DecompressionStream("gzip"))).blob();
postMessage(new Blob([b],{type:"text/html;charset=utf-8"}))}catch(x){postMessage(null)}}`;
    octets = new Promise((oui, non) => {
      const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })),
        w = new Worker(url);
      w.onmessage = (e) => {
        w.terminate();
        URL.revokeObjectURL(url);
        e.data ? oui(URL.createObjectURL(e.data)) : non(new Error("page Terre illisible"));
      };
      w.onerror = () => non(new Error("page Terre illisible"));
      w.postMessage(bloc.textContent.trim());
      bloc.textContent = ""; // vingt mégaoctets de texte rendus
    });
    octets.catch(() => {});
    return octets;
  }
  function charger(date) {
    if (cadre) return;
    prete = endormie = false;
    clearTimeout(garde);
    const f = (cadre = document.createElement("iframe"));
    f.className = "tv-page";
    f.title = "La Terre sous cloche";
    f.setAttribute("allow", "autoplay *; fullscreen *; screen-wake-lock *");
    preparerOctets().then(
      (url) => {
        if (cadre !== f) return;
        f.src = url + "#asteria&date=" + encodeURIComponent(date);
        dom.voile.insertBefore(f, dom.nuit);
      },
      () => cadre === f && echouer(),
    );
    ecouterSilence();
  }
  function ecouterSilence() {
    clearTimeout(silence);
    silence = setTimeout(() => phase === "chute" && echouer(), SILENCE);
  }
  // retire la page et rend son contexte graphique
  function retirer() {
    clearTimeout(garde);
    const f = cadre;
    cadre = null;
    prete = false;
    if (!f) return;
    try {
      for (const c of f.contentDocument.querySelectorAll("canvas")) {
        const gl = c.getContext("webgl2") || c.getContext("webgl");
        gl && gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    } catch {} // page d'une autre origine : la retirer suffit
    f.src = "about:blank";
    f.remove();
  }
  function endormir() {
    dire("dormir");
    endormie = true;
    clearTimeout(garde);
    garde = setTimeout(() => !phase && retirer(), GARDE);
  }
  window.addEventListener("message", (e) => {
    if (!cadre || e.source !== cadre.contentWindow || !e.data || e.data.voyages !== "terre") return;
    const m = e.data;
    if (m.dire === "avance") {
      ecouterSilence();
      avancer(0.08 + 0.84 * borne(+m.part || 0, 0, 1));
    } else if (m.dire === "pret") {
      prete = true;
      clearTimeout(silence);
      avancer(1);
      phase === "chute" ? ouvrirSiPret() : phase || endormir();
    } else if (m.dire === "retour") phase === "ouverte" && revenir(m.date);
    else if (m.dire === "erreur") echouer();
  });

  // ── le hublot
  function etoiles(graine) {
    const c = document.createElement("canvas"),
      n = (c.width = c.height = 640),
      x = c.getContext("2d"),
      h = hasardGraine(graine);
    x.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      const a = h() * Math.PI * 2,
        r = 70 + h() * 250,
        l = 1.5 + r * (0.02 + 0.05 * h()),
        e = 0.35 + 0.65 * h();
      x.strokeStyle = h() > 0.7 ? `rgba(255,226,178,${e})` : `rgba(206,226,255,${e})`;
      x.lineWidth = 0.7 + 1.5 * h() * h();
      x.beginPath();
      x.moveTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r);
      x.lineTo(n / 2 + Math.cos(a) * (r + l), n / 2 + Math.sin(a) * (r + l));
      x.stroke();
    }
    return c;
  }
  function batir() {
    if (dom) return;
    const voile = document.createElement("div");
    voile.id = "terre-voile";
    voile.className = "absent";
    voile.innerHTML = `<div class="tv-etoiles"></div><div class="tv-nuit"></div>
<div class="tv-lunette"><img alt="" draggable="false"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="tv-piste" cx="100" cy="100" r="76.5"/><circle class="tv-arc" cx="100" cy="100" r="76.5" pathLength="1"/></svg></div>
<p class="tv-mot" role="status">Cap sur la Terre</p>`;
    const q = (s) => voile.querySelector(s);
    dom = { voile, ciel: q(".tv-etoiles"), nuit: q(".tv-nuit"), lunette: q(".tv-lunette"), arc: q(".tv-arc"), mot: q(".tv-mot") };
    q("img").src = IMG_INSTRUMENT_LUNETTE;
    [41, 97, 173].forEach((g) => dom.ciel.append(etoiles(g)));
    document.body.append(voile);
  }
  const mesurer = () => dom.voile.style.setProperty("--h", window.innerHeight + "px");
  function avancer(v) {
    v > arrivee && ((arrivee = v), (dom.arc.style.strokeDashoffset = 1 - v));
  }
  const jouer = (el, images, duree, o) => el.animate(images, { duration: duree, fill: "both", easing: "ease-in-out", ...o });
  // la lunette et la nuit qui l'entoure : de = échelle de départ, a = échelle d'arrivée (1 : fermé, OUVERT : hors de l'écran)
  function lunette(de, a, duree, retard = 0) {
    const e = { delay: retard, easing: a > de ? "cubic-bezier(.6,0,.75,.6)" : "cubic-bezier(.2,.6,.25,1)" };
    for (const el of [dom.nuit, dom.lunette]) jouer(el, [{ transform: `scale(${de})` }, { transform: `scale(${a})` }], duree, e);
  }
  // la toile d'Astéria, déplacée et agrandie pour que la planète tombe au même endroit que dans la page Terre
  const pose = (s) => {
    const r = M.toile.parentElement.getBoundingClientRect();
    return `translateY(${(window.innerHeight / 2 - (r.top + r.height / 2)).toFixed(1)}px) scale(${s})`;
  };
  const APPROCHE = R_TERRE / R_SCENE;

  // ── aller
  function plonger(date) {
    if (!disponible || phase || !M) return false;
    batir();
    mesurer();
    oublier();
    clearTimeout(garde);
    phase = "chute";
    chuteFinie = false;
    arrivee = 0;
    dateDepart = date;
    dom.arc.style.strokeDashoffset = 1;
    dom.voile.className = M.reduit() ? "calme" : "";
    ouvre = false;
    document.body.classList.add("terre-plonge");
    preparerOctets();
    M.chute({ sens: 1, duree: CHUTE, rayon: R_SCENE * window.innerHeight, date });
    jouer(M.toile, [{ transform: "none" }, { transform: pose(1) }], 900);
    lunette(OUVERT, 1, 1700, 150);
    if (cadre && prete) avancer(1);
    else plusTard(() => charger(date), CHUTE - 700);
    plusTard(() => {
      // la dernière image de la scène, tirée fin : le navigateur la rapproche seul pendant que la page se prépare
      M.figer(APPROCHE);
      chuteFinie = true;
      if (!prete) {
        jouer(M.toile, [{ transform: pose(1) }, { transform: pose(APPROCHE) }], 9000, { easing: "cubic-bezier(.15,.55,.35,1)" });
        dom.voile.classList.add("attend");
      }
      ouvrirSiPret();
    }, CHUTE + 50);
    return true;
  }
  function ouvrirSiPret() {
    if (phase !== "chute" || !prete || !chuteFinie || ouvre) return;
    oublier();
    ouvre = true;
    if (endormie) dire("reveil", { date: dateDepart });
    endormie = false;
    const ici = new DOMMatrix(getComputedStyle(M.toile).transform);
    jouer(M.toile, [{ transform: `translateY(${ici.f}px) scale(${ici.a})` }, { transform: pose(APPROCHE) }], 900, { easing: "ease-out" });
    jouer(cadre, [{ opacity: 0 }, { opacity: 1 }], 750, { delay: 350 });
    lunette(1, OUVERT, 1300, 1000);
    dom.voile.classList.remove("attend");
    dom.voile.classList.add("arrive");
    plusTard(() => {
      phase = "ouverte";
      ouvre = false;
      dom.voile.classList.add("ouverte");
      document.body.classList.add("terre-ouverte");
      try {
        cadre.contentWindow.focus();
      } catch {}
    }, 2350);
  }

  // ── retour
  function dateDeLaPage() {
    try {
      return new Date(cadre.contentWindow.terre.clock.time).toISOString();
    } catch {
      return dateDepart;
    }
  }
  function revenir(date) {
    if (!phase || phase === "retour") return;
    const depuisLaPage = phase === "ouverte";
    oublier();
    phase = "retour";
    document.body.classList.remove("terre-ouverte");
    dom.voile.classList.remove("ouverte", "arrive", "attend");
    dom.voile.classList.add("revient");
    const d = date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : dateDepart;
    window.focus();
    if (depuisLaPage) M.chute({ sens: 0, duree: 1, rayon: R_SCENE * window.innerHeight, date: d });
    M.reveiller(d);
    let t = 0;
    if (depuisLaPage) {
      prete && endormir();
      jouer(M.toile, [{ transform: pose(APPROCHE) }, { transform: pose(APPROCHE) }], 1);
      lunette(OUVERT, 1, 850);
      cadre && jouer(cadre, [{ opacity: 1 }, { opacity: 0 }], 450, { delay: 650 });
      t = 1150;
    } else if (cadre) prete ? endormir() : retirer(); // renoncer pendant la préparation : on n'attend plus la page
    plusTard(() => {
      const ici = new DOMMatrix(getComputedStyle(M.toile).transform);
      M.chute({ sens: -1, duree: 1300, rayon: R_SCENE * window.innerHeight, date: d });
      jouer(M.toile, [{ transform: `translateY(${ici.f}px) scale(${ici.a})` }, { transform: "none" }], 1300);
      lunette(1, OUVERT, 1200);
    }, t);
    // les commandes reviennent quand la lunette s'écarte, pas dans son ouverture
    plusTard(() => document.body.classList.remove("terre-plonge"), t + 650);
    plusTard(() => {
      M.toile.getAnimations().forEach((a) => a.cancel());
      M.chute(null);
      dom.voile.className = "absent";
      phase = "";
      oublier();
    }, t + 1350);
  }
  // la page a perdu la main (contexte graphique, erreur) ou se tait : retour, et elle repartira de zéro la prochaine fois
  function echouer() {
    const ouverte = phase === "ouverte";
    const d = ouverte ? dateDeLaPage() : dateDepart;
    prete = false;
    if (phase === "chute" || ouverte) {
      revenir(d);
      ouverte ? plusTard(retirer, 1150) : retirer();
    } else if (phase !== "retour") retirer();
  }

  return {
    disponible,
    PAGE_D_AVANCE,
    get phase() {
      return phase;
    },
    relier(m) {
      M = m;
    },
    plonger,
    revenir,
    // appelée quelques fois par seconde : la Terre est-elle approchée (hors du Voyage), et depuis quand n'a-t-on rien touché ?
    approche(oui, calme, date) {
      if (!disponible || phase || !M) return;
      if (oui) {
        preparerOctets();
        if (PAGE_D_AVANCE && !cadre && calme > 2500) (batir(), mesurer(), charger(date));
      }
    },
    // retour d'Android, languette de la boutique, Échap : la page d'abord, puis on referme ; vrai si c'était pour nous
    reculer() {
      if (!phase) return false;
      if (phase === "ouverte") {
        let pris = false;
        try {
          pris = cadre.contentWindow.voyagesBack() === true;
        } catch {} // page d'une autre origine : on la ferme
        if (!pris) revenir(dateDeLaPage());
      } else if (phase === "chute" && !ouvre) revenir(dateDepart);
      return true;
    },
    redimensionner() {
      if (!phase) return;
      mesurer();
      phase === "chute" && chuteFinie && jouer(M.toile, [{ transform: pose(APPROCHE) }, { transform: pose(APPROCHE) }], 1);
    },
  };
})();
