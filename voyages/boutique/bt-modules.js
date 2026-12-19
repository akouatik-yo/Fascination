/* Voyages · boutique — l'ouverture des modules.
   CHOIX : le module s'ouvre dans une iframe plein écran posée sur la boutique, et non par navigation.
   Pourquoi : la boutique reste vivante en dessous (état, caméra, son choisi, progression) et la transition de retour peut revenir
   exactement à l'objet ; chaque module garde sa propre page (ses variables globales, ses écouteurs, son WebGL) et rien ne fuit de l'un à l'autre ;
   la page d'accueil n'est pas rechargée à chaque retour. Un seul module vit à la fois : à la fermeture, l'iframe est vidée (about:blank) puis retirée,
   ce qui libère le contexte WebGL, les workers, les tampons audio et les images décodées ; pendant l'ouverture la boutique est cachée (display:none)
   et son horloge, son son et ses animations sont arrêtés.
   Chaque module a un CROCHET D'ENTRÉE : BT.entrees.nom = { entrer(ctx), sortir(ctx) } (rendent une promesse). Par défaut « zoom ».
   ctx : { entree (fiche du catalogue), pt (point touché), rect (pixels de l'objet à l'écran), pret (promesse : la page est chargée),
           conteneur, montrer(), cacherBoutique(), voile(a, ms, couleur), camVers(...), attendre(ms) }. */
(function () {
  'use strict';
  const BT = window.BT;
  const { $, el } = BT;
  const M = (BT.modules = { courant: null, catalogue: new Map(), racine: '../briques/' });
  let conteneur, bouton, racineScene;

  M.init = (liste) => {
    for (const m of liste || []) M.catalogue.set(m.id, m);
    const meta = document.querySelector('meta[name="bt-modules"]'); if (meta) M.racine = meta.content;
    conteneur = $('#module'); racineScene = $('#scene');
    bouton = $('#module-retour'); bouton.addEventListener('click', () => M.fermer());
    window.addEventListener('message', (e) => { if (e.data === 'voyages:retour' || (e.data && e.data.voyages === 'retour')) M.fermer(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && M.courant) M.fermer(); });
  };
  // le crochet d'un objet : un crochet sur mesure enregistré, sinon les étapes de la conception, sinon l'entrée du catalogue, sinon « zoom »
  M.crochet = (m, pt) => {
    const d = pt.def, e = d.entree || {};
    if (e.crochet && BT.entrees[e.crochet]) return BT.entrees[e.crochet];
    if (e.etapes && e.etapes.length) return BT.entrees.etapes;
    return BT.entrees[m.entree || d.entree_nom || 'zoom'] || BT.entrees.zoom;
  };
  M.url = (m) => M.racine + m.chemin + '/index.html' + (m.hash ? '#' + m.hash : '');

  M.ouvrir = async (id, pt) => {
    const m = M.catalogue.get(id);
    if (!m) { console.warn('module inconnu', id); BT.vue.bulle('…', pt.cx, pt.rect[1]); return; }
    if (m.futur) return endormi(m, pt);
    if (M.courant || BT.vue.occupe) return;
    BT.vue.occupe = true;
    const iframe = el('iframe', 'module-cadre'); iframe.title = m.nom; iframe.setAttribute('allow', 'autoplay *; fullscreen *; accelerometer *; gyroscope *; magnetometer *; microphone *; midi *; screen-wake-lock *');
    iframe.setAttribute('allowfullscreen', '');
    let fini; const pret = new Promise((r) => (fini = r));
    iframe.addEventListener('load', () => { try { iframe.contentWindow.focus(); } catch (e) { /* */ } fini(true); });
    const ctx = M.courant = {
      entree: m, pt, iframe, pret: null, conteneur, vue: BT.vue,
      camAvant: { x: BT.vue.cam.x, y: BT.vue.cam.y, s: BT.vue.cam.s },
      get rect() { return BT.vue.rectEcran(pt); },
      voile: (a, ms, c) => BT.vue.voile(a, ms, c), camVers: (c, ms, f) => BT.vue.camVers(c, ms, f), attendre: BT.attendre,
      montrer() { conteneur.classList.add('ouvert'); conteneur.style.clipPath = ''; },
      cacherBoutique() { racineScene.style.display = 'none'; $('#interface').classList.add('masque'); BT.pause('module'); BT.son.suspendre(true); BT.vue.suspendre(); }, // la boutique libère ses images pendant que le module vit
    };
    conteneur.textContent = ''; conteneur.appendChild(iframe); conteneur.classList.remove('ouvert');
    const hook = ctx.hook = M.crochet(m, pt);
    // la page du module se charge d'un coup (scripts, décodage) : avec les étapes de la conception, on attend que l'image de plongée couvre l'écran
    // (ctx.charger() est appelé par l'étape) pour que le travelling reste fluide ; avec les autres crochets, on charge tout de suite
    let lance = false, pretOk; ctx.pret = new Promise((r) => (pretOk = r));
    ctx.charger = () => { if (lance) return; lance = true; iframe.src = M.url(m); Promise.race([pret, BT.attendre(20000)]).then(pretOk); };
    if (hook !== BT.entrees.etapes) ctx.charger();
    try { await hook.entrer(ctx); } catch (e) { console.error(e); ctx.montrer(); }
    ctx.cacherBoutique(); conteneur.classList.add('ouvert'); conteneur.style.clipPath = '';
    bouton.className = 'visible ' + (m.retour || 'haut-centre'); bouton.setAttribute('aria-label', 'Retour à la boutique');
    bouton.classList.add('vif'); setTimeout(() => bouton.classList.remove('vif'), 2800);
    BT.vue.occupe = false; ctx.ouvertA = performance.now();
    if (BT.surModule) BT.surModule(m, true);
  };

  M.fermer = async () => {
    const ctx = M.courant; if (!ctx || ctx.ferme) return; ctx.ferme = true;
    bouton.className = '';
    BT.vue.occupe = true;
    racineScene.style.display = ''; $('#interface').classList.remove('masque'); BT.vue.mesurer(); await BT.vue.reprendre();
    BT.reprise('module'); BT.son.suspendre(false);
    const hook = ctx.hook;
    try { await hook.sortir(ctx); } catch (e) { console.error(e); }
    // libération : la page du module est vidée puis retirée (contexte WebGL, workers, audio, images)
    try { ctx.iframe.src = 'about:blank'; } catch (e) { /* */ }
    ctx.iframe.remove(); conteneur.textContent = ''; conteneur.classList.remove('ouvert'); conteneur.style.clipPath = '';
    M.courant = null; BT.vue.occupe = false;
    if (BT.surModule) BT.surModule(ctx.entree, false);
  };

  /* le retour d'Android : le module d'abord (s'il sait revenir d'un cran en lui-même), puis la boutique */
  M.retourAndroid = () => {
    const ctx = M.courant;
    if (ctx) {
      if (!ctx.ferme) {
        let pris = false;
        try { const w = ctx.iframe.contentWindow; if (w && typeof w.nimbusBack === 'function') pris = w.nimbusBack() === true; } catch (e) { /* page d'une autre origine : on ferme */ }
        if (!pris && performance.now() - ctx.ouvertA > 350) M.fermer();
      }
      return true;
    }
    return false;
  };

  /* un module qui dort : on le sent sous le chiffon, il ne s'ouvre pas */
  function endormi(m, pt) {
    const V = BT.vue, r = m.reaction || {};
    BT.son.jouer(r.son || 'dort', { niveau: 0.5, hauteur: r.hauteur });
    BT.ambiance.jaillir('zzz', pt.cx + pt.rect[2] * 0.2, pt.rect[1] + pt.rect[3] * 0.25, {});
    if (r.joue) V.joue(r.joue); if (pt.def.reaction && pt.def.reaction.joue) V.joue(pt.def.reaction.joue);
    // l'objet endormi réagit : son image de réaction apparaît un instant (sceau de lune gardé dans le carnet)
    const lay = 'obj-' + pt.id; if (V.calques.some((q) => q.id === lay)) { V.etat(lay, 'reaction', 200); V.joue(lay, 'secousse'); setTimeout(() => V.etat(lay, 'endormi', 700), ((pt.def.reaction && pt.def.reaction.retour) || 2.5) * 1000); }
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) { /* */ } }
  }

  /* ---------- crochets d'entrée fournis ---------- */
  const E = BT.entrees;
  const marque = (ctx, ms) => ctx.pret.then(() => ctx.attendre(ms || 0));

  // Par défaut : on s'approche de l'objet, une lueur monte, la boutique se fond dans le module ; au retour, on revient à l'objet.
  E.zoom = {
    async entrer(ctx) {
      const r = ctx.pt.rect, f = ctx.vue.cadreSur([r[0] - r[2] * 0.6, r[1] - r[3] * 0.4, r[2] * 2.2, r[3] * 1.8], 1);
      ctx.vue.camVers({ x: f.x, y: f.y, s: Math.max(f.s, ctx.camAvant.s * 1.4) }, 760, 'entree');
      await ctx.attendre(520); const lueur = $('#eclat'); lueur.style.setProperty('--x', ctx.rect.cx + 'px'); lueur.style.setProperty('--y', ctx.rect.cy + 'px'); lueur.classList.add('vif');
      await ctx.attendre(260); await ctx.voile(1, 260, '#0a0710'); lueur.classList.remove('vif');
      await ctx.pret; ctx.montrer(); await ctx.voile(0, 420);
    },
    async sortir(ctx) {
      await ctx.voile(1, 1, '#0a0710'); ctx.conteneur.classList.remove('ouvert');
      await ctx.voile(0, 380);
      await ctx.camVers(ctx.camAvant, 800, 'sortie');
    },
  };

  // Iris : un disque s'ouvre depuis l'objet et laisse voir le module ; au retour il se referme sur l'objet.
  E.iris = {
    async entrer(ctx) {
      const r = ctx.rect, c = ctx.conteneur, fin = Math.hypot(Math.max(r.cx, innerWidth - r.cx), Math.max(r.cy, innerHeight - r.cy)) + 20;
      await ctx.pret; ctx.montrer(); c.style.clipPath = `circle(0px at ${r.cx}px ${r.cy}px)`;
      const a = c.animate([{ clipPath: `circle(0px at ${r.cx}px ${r.cy}px)` }, { clipPath: `circle(${fin}px at ${r.cx}px ${r.cy}px)` }], { duration: 900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
      BT.son.jouer('eclat', { niveau: 0.3 }); await a.finished; a.cancel();
    },
    async sortir(ctx) {
      const r = ctx.rect, c = ctx.conteneur, fin = Math.hypot(Math.max(r.cx, innerWidth - r.cx), Math.max(r.cy, innerHeight - r.cy)) + 20;
      const a = c.animate([{ clipPath: `circle(${fin}px at ${r.cx}px ${r.cy}px)` }, { clipPath: `circle(0px at ${r.cx}px ${r.cy}px)` }], { duration: 700, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
      await a.finished; a.cancel(); c.classList.remove('ouvert');
    },
  };

  // Éclat : un flash blanc, comme un déclic de lumière (objets lumineux).
  E.eclat = {
    async entrer(ctx) { await ctx.voile(1, 180, '#fff7e6'); await ctx.pret; ctx.montrer(); await ctx.voile(0, 700); },
    async sortir(ctx) { await ctx.voile(1, 160, '#fff7e6'); ctx.conteneur.classList.remove('ouvert'); await ctx.voile(0, 600); },
  };

  // Plongée : on s'enfonce dans le noir bleuté (objets liquides ou profonds).
  E.plongee = {
    async entrer(ctx) {
      ctx.vue.camVers({ x: ctx.pt.cx, y: ctx.pt.cy, s: ctx.camAvant.s * 1.8 }, 1100, 'entree');
      document.body.classList.add('plonge'); await ctx.voile(1, 1000, '#03101c'); await ctx.pret; ctx.montrer(); document.body.classList.remove('plonge'); await ctx.voile(0, 900);
    },
    async sortir(ctx) { await ctx.voile(1, 400, '#03101c'); ctx.conteneur.classList.remove('ouvert'); await ctx.camVers(ctx.camAvant, 1, 'lin'); await ctx.voile(0, 900); },
  };
})();
