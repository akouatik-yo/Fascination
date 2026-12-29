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

  /* sur ordinateur (hors de l'application, à la souris) : pas de bouton retour du système. Échap fait la même chose que lui, même quand le
     clavier est dans la page du module, et la languette dit son nom. Au doigt et dans l'application Android, rien ne change. */
  const bureau = () => !window.VoyagesAndroid && !!window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const echap = (e) => {
    if (e.key !== 'Escape' || !M.courant) return;
    e.preventDefault(); e.stopImmediatePropagation(); // en capture : le module est interrogé une seule fois, par voyagesBack
    if (e.repeat) return;
    const u = window.PF && window.PF.ui; if (u && u.pile && u.pile.length) { u.revenir(); return; } // le profil montré par-dessus le module d'abord
    const t = e.target; if (t && t.matches && t.matches('textarea,[contenteditable],input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button])')) { t.blur(); return; } // d'abord sortir du champ
    M.retourAndroid();
  };

  /* « tablette » ne veut rien dire devant un ordinateur : les phrases qui parlent de l'appareil sont reprises à l'affichage, dans la page du
     module. Les tablettes de cire ou de bois (pluriel, « de … ») ne sont pas touchées. */
  const PHRASES = [[/Passe la tablette/g, 'Laisse la place'], [/Posez la tablette/g, 'Lâchez la souris'], [/si ta tablette calcule/g, 'si ton ordinateur calcule'],
    [/Sur tablette/g, 'Sur écran tactile'], [/une tablette récente/g, 'un appareil récent'], [/cette tablette/g, 'cet appareil'], [/(changer|changement) de tablette/g, '$1 d’appareil'],
    [/Pencher la tablette/g, 'Pencher l’écran'], [/\bla tablette\b(?! de )/g, 'l’écran'], [/\bsur tablette\b/g, 'sur petit appareil'], [/^tablette$/g, 'écran']];
  const redire = (n) => { let t = n.nodeValue; if (!t || t.indexOf('ablette') < 0 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode && n.parentNode.nodeName)) return; for (const [r, x] of PHRASES) t = t.replace(r, x); if (t !== n.nodeValue) n.nodeValue = t; };
  const parcourir = (w, n) => { if (n.nodeType === 3) return redire(n); if (n.nodeType !== 1) return; const it = w.document.createTreeWalker(n, 4); for (let q = it.nextNode(); q; q = it.nextNode()) redire(q); };
  const textes = (w) => {
    parcourir(w, w.document.body);
    new w.MutationObserver((L) => { for (const m of L) { if (m.type === 'characterData') redire(m.target); else for (const n of m.addedNodes) parcourir(w, n); } }).observe(w.document.body, { childList: true, characterData: true, subtree: true });
  };

  // dans la page du module : Échap, et pas de menu du navigateur au clic droit (sauf dans un champ de saisie)
  const surOrdinateur = (w) => {
    textes(w);
    w.addEventListener('keydown', echap, true);
    w.addEventListener('contextmenu', (e) => { const t = e.target; if (!(t && t.closest && t.closest('input,textarea,[contenteditable]'))) e.preventDefault(); });
  };

  M.init = (liste) => {
    for (const m of liste || []) M.catalogue.set(m.id, m);
    const meta = document.querySelector('meta[name="bt-modules"]'); if (meta) M.racine = meta.content;
    conteneur = $('#module'); racineScene = $('#scene');
    bouton = $('#module-retour'); bouton.addEventListener('click', () => M.retourModule());
    window.addEventListener('message', (e) => { const v = e.data && e.data.voyages; if (v === 'ouvrir') M.passer(e.data, e.source); else if (v === 'menu' || v === 'aller' || v === 'profil') pont(e.data, e.source); else if (e.data === 'voyages:retour' || (e.data && e.data.voyages === 'retour')) M.fermer(); });
    window.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !M.courant) return; if (bureau()) echap(e); else M.fermer(); });
    if (bureau()) { document.body.classList.add('bureau'); bouton.title = 'Retour à la boutique (Échap)'; el('span', 'retour-nom', bouton, 'Retour à la boutique · Échap'); }
  };
  // le crochet d'un objet : un crochet sur mesure enregistré, sinon les étapes de la conception, sinon l'entrée du catalogue, sinon « zoom »
  M.crochet = (m, pt) => {
    const d = pt.def, e = d.entree || {};
    if (e.crochet && BT.entrees[e.crochet]) return BT.entrees[e.crochet];
    if (e.etapes && e.etapes.length) return BT.entrees.etapes;
    return BT.entrees[m.entree || d.entree_nom || 'zoom'] || BT.entrees.zoom;
  };
  /* la place de la languette : au milieu du bord gauche, sauf là où ce coin porte un bouton (vérifié en 844×390) ; m.retour pour les autres cas */
  const PLACE = { arachnofolies: 'droite-milieu', fourmiliere: 'droite-milieu', kaleidoscope: 'droite-milieu', egide: 'droite-haut', cultures: 'droite-coin',
    cymatique: 'gauche-haut', ferrofluide: 'gauche-haut', lumiere: 'gauche-haut', maladroits: 'gauche-haut', mycelium: 'gauche-haut' };
  const place = (m) => PLACE[m.chemin] || m.retour || 'gauche-milieu';
  /* jamais les deux jeux de ronds : ceux de la boutique se retirent tant qu'un module est là */
  const menus = (oui) => { document.body.classList.toggle('bt-module', !oui); const I = BT.interface; if (window.MENU && I && I.menu) window.MENU.courant = oui ? I.menu : null; };
  M.url = (m) => M.racine + m.chemin + '/index.html' + (m.hash ? '#' + m.hash : '');

  /* ---------- le pont avec les menus communs (briques/menu) ----------
     { voyages:'menu' } : la page a ses deux boutons ronds, dont « Boutique » : la languette disparaît.
     { voyages:'aller', module, scene } : le plan emmène ailleurs ; on change la page dans le même cadre, sans empiler (le retour ramène à la boutique).
     { voyages:'profil' } : la page du visiteur par-dessus le module ; tout ce qui change de visiteur ferme d'abord le module (les sauvegardes sont échangées). */
  function pont(d, source) {
    const ctx = M.courant; if (!ctx || ctx.ferme || source !== ctx.iframe.contentWindow) return;
    if (d.voyages === 'menu') { ctx.menu = true; bouton.className = ''; }
    else if (d.voyages === 'profil') M.profil();
    else M.aller(d.module, d.scene);
  }
  /* la languette ne se montre que pour une page sans menu commun */
  const languette = (ctx, m) => { bouton.className = ctx.menu ? '' : 'visible ' + place(m); };
  M.aller = (chemin, scene) => {
    const ctx = M.courant; if (!ctx || ctx.ferme || !/^[a-z0-9-]+$/.test(String(chemin))) return;
    const fiches = Array.from(M.catalogue.values()).filter((x) => x.chemin === chemin && !x.futur);
    const m = fiches.find((x) => !x.hash) || fiches[0]; if (!m) return;
    ctx.pile = [];
    changerPage(ctx, m, scene ? 'scene=' + encodeURIComponent(scene) : '');
  };
  let gardes = false;
  function garderProfils() {
    const PF = window.PF, UI = PF && PF.ui; if (gardes || !UI) return; gardes = true;
    const dabord = (f) => (...a) => (M.courant ? M.fermerTout().then(() => f(...a)) : f(...a));
    if (UI.registre) UI.registre = dabord(UI.registre);
    if (PF.entrer) PF.entrer = dabord(PF.entrer);
    const rouvrir = PF.rouvrir; // (rend vrai ou faux tout de suite : le module se ferme puis la création s'ouvre)
    if (rouvrir) PF.rouvrir = (c) => { if (!M.courant) return rouvrir(c); M.fermerTout().then(() => rouvrir(c)); return true; };
  }
  M.profil = () => { const PF = window.PF; if (!PF || !PF.ui || !PF.ui.profil) return; garderProfils(); PF.ui.profil();
    /* sous la page du visiteur, le module se met en pause et se tait (menu.js écoute « dessus ») */
    const ctx = M.courant, dire = (oui) => { try { if (M.courant === ctx && !ctx.ferme) ctx.iframe.contentWindow.postMessage({ voyages: 'dessus', oui }, '*'); } catch (e) { /* */ } };
    if (!ctx || ctx.dessus) return; ctx.dessus = true; dire(true);
    const t = setInterval(() => { if (PF.ui.pile && PF.ui.pile.length && M.courant === ctx) return; clearInterval(t); ctx.dessus = false; dire(false); }, 250); };

  M.ouvrir = async (id, pt, opts) => {
    opts = opts || {};
    const m = M.catalogue.get(id);
    if (!m) { console.warn('module inconnu', id); BT.vue.bulle('…', pt.cx, pt.rect[1]); return; }
    if (m.futur) return endormi(m, pt);
    if (M.courant || BT.vue.occupe || (window.PF && window.PF.occupe)) return;   // (pendant un changement de profil, rien ne s'ouvre)
    BT.vue.occupe = true;
    const iframe = el('iframe', 'module-cadre'); iframe.title = m.nom; iframe.setAttribute('allow', 'autoplay *; fullscreen *; accelerometer *; gyroscope *; magnetometer *; microphone *; camera *; midi *; screen-wake-lock *');
    iframe.setAttribute('allowfullscreen', '');
    let fini; const pret = new Promise((r) => (fini = r));
    iframe.addEventListener('load', () => { try { iframe.contentWindow.focus(); if (bureau()) surOrdinateur(iframe.contentWindow); } catch (e) { /* */ } fini(true); });
    const ctx = M.courant = {
      entree: m, pt, iframe, pret: null, conteneur, vue: BT.vue,
      camAvant: opts.camAvant || { x: BT.vue.cam.x, y: BT.vue.cam.y, s: BT.vue.cam.s }, camZoom: opts.camAvant ? { x: BT.vue.cam.x, y: BT.vue.cam.y, s: BT.vue.cam.s } : null,
      get rect() { return BT.vue.rectEcran(pt); },
      voile: (a, ms, c) => BT.vue.voile(a, ms, c), camVers: (c, ms, f) => BT.vue.camVers(c, ms, f), attendre: BT.attendre,
      montrer() { conteneur.classList.add('ouvert'); conteneur.style.clipPath = ''; },
      cacherBoutique() { racineScene.style.display = 'none'; $('#interface').classList.add('masque'); menus(false); BT.pause('module'); BT.son.suspendre(true); BT.vue.suspendre(); }, // la boutique libère ses images pendant que le module vit
    };
    conteneur.textContent = ''; conteneur.appendChild(iframe); conteneur.classList.remove('ouvert');
    const hook = ctx.hook = opts.crochet || M.crochet(m, pt);
    // la page du module se charge d'un coup (scripts, décodage) : avec les étapes de la conception, on attend que l'image de plongée couvre l'écran
    // (ctx.charger() est appelé par l'étape) pour que le travelling reste fluide ; avec les autres crochets, on charge tout de suite
    let lance = false, pretOk; ctx.pret = new Promise((r) => (pretOk = r));
    // le module montre d'abord son écran d'attente (briques/attente) : dès qu'il est peint, on peut l'afficher sans attendre ses scripts
    const attente = new Promise((r) => { const f = (e) => { if (e.data && e.data.voyages === 'attente' && e.source === iframe.contentWindow) { window.removeEventListener('message', f); try { iframe.contentWindow.focus(); } catch (x) { /* */ } r(true); } }; window.addEventListener('message', f); pret.then(() => setTimeout(() => window.removeEventListener('message', f), 0)); });
    ctx.charger = () => { if (lance) return; lance = true; iframe.src = opts.ancre ? M.racine + m.chemin + '/index.html#' + opts.ancre : M.url(m); Promise.race([attente, pret, BT.attendre(20000)]).then(pretOk); };
    if (hook !== BT.entrees.etapes) ctx.charger();
    try { await hook.entrer(ctx); } catch (e) { console.error(e); ctx.montrer(); }
    ctx.cacherBoutique(); conteneur.classList.add('ouvert'); conteneur.style.clipPath = '';
    languette(ctx, ctx.fiche || m); bouton.setAttribute('aria-label', 'Retour à la boutique');
    if (!ctx.menu) { bouton.classList.add('vif'); setTimeout(() => bouton.classList.remove('vif'), 2800); }
    BT.vue.occupe = false; ctx.ouvertA = performance.now();
    if (window.PF && window.PF.ouvertModule) window.PF.ouvertModule(m.chemin);   // profils : visites, temps passé
    if (BT.surModule) BT.surModule(m, true);
  };

  /* depuis le plan des menus, à la boutique : la scène d'un module ; le retour revient ici */
  M.ouvrirScene = async (chemin, scene) => {
    const fiches = Array.from(M.catalogue.values()).filter((x) => x.chemin === chemin && !x.futur);
    const m = fiches.find((x) => !x.hash) || fiches[0], V = BT.vue;
    if (!m) { if (window.MENU && window.MENU.courant) window.MENU.courant.toast('Ce module dort encore'); return; }
    if (M.present) await M.fermerNote();
    const pt = { id: 'plan', cx: V.cam.x, cy: V.cam.y, rect: [V.cam.x - 20, V.cam.y - 20, 40, 40], def: {} };
    return M.ouvrir(m.id, pt, { crochet: BT.entrees.eclat, ancre: 'scene=' + encodeURIComponent(scene) });
  };

  /* la languette : au milieu du bord gauche (m.retour pour un cas particulier) ; comme le retour d'Android, le module referme d'abord son panneau ouvert (voyagesBack), puis la boutique ferme le module */
  M.retourModule = () => {
    const ctx = M.courant; if (!ctx || ctx.ferme) return;
    let pris = false;
    try { const w = ctx.iframe.contentWindow; if (w && typeof w.voyagesBack === 'function') pris = w.voyagesBack() === true; } catch (e) { /* */ }
    if (!pris) M.fermer();
  };

  /* d'un module à l'autre : un module (le Laboratoire, Cultures) demande { voyages:'ouvrir', module, echantillon, appareil } ; on change la page dans le même cadre.
     Le retour revient au module de départ (#reprise : il rouvre là où on l'avait laissé), puis à la boutique. */
  const ANCRE = { microcosmes: (d) => (d.appareil || 'droit') + '=' + encodeURIComponent(d.echantillon), cultures: (d) => 'culture=' + encodeURIComponent(d.echantillon) };
  function changerPage(ctx, m, ancre) {
    ctx.fiche = m; ctx.ouvertA = performance.now(); ctx.iframe.title = m.nom;
    if (window.PF && window.PF.ouvertModule) window.PF.ouvertModule(m.chemin);
    /* replace : rien ne s'ajoute à l'historique ; la languette attend de savoir si la nouvelle page a ses propres menus */
    const url = new URL(M.racine + m.chemin + '/index.html' + (ancre ? '#' + ancre : ''), document.baseURI).href;
    ctx.menu = false; bouton.className = '';
    ctx.iframe.addEventListener('load', () => { if (M.courant === ctx && !ctx.ferme) setTimeout(() => { if (M.courant === ctx && !ctx.ferme && ctx.fiche === m) languette(ctx, m); }, 120); }, { once: true });
    try { ctx.iframe.contentWindow.location.replace(url); } catch (e) { ctx.iframe.src = url; }
  }
  M.passer = (d, source) => {
    const ctx = M.courant; if (!ctx || ctx.ferme || source !== ctx.iframe.contentWindow) return;
    const m = Array.from(M.catalogue.values()).find((x) => x.chemin === d.module && !x.futur && !x.hash); if (!m) return;
    try { source.postMessage({ voyages: 'ouvre' }, '*'); } catch (e) { /* */ }
    (ctx.pile = ctx.pile || []).push(ctx.fiche || ctx.entree);
    changerPage(ctx, m, d.echantillon && ANCRE[d.module] ? ANCRE[d.module](d) : '');
  };

  /* jusqu'à la boutique, même après être passé d'un module à un autre */
  M.fermerTout = async () => { const ctx = M.courant; if (!ctx) return; ctx.pile = []; await M.fermer(); };

  M.fermer = async () => {
    const ctx = M.courant; if (!ctx || ctx.ferme) return;
    if (ctx.pile && ctx.pile.length) { changerPage(ctx, ctx.pile.pop(), 'reprise'); return; }
    ctx.ferme = true;
    bouton.className = '';
    BT.vue.occupe = true;
    racineScene.style.display = ''; $('#interface').classList.remove('masque'); menus(true); BT.vue.mesurer(); await BT.vue.reprendre();
    BT.reprise('module'); BT.son.suspendre(false);
    const hook = ctx.hook;
    try { await hook.sortir(ctx); } catch (e) { console.error(e); }
    // libération : la page du module est vidée puis retirée (contexte WebGL, workers, audio, images)
    try { ctx.iframe.src = 'about:blank'; } catch (e) { /* */ }
    ctx.iframe.remove(); conteneur.textContent = ''; conteneur.classList.remove('ouvert'); conteneur.style.clipPath = '';
    M.courant = null; BT.vue.occupe = false;
    if (window.PF && window.PF.fermeModule) window.PF.fermeModule();   // profils : ramasser ce que le module a annoncé
    if (BT.surModule) BT.surModule(ctx.entree, false);
  };

  /* le retour d'Android : le module d'abord (s'il sait revenir d'un cran en lui-même), puis la boutique */
  M.retourAndroid = () => {
    const ctx = M.courant;
    if (ctx) {
      if (!ctx.ferme) {
        let pris = false;
        try { const w = ctx.iframe.contentWindow; if (w && typeof w.voyagesBack === 'function') pris = w.voyagesBack() === true; else if (w && typeof w.nimbusBack === 'function') pris = w.nimbusBack() === true; } catch (e) { /* page d'une autre origine : on ferme */ }
        if (!pris && performance.now() - ctx.ouvertA > 350) M.fermer();
      }
      return true;
    }
    return false;
  };

  /* ---------- la note manuscrite ----------
     Toucher un objet de module ne l'ouvre plus : la caméra s'approche de l'objet, sans entrer, et une note posée à côté dit ce qu'on peut y faire,
     avec un bouton « Entrer » (qui joue l'entrée du module, depuis ce cadrage). Pour un module endormi : une note courte et mystérieuse, sans bouton.
     Toucher ailleurs, le bouton retour ou le retour d'Android : la caméra recule. Les textes sont dans scenes/notes.json (BT.D.notes). */
  M.present = null;
  M.presenter = async (id, pt) => {
    const V = BT.vue, m = M.catalogue.get(id); if (!m || M.courant || M.present || V.occupe) return;
    const note = (BT.D && BT.D.notes && BT.D.notes[id]) || null;
    if (!note || !note.texte) { if (m.futur) return endormi(m, pt); return M.ouvrir(id, pt); } // pas de note écrite : comme avant
    V.occupe = true; const camAvant = { x: V.cam.x, y: V.cam.y, s: V.cam.s };
    const cible = cadrerNote(pt); M.present = { id, pt, m, camAvant, note }; V.fige = true;
    if (BT.surNav) BT.surNav();
    if (m.futur) endormi(m, pt);
    await V.camVers(cible.cam, 700, 'douce');
    afficherNote(M.present, cible); V.occupe = false;
  };
  // le cadrage : l'objet d'un côté (en haut en portrait), la place de la note de l'autre
  function cadrerNote(pt) {
    const V = BT.vue, vw = V.vw, vh = V.vh, r = pt.rect, portrait = vw < vh;
    const maxW = portrait ? vw * 0.74 : vw * 0.36, maxH = portrait ? vh * 0.32 : vh * 0.6;
    const s = Math.max(V.base * 1.12, Math.min(maxW / r[2], maxH / r[3], V.base * 4.5));
    const cote = pt.cx < V.W / 2 ? 'gauche' : 'droite'; // en paysage l'objet reste de son côté, la note vient de l'autre
    const px = portrait ? vw / 2 : (cote === 'gauche' ? vw * 0.27 : vw * 0.73), py = portrait ? vh * 0.3 : vh * 0.5;
    const cam = V.limites({ x: pt.cx - (px - vw / 2) / s, y: pt.cy - (py - vh / 2) / s, s });
    const ox = vw / 2 + (pt.cx - cam.x) * s, oy = vh / 2 + (pt.cy - cam.y) * s; // où l'objet tombe vraiment (la caméra reste dans le lieu)
    return { cam, ox, oy, lo: r[2] * s, ho: r[3] * s, portrait };
  }
  function afficherNote(P, c) {
    const V = BT.vue, vw = V.vw, vh = V.vh, el0 = $('#note'), n = P.note;
    el0.textContent = ''; el0.className = 'visible';
    const f = el('div', 'note-papier' + (P.m.futur ? ' dort' : ''), el0);
    el('i', 'epingle', f);
    if (n.titre) el('h3', '', f, n.titre);
    el('p', '', f, n.texte);
    if (P.m.futur) { const sc = el('img', 'note-sceau', f); sc.alt = ''; sc.src = ((BT.D && BT.D.images) || 'images/') + 'ui/ui-sceau.webp'; sc.addEventListener('error', () => sc.remove()); }
    else { const b = el('button', 'note-entrer', f, 'Entrer'); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); BT.son.eveiller(); BT.son.jouer('tintement', { niveau: 0.25 }); M.entrer(); }); }
    // la place : sous l'objet en portrait ; en paysage du côté vide, à hauteur de l'objet, sans passer sous les boutons de droite
    const marge = 12; let largeur, gauche, haut;
    if (c.portrait) largeur = Math.min(vw - 2 * marge - 8, 340); else largeur = Math.min(340, vw * 0.4);
    f.style.width = largeur + 'px'; const h = f.offsetHeight;
    if (c.portrait) { // sous l'objet s'il est dans la moitié haute de l'écran, au-dessus sinon (la caméra ne sort pas du lieu)
      gauche = (vw - largeur) / 2; haut = c.oy < vh * 0.5 ? c.oy + c.ho / 2 + 16 : c.oy - c.ho / 2 - 16 - h;
    } else { gauche = c.ox < vw / 2 ? Math.min(vw - largeur - 84, vw * 0.55) : Math.max(vw * 0.06, vw * 0.45 - largeur); haut = c.oy - h / 2; }
    haut = Math.max(66, Math.min(haut, vh - h - 14));
    el0.style.left = gauche + 'px'; el0.style.top = haut + 'px';
    f.style.transform = `rotate(${c.ox < vw / 2 ? 1.6 : -1.6}deg)`;
    f.animate([{ opacity: 0, transform: `translateY(18px) rotate(${c.ox < vw / 2 ? 5 : -5}deg) scale(.94)` }, { opacity: 1, transform: f.style.transform }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    BT.son.jouer('froisse', { niveau: 0.3 });
  }
  M.fermerNote = async () => {
    const P = M.present; if (!P || P.ferme) return; P.ferme = true; const V = BT.vue; V.occupe = true;
    const f = $('#note .note-papier'); if (f) { f.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px)' }], { duration: 220, fill: 'forwards' }); }
    await V.camVers(P.camAvant, 620, 'douce'); $('#note').className = ''; $('#note').textContent = '';
    M.present = null; V.fige = false; V.occupe = false; if (BT.surNav) BT.surNav();
  };
  M.entrer = async () => {
    const P = M.present; if (!P || P.ferme) return; P.ferme = true;
    const f = $('#note .note-papier'); if (f) f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    await BT.attendre(180); $('#note').className = ''; $('#note').textContent = '';
    M.present = null; BT.vue.fige = false; BT.vue.occupe = false;
    await M.ouvrir(P.id, P.pt, { camAvant: P.camAvant });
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
      ctx.vue.camVers({ x: f.x, y: f.y, s: Math.max(f.s, (ctx.camZoom || ctx.camAvant).s * (ctx.camZoom ? 1.1 : 1.4)) }, 760, 'entree');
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
      ctx.vue.camVers({ x: ctx.pt.cx, y: ctx.pt.cy, s: (ctx.camZoom || ctx.camAvant).s * (ctx.camZoom ? 1.2 : 1.8) }, 1100, 'entree');
      document.body.classList.add('plonge'); await ctx.voile(1, 1000, '#03101c'); await ctx.pret; ctx.montrer(); document.body.classList.remove('plonge'); await ctx.voile(0, 900);
    },
    async sortir(ctx) { await ctx.voile(1, 400, '#03101c'); ctx.conteneur.classList.remove('ouvert'); await ctx.camVers(ctx.camAvant, 1, 'lin'); await ctx.voile(0, 900); },
  };
})();
