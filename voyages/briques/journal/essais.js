/* Voyages · essais automatiques. Chargé par journal.js, seulement quand on s'en sert (jamais dans une version sans journal).
   Un seul fichier, deux rôles :
   - le PILOTE, dans la page qui s'affiche (un module, ou la boutique) : il touche, mesure, photographie ;
   - le ROBOT, dans la boutique seulement : il déroule un parcours de dix minutes au plus, garde sa position, pose des questions, écrit le résultat.
   Ils se parlent par messages : un pilote muet ou une page morte n'arrête pas le robot. Les parcours : essais-parcours.js ; les questions :
   essais-questions.js. Dans l'application Android, le pont VoyagesEssais (PontEssais.java) donne de vrais touchers, de vraies captures et l'état de
   l'appareil ; sans lui, tout se rejoue en page seule avec des événements de synthèse. Détails : NOTES.md. */
(function () {
  'use strict';
  const VJ = window.__VJ, api = VJ && VJ.api; if (!api || VJ.essais) return;
  const NATIF = window.VoyagesEssais || null, DPR = window.devicePixelRatio || 1; // la densité vraie, avant toute définition imposée
  const DENSITE = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio'); // l'accesseur d'origine, pour le rendre
  const perf = () => performance.now(), attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const image = () => new Promise((r) => { let f = false; const ok = () => { if (!f) { f = true; r(); } }; api.vraiRAF(ok); setTimeout(ok, 3000); });
  const net = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  /* le robot ne touche jamais ces boutons-là : rien de supprimé, d'exporté, d'enregistré ; pas de micro ; on ne quitte pas l'application */
  const INTERDIT = /\b(supprimer|effacer|vider|exporter|enregistrer|partager|telecharger|importer|ouvrir un son|ouvrir \.|micro|remise a zero|reinitialiser|tout oublier|garder|photo|photographier)\b/;

  /* ================================================================ le pilote */
  const pilote = (() => {
    let geste = false, annule = false;
    const CLIQUABLE = 'button,[role=button],[role=tab],[role=radio],[role=option],[role=menuitem],a,summary,label,select,input,[data-scene],[data-v],[data-mode],[data-espace],[data-banc],[data-id]';
    const nomDe = (e) => api.court(e.getAttribute('aria-label') || e.textContent || e.id, 60);
    const dedans = (e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x > 0 && y > 0 && x < innerWidth && y < innerHeight; };
    /* une cible : { t: 'texte' } ou { s: 'sélecteur' }, avec i (rang) au besoin ; ou { xy: [u, v] }, en fraction de l'écran */
    /* les menus communs (briques/menu) : MN(id) = { mn: id } appelle l'action, SCENE(id) = { sc: id } ouvre la scène du plan, VRAI(id) = { vrai: id }
       ouvre le bon rond puis touche vraiment le bouton. Rien tant que MENU.courant n'existe pas : trouver() attend. */
    const menuDe = () => window.MENU && window.MENU.courant;
    const val = (x) => (typeof x === 'function' ? x() : x);
    function element(N, id) {
      const tous = (l) => (val(l) || []).filter((x) => x && (!x.visible || x.visible())).reduce((a, x) => a.concat(x, x.type === 'groupe' || x.type === 'feuille' || x.id === 'sauver' ? tous(x.elements) : []), []);
      for (const z of ['haut', 'droite', 'gauche', 'bas']) { const it = tous(N.elements(z)).find((x) => x.id === id); if (it) return { it, cote: z === 'haut' || z === 'droite' ? 'haut' : 'bas' }; }
      return null;
    }
    async function lever() { if (window.VOYAGES_ATTENTE && window.VOYAGES_ATTENTE.couvre) { const p = pointLibre(); await jouer([[[0, p[0], p[1]], [60, p[0], p[1]]]]); await attendre(900); } }
    function parMenu(c) {
      const N = menuDe(); if (!N) return [];
      const ordre = (nom, faire) => [{ el: { faire: async () => { await lever(); return (await faire()) || {}; }, getAttribute: () => null, classList: { contains: () => false } }, nom }];
      if (c.sc) {
        const d = window.MENU.plans && window.MENU.plans[N.module], sc = d && d.scenes.find((x) => x.id === c.sc);
        return sc && N.cfg.aller ? ordre(c.nom || sc.nom || c.sc, () => { if (N.fermerFeuille) N.fermerFeuille(); N.cfg.aller(c.sc); }) : [];
      }
      const id = c.mn || c.vrai, x = element(N, id); if (!x) return [];
      const nom = String(val(x.it.nom) || id);
      if (c.mn) return ordre(nom, () => { N.actionner(id); });
      return ordre(nom, async () => {
        if (!N.ouvert[x.cote]) { const rond = N.racine.querySelector('.mn-rond-' + x.cote); if (rond) { await toucherEl(rond); await attendre(600); } }
        const b = N.racine.querySelector('[data-mn="' + id + '"]'); if (!b || !b.getClientRects().length) { N.actionner(id); return { couvert: 'bouton absent du menu ouvert' }; }
        return toucherEl(b);
      });
    }
    const auMenu = (c) => !!(c.mn || c.sc || c.vrai);
    function chercher(c, caches) {
      if (auMenu(c)) return parMenu(c);
      if (c.xy) return [{ xy: [c.xy[0] * innerWidth, c.xy[1] * innerHeight], nom: c.nom || 'point' }];
      let l = (c.rang ? [...document.querySelectorAll('.e-rang')].filter((e) => net(e.textContent).startsWith(net(c.rang))).map((e) => e.querySelector('button')).filter(Boolean) : [...document.querySelectorAll(c.s || CLIQUABLE)]).filter((e) => !e.closest('#vj-hote,#ve-hote') && !e.disabled).map((e) => (e.tagName === 'INPUT' && e.labels && e.labels[0] && (!e.getClientRects().length || +getComputedStyle(e).opacity < 0.05) ? e.labels[0] : e))
        .filter((e) => (caches && c.force) || e.getClientRects().length > 0); // une case à cocher cachée : son étiquette
      const rangs = new Map();
      if (c.t) { const t = net(c.t), n = l.map((e) => [e, net(e.getAttribute('aria-label')), net(e.textContent)]).filter(([, a, b]) => a.includes(t) || b.includes(t)); l = []; [(x) => x === t, (x) => x.startsWith(t), () => true].forEach((f, k) => { for (const x of n) if (!l.includes(x[0]) && (f(x[1]) || f(x[2]))) { l.push(x[0]); rangs.set(x[0], k); } }); } // l'exact d'abord, puis le début, puis le reste
      if (caches) return l.map((el) => ({ el, nom: nomDe(el) }));
      return l.filter((e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); if (n === e && s.visibility === 'hidden') return false; o *= +s.opacity; } return o > 0.05; }).map((el) => ({ el, nom: nomDe(el), r: rangs.get(el) }));
    }
    const defilable = (e) => { for (let n = e.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true; return false; };
    /* le meilleur nom l'emporte, même sous le pli : sinon un médaillon qui répète le nom de la scène gagne sur sa carte (l'accueil ne se quittait pas) */
    const choisir = (c) => { const l = chercher(c); if (auMenu(c)) return l[0] || null; if (c.i != null) return l[c.i] || null; const tete = l.filter((x) => x.r === (l[0] && l[0].r)); return tete.find((x) => x.xy || dedans(x.el)) || (tete[0] && !tete[0].xy && defilable(tete[0].el) ? tete[0] : null) || l.find((x) => x.xy || dedans(x.el)) || l[0] || null; };
    async function trouver(c) {
      let x = choisir(c); if (x || c.vite) return x;
      const guetter = async (ms) => { const f = perf() + ms; while (!x && perf() < f && !annule) { await attendre(200); x = choisir(c); } return x; };
      if (await guetter(c.max || (auMenu(c) ? 8000 : chercher(c, true).length ? 600 : 3000)) || annule) return x;
      const p = pointLibre(); await jouer([[[0, p[0], p[1]], [60, p[0], p[1]]]]); if (await guetter(2200)) return x; // des commandes qui s'effacent toutes seules reviennent au toucher
      if (await ranger() && await guetter(1500)) return x; // une fiche restée ouverte
      return chercher(c, true)[c.i || 0] || null; // là, mais invisible : noté « recouvert », puis ouvert quand même
    }
    /* un point de l'image où l'on peut poser le doigt sans toucher un bouton */
    function pointLibre() {
      let secours = null;
      for (const v of [0.5, 0.42, 0.58, 0.34, 0.66]) for (const u of [0.5, 0.42, 0.58, 0.34, 0.66]) {
        const x = innerWidth * u, y = innerHeight * v, e = document.elementFromPoint(x, y); if (!e) continue;
        if (e.tagName === 'CANVAS') return [x, y]; if (!secours && !e.closest(CLIQUABLE)) secours = [x, y];
      }
      return secours || [innerWidth / 2, innerHeight / 2];
    }
    /* ---- des doigts qui bougent : [[ [t, x, y], … ], …] en millisecondes et en pixels de la page */
    const place = (p, t) => { if (t <= p[0][0]) return p[0]; for (let i = 1; i < p.length; i++) if (t <= p[i][0]) { const a = p[i - 1], b = p[i], k = (t - a[0]) / Math.max(1, b[0] - a[0]); return [t, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } return p[p.length - 1]; };
    /* avant chaque geste, le robot (dans la boutique) s'écarte : son bandeau est au-dessus du module, et le pilote, dans l'iframe, ne peut pas le voir.
       Sans cela, les vrais touchers tombaient sur « J'ai vu un défaut » et « Arrêter ». Le robot fait aussi attendre le geste (pause, défaut, carte). */
    let demande = 0; const reponses = new Map();
    function zones() { // les boutons du module : le bandeau les évite
      const l = []; for (const e of document.querySelectorAll(CLIQUABLE)) { if (l.length >= 120) break; if (e.closest('#vj-hote,#ve-hote') || !e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.width * r.height > innerWidth * innerHeight * 0.5 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth || getComputedStyle(e).visibility === 'hidden') continue; l.push([Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]); }
      return l;
    }
    function trace(doigts) { // les points par où passent les doigts, tous les 20 px au plus
      const l = []; for (const p of doigts) for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[1] - a[1], b[2] - a[2]) / 20)); for (let k = 1; k <= n; k++) l.push([Math.round(a[1] + (b[1] - a[1]) * k / n), Math.round(a[2] + (b[2] - a[2]) * k / n)]); }
      return l;
    }
    function permission(doigts) {
      if (api.HAUT) return VJ.garde ? VJ.garde.ouvrir(trace(doigts), zones()) : Promise.resolve(true);
      return new Promise((ok) => { const n = ++demande; reponses.set(n, ok); window.parent.postMessage({ vj: 'geste', n, pts: trace(doigts), zones: zones() }, '*'); });
    }
    const finGeste = () => { if (api.HAUT) { if (VJ.garde) VJ.garde.fermer(); } else window.parent.postMessage({ vj: 'geste-fin' }, '*'); };
    const accorder = (n, ok) => { const f = reponses.get(n); if (f) { reponses.delete(n); f(ok); } };
    let muet = false; // le pont a parlé, mais aucun toucher n'est arrivé dans la page : on finit avec des touchers de synthèse
    async function jouer(doigts) {
      if (!(await permission(doigts))) return; // parcours arrêté : on ne touche plus à rien
      geste = true;
      try { if (NATIF && !muet) { if (!(await jouerNatif(doigts))) { muet = true; api.touchersMuets = true; await jouerSynthese(doigts); } } else await jouerSynthese(doigts); } finally { setTimeout(() => { geste = false; }, 120); finGeste(); }
    }
    async function jouerNatif(doigts) {
      let dx = 0, dy = 0; try { const r = window.frameElement && window.frameElement.getBoundingClientRect(); if (r) { dx = r.left; dy = r.top; } } catch (e) { /* page isolée : l'iframe est plein écran */ }
      let recu = false; const vu = (e) => { if (e.isTrusted) recu = true; }; addEventListener('pointerdown', vu, true); addEventListener('touchstart', vu, true);
      try {
      NATIF.geste(doigts.map((p) => p.map(([t, x, y]) => [Math.round(t), ((x + dx) * DPR).toFixed(1), ((y + dy) * DPR).toFixed(1)].join(',')).join(';')).join('|'));
      const d = Math.max(...doigts.map((p) => p[p.length - 1][0])); await attendre(d); const f = perf() + 8000; while (NATIF.occupe() && perf() < f) await attendre(30);
      const g = perf() + 1500; while (!recu && perf() < g) await attendre(50); if (!recu) { await image(); await image(); await image(); }
      } catch (e) { /* le pont a échoué : comme s'il était muet */ } finally { removeEventListener('pointerdown', vu, true); removeEventListener('touchstart', vu, true); }
      return recu;
    }
    let numero = 900;
    async function jouerSynthese(doigts) {
      const P = Element.prototype, av = [P.setPointerCapture, P.releasePointerCapture]; // un doigt de synthèse ne se capture pas : sans ceci, les modules lèveraient une erreur
      P.setPointerCapture = function (n) { try { av[0].call(this, n); } catch (e) { /* */ } }; P.releasePointerCapture = function (n) { try { av[1].call(this, n); } catch (e) { /* */ } };
      const l = doigts.map((p, i) => ({ p, id: ++numero, premier: i === 0, etat: 0, el: null, x: p[0][1], y: p[0][2] }));
      const pointeur = (d, type) => d.el && d.el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: d.id, pointerType: 'touch', isPrimary: d.premier, clientX: d.x, clientY: d.y, screenX: d.x, screenY: d.y, width: 20, height: 20, pressure: type === 'pointerup' ? 0 : 0.5, buttons: type === 'pointerup' ? 0 : 1, button: type === 'pointermove' ? -1 : 0 }));
      const tactile = (d, type) => { try { const T = (q) => new Touch({ identifier: q.id, target: q.el, clientX: q.x, clientY: q.y }), poses = l.filter((q) => q.etat === 1 && q.el).map(T); d.el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: type === 'touchend' ? poses.filter((t) => t.identifier !== d.id) : poses, targetTouches: poses.filter((t) => t.target === d.el && (type !== 'touchend' || t.identifier !== d.id)), changedTouches: [T(d)] })); } catch (e) { /* pas de TouchEvent ici */ } };
      const t0 = perf();
      try {
        for (;;) {
          const t = perf() - t0; let vivants = 0;
          for (const d of l) {
            if (d.etat === 2) continue; vivants++;
            if (d.etat === 0) { if (t < d.p[0][0]) continue; d.el = document.elementFromPoint(d.x, d.y) || document.body; d.etat = 1; d.bouge = 0; pointeur(d, 'pointerdown'); tactile(d, 'touchstart'); continue; }
            if (d.el && !d.el.isConnected) d.el = document.elementFromPoint(d.x, d.y) || document.body; // comme un vrai doigt : l'élément touché a été remplacé, la suite va à ce qui est dessous
            const q = place(d.p, t); if (q[1] !== d.x || q[2] !== d.y) { d.bouge += Math.hypot(q[1] - d.x, q[2] - d.y); d.x = q[1]; d.y = q[2]; pointeur(d, 'pointermove'); tactile(d, 'touchmove'); }
            if (t >= d.p[d.p.length - 1][0]) { pointeur(d, 'pointerup'); tactile(d, 'touchend'); d.etat = 2; if (l.length === 1 && d.bouge < 12 && d.p[d.p.length - 1][0] - d.p[0][0] < 600 && d.el.isConnected) d.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: d.x, clientY: d.y, detail: 1 })); }
          }
          if (!vivants) break; await image();
        }
      } finally { P.setPointerCapture = av[0]; P.releasePointerCapture = av[1]; }
    }
    /* ---- les gestes types : deux vitesses de glissé, pincement, appui long, rafale */
    const GESTES = {
      lent: { nom: 'glissé lent', chemin: (x, y, W) => { const p = []; for (let i = 0; i <= 24; i++) p.push([i * 100, x + W * 0.2 * Math.sin(i / 24 * Math.PI * 2), y + W * 0.03 * Math.sin(i / 24 * Math.PI * 4)]); return [[p]]; } },
      vif: { nom: 'glissé vif', chemin: (x, y, W) => [0, 1, 2, 3].map((k) => { const s = k % 2 ? -1 : 1; return [[[0, x - s * W * 0.24, y], [150, x + s * W * 0.24, y - W * 0.02]]]; }), pause: 380 },
      pince: { nom: 'pincement', chemin: (x, y, W) => { const a = W * 0.04, b = W * 0.17; return [[[[0, x - a, y], [900, x - b, y - a], [1800, x - a, y]], [[0, x + a, y], [900, x + b, y + a], [1800, x + a, y]]]]; } },
      long: { nom: 'appui long', chemin: (x, y) => [[[[0, x, y], [1100, x, y]]]] },
      rafale: { nom: 'rafale de touchers', chemin: (x, y, W) => Array.from({ length: 10 }, (_, k) => [[[0, x + W * 0.1 * Math.cos(k * 2.4), y + W * 0.05 * Math.sin(k * 2.4)], [45, x + W * 0.1 * Math.cos(k * 2.4), y + W * 0.05 * Math.sin(k * 2.4)]]]), pause: 70 },
    };
    async function gester(o) {
      const g = GESTES[o.g], [x, y] = o.xy ? [o.xy[0] * innerWidth, o.xy[1] * innerHeight] : pointLibre(), s = api.sonde();
      for (const doigts of g.chemin(x, y, Math.min(innerWidth, innerHeight * 1.7))) {
        if (annule) break; if (o.g === 'rafale') { const e = document.elementFromPoint(doigts[0][0][1], doigts[0][0][2]); if (e && e.closest(CLIQUABLE)) continue; }
        await jouer(doigts); if (g.pause) await attendre(g.pause);
      }
      await attendre(500); const m = s.fin(); await ranger(true); return { nom: g.nom, m };
    }
    async function calmer(min, max, sonde) { // laisse la scène s'installer : au moins `min`, et jusqu'à ce que les images reviennent
      const t = perf(); let n = 0, vu = t;
      while (perf() - t < max && !annule) { await image(); const a = perf(); n = a - vu < 250 ? n + 1 : 0; vu = a; if (a - t >= min && n >= 4) break; if (a - t >= min && a - t > min + 2500) break; }
    }
    /* une fiche ouverte par un geste : on la referme par son bouton, sinon par le retour du module */
    async function ranger(seulementFiche) {
      const f = [...document.querySelectorAll('[role=dialog],dialog[open]')].find((e) => !e.closest('#vj-hote,#ve-hote') && api.visibleEl(e));
      if (f) { const b = [...f.querySelectorAll('button')].find((e) => /^(fermer|×|✕|retour|revenir)/.test(net(nomDe(e))) && dedans(e)); if (b) { await toucherEl(b); await attendre(500); return true; } }
      if (seulementFiche && !f) return false;
      try { if (typeof window.voyagesBack === 'function' && window.voyagesBack() === true) { await attendre(400); return true; } } catch (e) { /* */ }
      return false;
    }
    async function toucherEl(el, xy) {
      if (el && el.faire) return el.faire();
      let r, p = xy, couvert = false;
      if (!p) {
        if (!dedans(el)) { el.scrollIntoView({ block: 'center', inline: 'center' }); await attendre(350); }
        r = el.getBoundingClientRect(); const sur = (x, y) => { const e = document.elementFromPoint(x, y); return e && (el.contains(e) || e.contains(el) || (e.tagName === 'LABEL' && e.control === el)); };
        for (const [u, v] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]]) { const x = r.left + r.width * u, y = r.top + r.height * v; if (sur(x, y)) { p = [x, y]; break; } }
        if (!p) couvert = true;
      }
      if (couvert) { const e = r && r.width ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null; const a = e && e.closest('[id*=accueil],[class*=accueil],[id$=cover],[class~=cover]'); el.click(); if (a && !a.contains(el)) return { accueil: true }; return { couvert: e ? (e.id ? '#' + e.id : '') + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ')[0] + ' ' + e.tagName.toLowerCase() : 'invisible' }; } // recouvert : noté, puis ouvert quand même pour continuer
      await jouer([[[0, p[0], p[1]], [70, p[0], p[1]]]]); return {};
    }
    /* la part de l'écran que couvrent les éléments vitrés (backdrop-filter) qu'on voit : sans elle, « avec ou sans flou » ne dit rien */
    function surfaceVitree() {
      let a = 0;
      for (const e of document.querySelectorAll('*')) {
        const s = getComputedStyle(e), f = s.backdropFilter || s.webkitBackdropFilter; if (!f || f === 'none' || s.visibility === 'hidden' || e.closest('#vj-hote,#ve-hote')) continue;
        let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; if (o < 0.05) continue;
        const r = e.getBoundingClientRect(); a += Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) * Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top));
      }
      return Math.min(100, Math.round(100 * a / (innerWidth * innerHeight)));
    }
    /* certaines scènes n'arrivent qu'après une préparation que le module annonce (window.VOYAGES_PREPARE = { scene, fait, total }) :
       on l'attend avant de juger la scène. `avant` : ce qui était annoncé avant le toucher (un chantier abandonné ne fait pas attendre). */
    const annonce = () => { const P = window.VOYAGES_PREPARE; return P && P.fait < P.total ? P : null; };
    async function preparation(t, avant) {
      await image(); await image(); await attendre(150);
      if (!annonce() || JSON.stringify(annonce()) === avant) return null;
      while (annonce() && perf() - t < 30000 && !annule) await attendre(60);
      return { ms: Math.round(perf() - t), finie: !annonce() };
    }
    const ordres = {
      /* la même scène avec puis sans (flou d'arrière-plan, ou analyse du journal), deux fois en alternance : avec, sans, avec, sans.
         La qualité est figée pendant ce temps ; tout est rétabli à la fin, même si le parcours est interrompu. */
      async alterner(o) {
        const style = document.createElement('style'); style.textContent = '*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}';
        const mettre = (sans) => { if (o.quoi !== 'flou') api.muet(sans); else if (sans) document.documentElement.appendChild(style); else style.remove(); };
        const avec = api.sondeIntermittente(), sans = api.sondeIntermittente(), vitre = []; let tours = 0;
        api.figerQualite(true);
        try {
          for (let k = 0; k < 4 && !annule; k++) {
            const sansLui = k % 2 === 1; mettre(sansLui); await attendre(o.pose);
            if (o.quoi === 'flou' && !sansLui) vitre.push(surfaceVitree());
            const s = sansLui ? sans : avec, f = perf() + o.ms; s.reprendre(); while (perf() < f && !annule) await attendre(Math.min(100, Math.max(5, f - perf()))); s.pause(); tours++;
          }
        } finally { mettre(false); api.figerQualite(false); }
        return { avec: avec.fin(), sans: sans.fin(), vitre: vitre.length ? Math.min(...vitre) : null, tours, scene: api.nomEtape(api.ouEstOn()) };
      },
      async info() { return { module: api.MODULE, version: api.VERSION, utile: api.utile(), maintenant: Math.round(perf()), origine: performance.timeOrigin, scene: api.nomEtape(api.ouEstOn()), qualites: api.qualites(), qualite: api.etatQualite(), definition: api.definition(), contexte: api.contexte() }; },
      async attendreImage(o) { const t = perf(), f = t + o.max; while (!api.utile() && perf() < f && !annule) await attendre(150); const p = await preparation(t, null); if (window.VOYAGES_ESSAI && window.MENU && window.MENU.courant) await Promise.race([window.VOYAGES_ESSAI.pret(), attendre(30000)]); await attendre(o.apres || 1200); return Object.assign(await ordres.info(), { m: api.depart(), attente: p }); },
      async mesurer(o) { const s = api.sonde(), f = perf() + o.ms; while (perf() < f && !annule) await attendre(Math.min(100, Math.max(5, f - perf()))); return { m: s.fin(), scene: api.nomEtape(api.ouEstOn()) }; },
      /* la preuve qu'une scène est vraiment là (un toucher peut ne rien ouvrir sans que rien ne manque dans la page) */
      async attendreElement(o) { const f = perf() + o.max; for (;;) { const e = document.querySelector(o.s); if (e && (e === document.body || (o.t ? net(e.textContent).includes(net(o.t)) : api.visibleEl(e)))) return { la: true }; if (perf() > f || annule) return { la: false }; await attendre(200); } },
      /* un curseur natif ne suit pas un doigt de synthèse : sa valeur est posée, puis annoncée comme le ferait la personne */
      async regler(o) { const e = document.querySelector(o.s); if (!e) return { absent: true }; e.value = o.v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return { v: e.value }; },
      /* Fracas : le canon est réglé et chargé comme le ferait la personne (le robot touche ensuite BIM) ; ce que le tir provoque est noté sur la page, pour servir de preuve */
      async tir(o) {
        const J = window.FC && window.FC.jeu; if (!J || !J.m || !J.M) return { absent: true };
        await attendre(2500); // un niveau qui vient d'arriver n'écoute pas encore son canon
        if (o.zone) { const z = J.M.zones && J.M.zones().find((q) => q.nom === o.zone); return { bim: z ? [z.x / innerWidth, z.y / innerHeight] : null }; } // où toucher, sans rien changer
        if (o.munition) { J.M.charger(o.munition); Object.assign(J.M.valeurs, { plateau: o.plateau, inclinaison: o.inclinaison, puissance: o.puissance }); } // sans munition : le canon tel que le niveau le charge
        document.body.dataset.vjTir = ''; J.m._vjVus = new Set(); // l'espion reste en place d'un tir à l'autre
        if (!J.m._vjEv) { const m = J.m, ev = (m._vjEv = m._ev); m._ev = function (type) { if (!this._vjVus.has(type)) { this._vjVus.add(type); document.body.dataset.vjTir = [...this._vjVus].join(' '); } return ev.apply(this, arguments); }; }
        const z = J.M.zones && J.M.zones().find((q) => q.nom === 'bim'); // sur le rail, le bouton « FEU ! » n'est pas à la même place
        return { charge: J.M.charge, bim: z ? [z.x / innerWidth, z.y / innerHeight] : null };
      },
      /* Paillasse & Compagnie : le labo est en 3D (aucun bouton à viser). Chaque geste passe par les appels du module, puis son effet est attendu : la scène n'est mesurée
         et ses questions posées que s'il a eu lieu (body[data-vj-labo="geste"]). */
      async labo(o) {
        const fin = perf() + (o.max || 30000), PC = window.PC, attendu = async (f) => { while (perf() < fin && !annule) { if (f()) return true; await attendre(200); } return !!f(); };
        delete document.body.dataset.vjLabo;
        if (!PC || !PC.coquille || !await attendu(() => PC.coquille.pret)) return { absent: true };
        const CO = PC.coquille, L = PC.lieux, O = CO.O, S = CO.S, K = CO.K, rep = CO.rep, G = O && O.or;
        const aller = async (id) => { await attendu(() => !L.enRoute); if (PC.plongee && PC.plongee.etat === 'dedans') { PC.plongee.sortir(); await attendu(() => PC.plongee.etat === 'dehors'); } if (L.courant === id) return true; PC.aller(id); return attendu(() => L.courant === id && !L.enRoute); };
        const paillasse = async (id) => { if (!G || !await aller('paillasse')) return false; const e = G.liste.find((q) => q.id === id); if (!e) return false; G.proche = false; G.toucher(id); O.versOr(); return attendu(() => e.occupe); };
        const cuisine = async (id) => { if (!K || !await aller('cuisine')) return false; const X = K.xp[id]; if (!X) return false; K.aller(id); await attendre(1500); K.lancer(id); return attendu(() => X.etat !== 'prete'); };
        const gestes = {
          goutte: async () => { if (!O || !await aller('paillasse')) return false; if (O.etat === 'finie') { O.rejouer(); await attendu(() => O.etat === 'attente'); } O.lacher(); return attendu(() => O.etat === 'reaction' || O.etat === 'finie'); },
          givre: async () => !!O && attendu(() => O.etat === 'finie'),
          or: async () => { if (!G || !await aller('paillasse')) return false; G.toucher('flacon'); O.versOr(); return attendu(() => G.or.K.total > 0.02); },
          bleu: () => paillasse('exp:bleu_bouteille'), flammes: () => paillasse('exp:tests_flamme'), arbre: () => paillasse('exp:arbre_argent'),
          microscope: async () => aller('microscopes') && attendu(() => PC.optiques.actif && PC.optiques.actif.vif && PC.optiques.actif.O),
          /* la plongée se demande au doigt, comme la personne : microscope droit au repos (les gestes d'avant peuvent l'avoir laissé ailleurs), puis un toucher
             au centre de l'image ronde ; la preuve n'est posée que lorsqu'on est dedans */
          plongee: async () => { if (!await gestes.microscope()) return false; const X = PC.optiques, P = PC.plongee;
            if (P.etat === 'dedans') P.sortir();
            if (!await attendu(() => P.etat === 'dehors')) return false;
            let demande = -1e9; // le droit est redemandé tant qu'un autre appareil tient la vue ou que son image est fermée
            if (!await attendu(() => { const A = X.actif; if ((A.app !== 'droit' || !A.plan.visible) && perf() - demande > 6000) { demande = perf(); X.ouvrir('droit'); return false; } return !PC.lieux.enRoute && A.app === 'droit' && A.vif && A.O && A.plan.visible && !A.occupe && !(A.S && A.S.pompe) && !!A.disque; })) return false;
            await attendre(4000);
            const veille = setInterval(() => { if (P.etat === 'dedans') document.body.dataset.vjLabo = 'plongee'; if (P.etat === 'dedans' || annule) clearInterval(veille); }, 300); setTimeout(() => clearInterval(veille), 120000);
            point = [X.actif.disque.x / innerWidth, X.actif.disque.y / innerHeight]; return true; },
          console: async () => aller('console') && attendu(() => PC.optiques.actif && /^me/.test(PC.optiques.actif.app) && PC.optiques.actif.vif),
          portes: async () => { if (!S || !await aller('etuve')) return false; S.ouvrir(true); return attendu(() => S.porte > 0.8); },
          pain: async () => { if (!await gestes.portes()) return false; const p = S.objets['et-pain']; if (!p) return false; S.prendre(p); return attendu(() => S.tenu === p); },
          horloge: async () => { if (!S || !await aller('etuve')) return false; if (S.tenu) S.poser(); const h = S.H; S.regler('vitesse', 2); return attendu(() => S.H > h + 3); },
          lait: () => cuisine('exp:lait_magique'), tour: () => cuisine('exp:tour_densite'), volcan: () => cuisine('exp:volcan_maison'),
          levier: async () => { if (!rep || !await aller('repaire')) return false; const k = rep.k.levier; if (!k) return false; const n = k.etat.n, ou = (du) => { const [u, v] = k.bout(); return rep.versEcran(u + du, v + du * 0.5); }; const doigt = (t, [x, y]) => L.couleursRepaire(() => rep.pointeur(t, x, y)); const a = ou(0); doigt('bas', a); for (let i = 1; i <= 8; i++) { await attendre(120); doigt('bouge', [a[0] + i * 40, a[1] + i * 20]); } const r = await attendu(() => k.etat.n > n); doigt('haut', a); return r; },
          chaudron: async () => { if (!rep || !await aller('repaire')) return false; const c = rep.parties.chaudron; if (!c) return false; c.jouer(Object.keys(PC.fou.melange.ING).slice(0, 2), 0.6); return attendu(() => c.enCours()); },
          dentifrice: async () => { if (!rep || !await aller('repaire')) return false; const c = rep.parties.experiences; if (!c) return false; await attendu(() => !c.enCours()); c.lancer('dentifrice_geant'); return attendu(() => c.enCours() === 'dentifrice_geant'); },
        };
        let fait = false, point = null; try { fait = !!await gestes[o.faire](); } catch (e) { return { panne: String(e && e.message || e) }; }
        if (fait && !point) document.body.dataset.vjLabo = o.faire;
        const A = o.faire === 'plongee' && !fait && PC.optiques && PC.optiques.actif;
        return { fait, toucher: point, raison: A ? 'plongée refusée : état ' + PC.plongee.etat + ', appareil ' + A.app + ', image ' + (A.O ? 'prête' : 'absente') + ', disque ' + (A.plan && A.plan.visible ? 'visible' : 'caché') : '' };
      },
      async compter(o) { const l = chercher(o.c); return { n: l.length, noms: l.slice(0, 40).map((x) => x.nom) }; },
      async toucher(o) {
        const x = await trouver(o.c); if (!x) return { absent: true };
        if (!o.permis && x.nom && INTERDIT.test(net(x.nom).replace(/\bsans (enregistrer|garder)\b/g, ''))) return { interdit: true, texte: x.nom };
        const s = api.sonde(), t = perf(), fin = [], r = { texte: x.nom }, avantP = JSON.stringify(annonce());
        const p = toucherEl(x.el, x.xy); let premiere = 0; const releve = async (a) => { await attendre(Math.max(0, a - (perf() - t))); api.ouvrirFenetre(); await image(); await image(); await image(); try { fin.push([Math.round(perf() - t), api.nettete()]); } catch (e) { /* */ } };
        Object.assign(r, await p); if (api.touchersMuets) r.texte = (r.texte || '') + ' (toucher de synthèse)'; api.vraiRAF(() => api.vraiRAF(() => { premiere = Math.round(perf() - t); }));
        if (o.affiner) { const a = await preparation(t, avantP); if (a) r.attente = a; }
        if (o.affiner && !r.attente) for (const a of [500, 1300, 2600]) { if (annule || a > o.max) break; await releve(a); }
        await calmer(Math.max(0, o.min - (perf() - t)), o.max, s); r.m = s.fin(); r.reaction = premiere; r.scene = api.nomEtape(api.ouEstOn());
        if (o.affiner) { await releve(0); r.nettete = fin; } return r;
      },
      gester, async ranger() { return { fait: await ranger() }; },
      /* qualité et définition imposées. Un module sans juge commun : la densité de pixels annoncée par la page est changée, puis la fenêtre « redimensionnée » */
      /* allumer le son du module : seulement s'il se tait. Un appui de trop le couperait, d'où l'écoute avant et après */
      /* les modules sans bouton à viser (bulles, Astéria, Fracas, lieux du labo, murmuration) : leurs propres appels, puis la preuve body[data-vj-labo="cle"] */
      async appel(o) {
        const fin = perf() + (o.max || 30000), attendu = async (f) => { while (perf() < fin && !annule) { try { if (f()) return true; } catch (e) { /* pas encore là */ } await attendre(200); } return false; };
        const global = (n) => (0, eval)('typeof ' + n + ' !== "undefined" ? ' + n + ' : null'); // « const » de haut niveau : invisibles sur window
        delete document.body.dataset.vjLabo; let fait = false, texte = '', pretMs;
        if (o.de === 'bulles') {
          if (!await attendu(() => window.BU && BU.aller && BU.lieux[o.lieu])) return { absent: true };
          const t0 = perf(); fait = await BU.aller(o.lieu); if (fait) { texte = 'lieu prêt en ' + ((perf() - t0) / 1000).toFixed(1).replace('.', ',') + ' s'; await attendre(900); }
          if (fait && o.essai) { const L = BU.lieux[o.lieu], x = (L.mesures || []).find((q) => q.nom === o.essai); if (!x) return { absent: true, texte: 'essai introuvable : ' + o.essai }; await x.faire.call(L); await attendre(600); }
        } else if (o.de === 'asteria') {
          let E0; if (!await attendu(() => (E0 = global('etat')) && E0.moteur && E0.moteur.scene() && E0.sortie)) return { absent: true };
          const m = E0.moteur, id = o.scene || 'solar';
          if (E0.sortie.id !== id) { m.go(id); if (!await attendu(() => E0.sortie.id === id && m.scene())) return { fait: false }; await attendre(800); }
          if (id === 'solar') {
            const s = m.scene(), G = global('GLOBE'), Ec = global('ECHELLE');
            if (o.astre) s.selectBody(o.astre, true); else s.vueSysteme(true);
            s.finirTrajet(true); const R = s.rayonRepere; s.userInteracted = true;
            if (o.astre) s.targetDistance = R * (1 + o.alt); else if (o.ua) s.targetDistance = Ec.scene(o.ua) * 2.2; else if (o.D) s.targetDistance = o.D;
            s.recalerZoom(); s.suivi = 3;
            const g = o.astre && G && s.repere && G.de(s.repere.def.id);
            if (g) { const t0 = perf(); await attendre(1500); while (!g.pret && perf() - t0 < 15000 && !annule) await attendre(200); pretMs = g.pret ? Math.round(perf() - t0) : null; texte = g.pret ? 'détail prêt en ' + (pretMs / 1000).toFixed(1).replace('.', ',') + ' s' : 'détail pas prêt après 15 s'; } else await attendre(1500);
          }
          fait = true;
        } else if (o.de === 'fracas') {
          if (!await attendu(() => window.FC && FC.ouvrirNiveau && FC.jeu && FC.chapitresEcran)) return { absent: true };
          if (o.plan) { FC.chapitresEcran.ouvrir(); fait = await attendu(() => document.querySelector('.fc-chap')); }
          else { await attendre(1200); FC.chapitresEcran.fermer(); const t0 = perf(); if (await FC.ouvrirNiveau(o.niveau) === false) return { absent: true, texte: 'niveau inconnu : ' + o.niveau }; fait = await attendu(() => FC.jeu.niveau && FC.jeu.niveau.id === o.niveau && FC.jeu.m); texte = 'niveau chargé en ' + ((perf() - t0) / 1000).toFixed(1).replace('.', ',') + ' s'; }
        } else if (o.de === 'labo') {
          const PC = window.PC; if (!await attendu(() => PC && PC.coquille && PC.coquille.pret)) return { absent: true };
          await attendu(() => !PC.lieux.enRoute); if (PC.lieux.courant !== o.lieu) PC.aller(o.lieu); fait = await attendu(() => PC.lieux.courant === o.lieu && !PC.lieux.enRoute);
        } else if (o.de === 'lucioles') {
          /* les coordonnées de la nuit sont celles du décor : ramenées à l'écran, le robot y touche pour de vrai ; la preuve vient quand la nuit a répondu */
          if (!await attendu(() => window.LU && LU.banc && window.LU_PRET)) return { absent: true };
          const B = LU.banc; B.aller('vallee'); B.passer(); await attendre(900);
          if (!o.faire) fait = true;
          else {
            const [vx, vy, k] = B.ech(), ecran = (x, y) => [(x - vx) / k / innerWidth, (y - vy) / k / innerHeight], dedans = ([u, v]) => u > 0.04 && u < 0.96 && v > 0.14 && v < 0.82;
            let xy, vu;
            if (o.faire === 'haie') { if (B.V.ouverte) B.V.fermer(); xy = ecran(815, 540); vu = () => B.V.ouverte; }
            else { const l = LU.village.L.find((q) => q.on && dedans(ecran(q.x, q.y))); if (!l) return { absent: true, texte: 'aucune lumière allumée à l’écran' }; xy = ecran(l.x, l.y); vu = () => !l.on; }
            const f = perf() + 20000, veille = setInterval(() => { if (vu()) { document.body.dataset.vjLabo = o.cle; clearInterval(veille); } else if (perf() > f) clearInterval(veille); }, 200);
            return { fait: false, xy };
          }
        } else if (o.de === 'murmuration') {
          /* marais et plage sont dans le moteur, verger et pré dans MU.lieux ; MU.aller rend le lieu où l'on est (il refuse pendant un passage) */
          if (!await attendu(() => window.MU && MU.aller && (o.lieu === 'marais' || o.lieu === 'plage' || MU.lieux[o.lieu]))) return { absent: true };
          window.MUVol && MUVol.sortir(); window.MUJournee && MUJournee.arreter();
          fait = await attendu(() => MU.aller(o.lieu) === o.lieu); const L = MU.lieux[o.lieu]; if (L && L.charger) await L.charger(); await attendre(1500);
          if (o.vol) { if (!window.MUVol) return { absent: true }; if (MU.vue) MU.vue(); MUVol.entrer({ montre: true }); fait = await attendu(() => MUVol.actif); }
          if (o.journee) { if (!window.MUJournee) return { absent: true }; MUJournee.lancer(); fait = await attendu(() => MUJournee.actif); }
        }
        if (fait) document.body.dataset.vjLabo = o.cle;
        return { fait, texte, pretMs };
      },
      /* l'écran d'attente, avant d'entrer : quand est-il prêt, et attend-il bien le toucher ? */
      async attente() {
        const a = window.VOYAGES_ATTENTE; if (!a || !a.couvre) return { absent: true };
        const f = perf() + 60000; while (!a.pret && a.couvre && perf() < f) await attendre(100);
        const pret = a.pret; await attendre(4000);
        return { pret, attend: a.couvre, pretMs: a.temps.pret ? Math.round(a.temps.pret - a.temps.debut) : null, imageMs: a.temps.image ? Math.round(a.temps.image - a.temps.debut) : null, tenu: 4000 };
      },
      async sonner(o) {
        const entendu = async (ms) => { const f = perf() + ms; while (perf() < f) { if (api.entendu()) return true; await attendre(150); } return false; };
        const r = { avant: await entendu(1500), appuis: 0 };
        for (let k = 0; k < 2 && !(r.apres = r.avant || (k > 0 && await entendu(3500))); k++) { for (const a of o.c.avant || []) { const y = await trouver(a); if (y) { await toucherEl(y.el, y.xy); await attendre(700); } } if (k === 0 && (o.c.avant || []).length && await entendu(2500)) { r.apres = true; break; } const x = await trouver(o.c); if (!x) { r.absent = true; break; } r.texte = x.nom; const e = x.el, mis = e && (e.getAttribute('aria-pressed') === 'true' || e.classList.contains('on')); if (k === 0 && /^(couper|éteindre|désactiver|rendre muet)/i.test(x.nom || '')) { r.dejaMis = true; r.texte = x.nom + ' (déjà allumé, pas touché)'; break; } if (mis && k === 0 && o.franc) { r.dejaMis = true; break; } await toucherEl(x.el, x.xy); r.appuis++; await attendre(600); if (await entendu(3500)) { r.apres = true; break; } if (k === 0 && !o.encore && !(e && e.getAttribute && e.getAttribute('aria-pressed') === 'false')) break; } // l'appui vient de le couper : on rappuie
        /* dernier contrôle : un module peut s'être allumé tout seul au premier toucher, juste avant notre appui, qui l'a alors éteint */
        for (let k = 0; k < 2 && !r.absent && !r.dejaMis; k++) {
          await attendre(k ? 900 : 1600); if (api.etatsSon().includes('running')) break;
          for (const a of o.c.avant || []) { const y = await trouver(Object.assign({}, a, { vite: true })); if (y) { await toucherEl(y.el, y.xy); await attendre(700); } }
          const x = await trouver(o.c); if (!x) break; await toucherEl(x.el, x.xy); r.appuis++; await attendre(900);
        }
        if (o.c.avant) await ranger(); r.etats = api.etatsSon(); return r;
      },
      async forcer(o) {
        const q = api.qualites().some((x) => x.niveaux.length > 1), avant = api.definition(); // un juge à un seul niveau (la murmuration) ne règle que sa définition : rien à forcer
        if (DENSITE) try { Object.defineProperty(window, 'devicePixelRatio', DENSITE); } catch (e) { /* */ }
        if (q) api.forcerQualite(o.r || null);
        if (o.r && o.r.echelle && o.r.echelle !== 1 && !q && DENSITE) Object.defineProperty(window, 'devicePixelRatio', { configurable: true, enumerable: true, get: () => DPR * o.r.echelle, set() { /* */ } });
        if (!q) dispatchEvent(new Event('resize'));
        await attendre(o.ms || 1500); return { juge: q, avant, qualite: api.etatQualite(), definition: api.definition() };
      },
      async photo(o) { const r = await Promise.race([api.capturerGrand(o.larg), attendre(6000)]); return r || {}; },
      async zones() { return { zones: zones() }; },
      async constats() { return { son: api.moteurSon(), l: api.constats(), qualite: api.etatQualite(), definition: api.definition() }; },
      async signaler(o) { api.signaler(o.choix, o.mot, o.quand); return {}; },
      async fiche(o) { if (!window.VOYAGES_ESSAI) return { v: 'verifier', r: 'pilote de fiche absent', carte: o.carte }; window.__essaiJetable = !!(window.ESSAI_PROFIL && window.ESSAI_PROFIL.actif); const r = await window.VOYAGES_ESSAI.jouer(o.f, { carte: o.carte }); if (r.v === 'tirer') { await jouer([[[0, r.point[0], r.point[1]], [70, r.point[0], r.point[1]]]]); return Object.assign(await window.VOYAGES_ESSAI.tir(), { carte: r.carte }); } return r; },
      async micro() { const m = navigator.mediaDevices; if (m && m.__ve) { m.getUserMedia = m.__ve; delete m.__ve; } return {}; },
      async essai(o) { api.essai(o.n); annule = false; try { const m = navigator.mediaDevices; if (m && o.n && !m.__ve) { m.__ve = m.getUserMedia; m.getUserMedia = () => Promise.reject(new DOMException('micro fermé pendant les essais', 'NotAllowedError')); } } catch (e) { /* */ } return {}; },
      async annuler() { annule = true; setTimeout(() => { annule = false; }, 400); return {}; },
      /* « à toi » : la personne a la main, on mesure ses vrais touchers */
      async ecouter(o) {
        const t = perf(), s = api.sonde(), l = [], doigts = new Map(); let simultanes = 0;
        const bas = (e) => { doigts.set(e.pointerId, { t: perf(), x: e.clientX, y: e.clientY, d: 0 }); simultanes = Math.max(simultanes, doigts.size); }, va = (e) => { const d = doigts.get(e.pointerId); if (d) d.d = Math.max(d.d, Math.hypot(e.clientX - d.x, e.clientY - d.y)); };
        const haut = (e) => { const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); l.push({ apres: Math.round(d.t - t), duree: Math.round(perf() - d.t), distance: Math.round(d.d) }); };
        const op = { capture: true, passive: true }, paires = [['pointerdown', bas], ['pointermove', va], ['pointerup', haut], ['pointercancel', haut]]; for (const [n, f] of paires) addEventListener(n, f, op);
        while (perf() - t < o.ms && !annule) await attendre(100); for (const [n, f] of paires) removeEventListener(n, f, op);
        return { m: s.fin(), touchers: l.length, premier: l.length ? l[0].apres : null, glisses: l.filter((x) => x.distance > 24).length, longs: l.filter((x) => x.duree > 450 && x.distance < 24).length, vitesse: Math.round(Math.max(0, ...l.map((x) => x.distance / Math.max(1, x.duree) * 1000))), doigts: simultanes };
      },
    };
    /* un toucher de la personne (et non du robot). Dans l'application, c'est le pont qui compte : un toucher du robot peut arriver en retard, après un gel */
    let surPersonne = null;
    if (!NATIF) addEventListener('pointerdown', (e) => { if (e.isTrusted && !geste && surPersonne && !(e.target && (e.target.id === 've-hote' || (e.target.closest && e.target.closest('[data-rm]'))))) surPersonne(); }, { capture: true, passive: true });
    return { ordres, accorder, surPersonne(f) { surPersonne = f; } };
  })();

  if (!api.HAUT) {
    const dire = (o, t) => window.parent.postMessage(o, '*', t || []);
    addEventListener('message', async (e) => {
      const d = e.data; if (e.source !== window.parent || !d) return; if (d.vj === 'geste-ok') return pilote.accorder(d.n, d.ok); if (d.vj !== 'ordre') return;
      let r; try { const at = window.VOYAGES_ATTENTE; if (at && at.couvre && d.q !== 'attente') await at.passer(); /* l'écran d'attente : le pilote entre dès que c'est prêt */ r = await pilote.ordres[d.q](d.o || {}); } catch (x) { r = { panne: String(x && x.message || x) }; }
      dire({ vj: 'rendu', n: d.n, r }, r && r.octets ? [r.octets] : []);
    });
    pilote.surPersonne(() => dire({ vj: 'personne' }));
    VJ.essais = { pilote }; return;
  }

  /* ================================================================ le robot */
  const PARCOURS = window.VOYAGES_PARCOURS || [], QUESTIONS = window.VOYAGES_QUESTIONS || {};
  const MIN = 60000, LIMITE = 10 * MIN, limite = (p) => (p && p.minutes ? p.minutes * MIN : LIMITE), BLOQUE = 40000, QUESTION = 45000; // rien de nouveau après 9 min 15 ; tout est coupé avant 10 min
  const ISOLE = 'voyages-journal:isole', DRAPEAU = 'voyages-journal:essais', CLE_QUESTIONS = 'voyages-journal:questions', APPAREIL = Math.min(screen.width, screen.height) < 600 ? 'telephone' : 'tablette', APPAREIL_NOM = { telephone: 'téléphone', tablette: 'tablette' }[APPAREIL];
  const ech = api.ech, dureeTexte = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0'); };

  /* ---------- le carnet du robot : une petite base à part, écrite avant chaque étape */
  const base = (() => {
    let p = null; const ouvrir = () => (p = p || new Promise((ok, ko) => { const r = indexedDB.open('voyages-essais', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('cles'); d.createObjectStore('etapes', { keyPath: 'id' }); d.createObjectStore('img', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
    const faire = async (nom, mode, f) => { const b = await ouvrir(); return new Promise((ok, ko) => { const tx = b.transaction(nom, mode, { durability: mode === 'readwrite' ? 'strict' : 'default' }), r = f(tx.objectStore(nom)); tx.oncomplete = () => ok(r && r.result); tx.onerror = tx.onabort = () => ko(tx.error); }); };
    return {
      lire: (k) => faire('cles', 'readonly', (s) => s.get(k)), ecrire: (k, v) => faire('cles', 'readwrite', (s) => s.put(v, k)), oublier: (k) => faire('cles', 'readwrite', (s) => s.delete(k)),
      mettre: (n, o) => faire(n, 'readwrite', (s) => s.put(o)), tout: (n, run) => faire(n, 'readonly', (s) => s.getAll(IDBKeyRange.bound(run + '/', run + '/\uffff'))), vider: (n, run) => faire(n, 'readwrite', (s) => s.delete(IDBKeyRange.bound(run + '/', run + '/\uffff'))),
    };
  })();
  const etatAppareil = () => { if (!NATIF) return null; try { return JSON.parse(NATIF.etat()); } catch (e) { return null; } };

  /* ---------- un parcours mis à plat : une liste d'étapes numérotées, la même à chaque lecture (c'est ce qui permet de reprendre) */
  const TOUS = ['lent', 'vif', 'pince', 'long', 'rafale'], LEGERS = ['lent', 'vif'];
  const REGLAGES = [{ niveau: 'moyenne', echelle: 1 }, { niveau: 'haute', echelle: 1 }, { niveau: 'moyenne', echelle: 0.75 }];
  const COUT = { lent: 3.2, vif: 2.9, pince: 2.6, long: 1.9, rafale: 2.2 };
  function etapes(P) {
    const l = []; const mettre = (o) => { o.i = l.length; l.push(o); };
    for (const M of P.modules) {
      const Q = M.sansQuestions ? {} : QUESTIONS[M.m + (M.hash ? '#' + M.hash : '')] || {}, base0 = { m: M.m, hash: M.hash || '', titre: M.titre || M.m };
      const poser = (cle, sujet) => { for (const q of Q[cle] || []) mettre(Object.assign({}, base0, { op: q.t === 'comparer' ? 'comparer' : 'carte', nom: q.q, cle, sujet: sujet || '', q, est: q.t === 'comparer' ? 22 : q.t === 'action' ? 20 : 9 + (q.ecoute || 0), bonus: !!q.bonus })); };
      const boutique = M.m === 'boutique';
      const mes = M.mesures || {};
      if (!boutique) { mettre(Object.assign({}, base0, { mesures: mes.ouvrir, op: 'ouvrir', nom: M.nomOuverture || 'ouverture à froid', cle: 'ouverture', max: (M.max || 30) * 1000, repos: M.repos || 6, verifAttente: !!M.verifAttente, est: 9 + (M.repos || 6) + (M.verifAttente ? 5 : 0) })); poser('ouverture'); }
      const sonner = () => { mettre(Object.assign({}, base0, { mesures: mes.son, op: 'son', nom: 'le son', cle: 'son', cible: M.son === true ? null : M.son, gestes: M.sonGestes || [], repos: 5, est: 9 })); poser('son'); };
      if (M.son && !M.sonApres) sonner();
      for (const s of M.scenes || []) {
        if (s.op === 'fiche' || s.op === 'manoir') { mettre(Object.assign({}, base0, s)); continue; }
        if (s.spectacle) {
          mettre(Object.assign({}, base0, { op: 'scene', nom: s.nom || 'spectacle', cle: s.cle || 'spectacle', cible: s.spectacle, avant: s.avant, repos: 10, gestes: [], est: 14, bonus: !!s.bonus }));
          for (let k = 2; k <= (s.n || 5); k++) mettre(Object.assign({}, base0, { op: 'scene', nom: (s.nom || 'spectacle') + ' · tableau ' + k, cible: s.suivant || { s: '.voy-suivant' }, vite: true, repos: 10, gestes: [], est: 13, bonus: k > 3 || !!s.bonus }));
          poser(s.cle || 'spectacle', s.nom); if (s.quitter !== null) mettre(Object.assign({}, base0, { op: 'quitter', nom: 'fin du spectacle', cible: s.quitter || { s: '.voy-quitter' }, est: 2, muette: true }));
          continue;
        }
        if (s.flou || s.muet) {
          const quoi = s.flou ? 'flou' : 'muet';
          mettre(Object.assign({}, base0, { op: 'alterner', nom: s.nom || (s.flou ? 'sans flou' : 'journal muet'), cle: quoi, quoi, avant: s.avant, apres: s.apres, est: 21 + 2 * (s.avant || []).length })); poser(quoi);
          continue;
        }
        const g = s.g === 'tout' ? TOUS : Array.isArray(s.g) ? s.g : s.g === 'rien' ? [] : LEGERS, cle = s.cle || s.nom || s.t || s.s || s.mn || s.sc || s.vrai;
        mettre(Object.assign({}, base0, { mesures: s.mesures, op: s.op || 'scene', nom: s.nom || s.t || s.s || cle, cle, deja: !!s.deja, toujours: !!s.toujours, cible: s.ici ? null : s.cible || (s.mn ? { mn: s.mn } : s.sc ? { sc: s.sc } : s.vrai ? { vrai: s.vrai } : s.t ? { t: s.t, s: s.dans || s.s } : s.s ? { s: s.s, i: s.i } : null), lieu: s.lieu, point: s.point, avant: s.avant, apres: s.apres, xy: s.xy, repos: s.repos || 6, gestes: g, est: 4.5 + (s.repos || 6) + (s.attend && s.delai > 30000 ? s.delai / 1000 : 0) + g.reduce((a, k) => a + COUT[k], 0) + (s.avant ? 2 * s.avant.length : 0), bonus: !!s.bonus, regler: s.regler, preuve: s.preuve, texte: s.texte, delai: s.delai, echec: s.echec, insister: s.insister, attend: s.attend, tir: s.tir, labo: s.labo, appel: s.appel ? Object.assign({ cle: cle.replace(/[^a-z0-9]+/gi, '-') }, s.appel) : null, vers: s.vers, haut: s.haut }));
        if (s.appel) Object.assign(l[l.length - 1], { preuve: 'body[data-vj-labo="' + l[l.length - 1].appel.cle + '"]', delai: 5000 });
        poser(cle, s.nom || s.t || cle); // les avis d'abord : la mesure des qualités est longue, et l'on peut arrêter avant sa fin
        if (s.qualites) for (const r of REGLAGES) mettre(Object.assign({}, base0, { op: 'reglage', nom: (s.nom || s.t || cle) + ' · qualité ' + r.niveau + ' ×' + String(r.echelle).replace('.', ','), scene: s.nom || s.t || cle, cle: null, de: cle, reglage: r, est: 4.5, bonus: r.niveau === 'haute' }));
        if (s.qualites) mettre(Object.assign({}, base0, { op: 'liberer', nom: 'qualité rendue au module', est: 1.5, muette: true }));
        if (M.son && M.sonApres && s === M.scenes[0]) sonner(); // le bouton du son n'apparaît qu'une fois entré
      }
      if (!boutique) { poser('fin'); }
      if (!M.sansBilan) mettre(Object.assign({}, base0, { op: 'carte', nom: 'bilan', cle: 'bilan', q: { t: 'bilan', q: 'Tu y reviendrais ?' }, est: 8 }));
      if (!boutique) mettre(Object.assign({}, base0, { mesures: mes.fermer, op: 'fermer', nom: 'retour à la boutique', est: 5 }));
    }
    return l;
  }
  const estimer = (P, avec) => Math.min(limite(P), 1000 * (12 + etapes(P).reduce((s, e) => s + (!avec && /carte|comparer/.test(e.op) ? 0 : e.est), 0)));

  /* ---------- l'écran : un bandeau, des cartes, la liste (ombre fermée aux styles de la page) */
  const ui = (() => {
    const hote = document.createElement('div'); hote.id = 've-hote'; hote.style.cssText = 'position:fixed!important;left:0;top:0;width:0;height:0;margin:0;padding:0;border:0;z-index:2147483647!important;display:block';
    const R = hote.attachShadow({ mode: 'open' }), el = (tag, cls, parent, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (tag === 'button') e.type = 'button'; if (parent) parent.appendChild(e); return e; };
    el('style', '', R, `:host{all:initial}*{box-sizing:border-box;font:15px/1.35 system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
button{min-height:48px;min-width:48px;border-radius:14px;border:1px solid #f3ecdc55;background:#262134;color:#f3ecdc;padding:0 16px;cursor:pointer;touch-action:manipulation}
button.fort{background:#eb963c;color:#1a1207;border-color:#eb963c;font-weight:700}button.on{background:#eb963c;color:#1a1207}button.leger{background:transparent;border-color:transparent;color:#cfc6b4}
.b{position:fixed;display:flex;align-items:center;gap:4px;background:rgba(18,15,26,.74);color:#f3ecdc;border-radius:14px;padding:2px 2px 2px 8px}
.b span{width:118px;font-size:10.5px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.b button{font-size:12px;min-height:40px;min-width:40px;border-radius:12px;padding:0 9px;border:0;background:#ffffff1c;flex:none}
.c{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);width:min(96vw,720px);background:rgba(18,15,26,.93);color:#f3ecdc;border-radius:20px;padding:12px 14px;box-shadow:0 6px 30px #000a}
.c{max-height:calc(100vh - 16px);overflow:auto}.c .sujet{display:block;font-size:12px;color:#cfc6b4;margin:0 0 2px}.c h2,.v h2{margin:0 0 8px;font-size:17px;font-weight:700}.r{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.r+.r{margin-top:8px}.et button{font-size:27px;padding:0;width:56px;height:52px;color:#eb963c;background:#262134}.et button.on{color:#1a1207;background:#eb963c}
.fil{height:3px;background:#eb963c;border-radius:2px;transform-origin:left;margin:8px 0 0}textarea{flex:1 1 100%;min-height:84px;border-radius:14px;border:1px solid #f3ecdc55;background:#0d0b12;color:inherit;padding:8px 12px;resize:none;user-select:text}
.v{position:fixed;inset:0;background:#0f0c16;color:#f3ecdc;overflow:auto;padding:16px max(16px,calc(50vw - 480px)) 40px;touch-action:pan-y}.v p{margin:6px 0 12px;color:#cfc6b4}.v h2{font-size:21px}.v h3{margin:18px 0 8px;font-size:15px;font-weight:700}
.p{display:flex;gap:12px;align-items:center;border:1px solid #f3ecdc2a;border-radius:16px;padding:10px 12px;margin:8px 0;background:#1a1624}.p b{font-size:22px;width:30px;text-align:center;color:#eb963c}.p div{flex:1;min-width:0}.p strong{display:block;font-weight:700}.p small{color:#cfc6b4;font-size:13px;display:block}`);
    document.documentElement.appendChild(hote);
    for (const n of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'click', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'keydown', 'keyup', 'wheel', 'contextmenu']) hote.addEventListener(n, (e) => { if (n === 'pointerdown' && NATIF) try { vusNatif = NATIF.touchers(); } catch (x) { /* */ } e.stopPropagation(); }, { passive: true });
    let bandeau = null, texte = null, coin = 0;
    const COINS = ['left:6px;bottom:6px', 'right:6px;bottom:6px', 'left:76px;top:6px', 'right:6px;top:6px', 'left:50%;transform:translateX(-50%);bottom:6px', 'left:50%;transform:translateX(-50%);top:6px',
      'right:50px;top:58px', 'left:50px;top:58px', 'right:50px;bottom:92px', 'left:50px;bottom:92px']; // les quatre derniers : quand le module a une barre en haut et en bas
    /* le coin le moins gênant : jamais sur un point que le robot va toucher, et le moins possible sur les boutons du module. On n'en change que s'il le faut.
       Si aucun coin n'échappe au geste, le bandeau laisse passer les doigts le temps du geste (un vrai doigt met alors en pause, et le bandeau redevient touchable). */
    function degager(pts, zones) {
      if (!bandeau) return;
      const touche = (r) => pts.some(([x, y]) => x > r.left - 12 && x < r.right + 12 && y > r.top - 12 && y < r.bottom + 12);
      const gene = (r) => (zones || []).reduce((s, [x, y, w, h]) => s + Math.max(0, Math.min(r.right, x + w) - Math.max(r.left, x)) * Math.max(0, Math.min(r.bottom, y + h) - Math.max(r.top, y)), 0);
      const note = (c) => { bandeau.style.cssText = COINS[c]; const r = bandeau.getBoundingClientRect(); return (touche(r) ? 1e9 : 0) + gene(r); };
      let mieux = coin, n = note(coin); for (let c = 0; c < COINS.length && n > 0; c++) { const m = note(c); if (m < n) { n = m; mieux = c; } }
      coin = mieux; bandeau.style.cssText = COINS[coin]; bandeau.style.pointerEvents = touche(bandeau.getBoundingClientRect()) ? 'none' : '';
      const t = retour(); if (t && t.getClientRects().length) t.style.pointerEvents = touche(t.getBoundingClientRect()) ? 'none' : '';
      const o = orange(); if (o) o.style.pointerEvents = touche(o.getBoundingClientRect()) ? 'none' : ''; // le bouton orange laisse passer le doigt du robot
    }
    const retour = () => document.getElementById('module-retour'); // la languette de la boutique, elle aussi au-dessus du module et invisible au pilote
    const orange = () => document.querySelector('.rm-bouton');
    const rendreAuDoigt = () => { if (bandeau) bandeau.style.pointerEvents = ''; if (retour()) retour().style.pointerEvents = ''; if (orange()) orange().style.pointerEvents = ''; };
    /* dans l'application, un clic sur l'interface du robot n'est accepté que si le pont a compté un vrai doigt (ses propres touchers n'y sont pas comptés) */
    let marque = 0, vrai = false; const compte = () => { try { return NATIF.touchers(); } catch (x) { return 0; } }, marquer = () => { if (NATIF) marque = compte(); };
    if (NATIF) { R.addEventListener('pointerdown', () => { const n = compte(); vrai = n > marque; marque = n; }, true); R.addEventListener('click', (e) => { if (!(vrai && e.isTrusted)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); }
    let ouvert = null; const fermer = () => { if (ouvert) { ouvert.remove(); ouvert = null; } };
    return {
      el, R, degager, rendreAuDoigt, marquer, fermer,
      cacher(oui) { hote.style.visibility = oui ? 'hidden' : ''; },
      bandeau(oui) { if (bandeau) { bandeau.remove(); bandeau = null; } if (!oui) return; bandeau = el('div', 'b', R); texte = el('span', '', bandeau); const d = el('button', '', bandeau, 'Un défaut'); d.setAttribute('aria-label', 'J’ai vu un défaut'); d.addEventListener('click', () => robot.defaut()); const a = el('button', '', bandeau, 'Arrêter'); a.addEventListener('click', () => robot.arreter()); bandeau.style.cssText = COINS[coin]; },
      dire(t) { if (texte && texte.textContent !== t) texte.textContent = t; },
      carte() { fermer(); ouvert = el('div', 'c', R); return ouvert; },
      /* la carte se met du côté qui cache le moins de boutons du module (ceux dont on demande justement de se servir) */
      placer(c, zones, haut) {
        const r = c.getBoundingClientRect(), cache = (y) => (zones || []).reduce((s, [x, zy, w, h]) => s + Math.max(0, Math.min(r.right, x + w) - Math.max(r.left, x)) * Math.max(0, Math.min(y + r.height, zy + h) - Math.max(y, zy)), 0);
        if (haut || cache(8) < 0.6 * cache(innerHeight - r.height - 10)) { c.style.top = '8px'; c.style.bottom = 'auto'; }
      }, volet() { fermer(); ouvert = el('div', 'v', R); return ouvert; },
      visible(v) { hote.style.display = v ? 'block' : 'none'; }, monter() { document.documentElement.appendChild(hote); },
    };
  })();
  let vusNatif = 0;

  /* ---------- une carte : rend { … } avec la réponse, ou { sans: true } (délai), { passe: true } */
  function carte(q, delai, options) {
    return new Promise((fin) => {
      const c = ui.carte(), el = ui.el, t0 = perf(), rep = {}; let clos = false, base0 = perf(), mot = null;
      const rendre = (o) => { if (clos) return; clos = true; clearInterval(minuteur); if (mot && mot.value.trim()) o.mot = mot.value.trim().slice(0, 600); robot.redaction(false); o.apres = Math.round((perf() - t0) / 100) / 10; ui.fermer(); if (NATIF) try { vusNatif = NATIF.touchers(); } catch (x) { /* */ } fin(o); };
      robot.clore = () => rendre({ coupe: true });
      const vif = () => { base0 = perf(); };
      c.addEventListener('pointerdown', vif);
      if (q.sujet) el('small', 'sujet', c, q.sujet);
      el('h2', '', c, q.q);
      const boutons = el('div', 'r' + (/etoiles|bilan/.test(q.t) ? ' et' : ''), c), bas = el('div', 'r', c);
      const ajouterMot = () => { const b = el('button', 'leger', bas, 'Ajouter un mot'); b.addEventListener('click', () => { b.remove();
        // on écrit : plus de délai, le temps du parcours s'arrête, et la carte monte (le clavier prend le bas de l'écran)
        robot.redaction(true); fil.style.display = 'none'; c.style.top = '8px'; c.style.bottom = 'auto';
        mot = el('textarea', '', bas); mot.rows = 3; mot.maxLength = 600; mot.placeholder = 'Écris ce que tu veux'; mot.autocomplete = 'off'; mot.addEventListener('input', vif); const ok = el('button', 'fort', bas, 'Valider'); ok.addEventListener('click', () => rendre(Object.assign({ valide: true }, rep))); mot.focus(); }); };
      if (q.t === 'etoiles' || q.t === 'bilan') {
        for (let n = 1; n <= 5; n++) { const b = el('button', '', boutons, '★'); b.setAttribute('aria-label', n + (n > 1 ? ' étoiles' : ' étoile')); b.addEventListener('click', () => { rep.etoiles = n; [...boutons.children].forEach((x, k) => { x.className = k < n ? 'on' : ''; }); if (!mot) setTimeout(() => rendre(Object.assign({}, rep)), 350); }); }
        if (q.gauche || q.droite) el('span', 'leg', boutons, '1 : ' + (q.gauche || '') + ' · 5 : ' + (q.droite || ''));
        if (q.t === 'bilan') { const d = el('button', '', bas, 'Un défaut à signaler ?'); d.addEventListener('click', () => { rendre(Object.assign({ defaut: true }, rep)); }); }
      } else if (q.t === 'choix') {
        const choisis = new Set(); for (const r of q.r) { const b = el('button', '', boutons, r); b.addEventListener('click', () => { if (!q.plusieurs) { b.className = 'on'; rep.choix = [r]; if (!mot) setTimeout(() => rendre(Object.assign({}, rep)), 250); return; } if (choisis.has(r)) choisis.delete(r); else choisis.add(r); b.className = choisis.has(r) ? 'on' : ''; rep.choix = [...choisis]; }); }
        if (q.plusieurs) { const ok = el('button', 'fort', bas, 'Valider'); ok.addEventListener('click', () => rendre(Object.assign({}, rep))); }
      } else if (q.t === 'action') {
        const b = el('button', 'fort', boutons, 'C’est fait'); b.addEventListener('click', () => rendre({ fait: true })); el('span', '', boutons, 'À toi de jouer.');
      } else if (q.t === 'message') { for (const [r, v, fort] of q.r) { const b = el('button', fort ? 'fort' : '', boutons, r); b.addEventListener('click', () => rendre({ choix: v })); } }
      if (q.t !== 'message') { if (q.t !== 'action') ajouterMot(); const p = el('button', 'leger', bas, 'Passer'); p.addEventListener('click', () => rendre({ passe: true })); }
      const fil = el('div', 'fil', c);
      const minuteur = setInterval(() => { if (mot) { if (perf() - base0 > 600000) rendre(Object.assign({}, rep)); return; } // un mot en cours n'est jamais coupé (dix minutes sans une lettre : la personne est partie)
        if (perf() - t0 > 120000) return rendre(Object.assign({ sans: !rep.etoiles && !rep.choix }, rep)); // deux minutes au plus, sans écriture
        const k = 1 - (perf() - base0) / delai; fil.style.transform = 'scaleX(' + Math.max(0, k).toFixed(3) + ')'; if (k <= 0) rendre(rep.etoiles || rep.choix ? Object.assign({}, rep) : { sans: true }); }, 250);
      ui.placer(c, options && options.zones, q.haut);
      if (options && options.surPret) options.surPret(rendre);
    });
  }

  /* ---------- le manoir : la boutique ouvre le domaine ; on s'y déplace par DM.aller */
  async function manoirOuvrir() {
    const D = window.BT.domaine; if (!D || !window.DM) throw new Error('erreur : pas de manoir dans cette version');
    if (!D.actif) { await fermerModule(); await Promise.race([Promise.resolve(D.ouvrir()).catch(() => {}), attendre(30000)]); await attendreQue(() => window.DM.ou(), 30000); await attendre(1000); }
    try { window.DM.accueil.cacher(); } catch (e) { /* déjà caché */ }
  }
  const manoirPret = () => { const i = window.MANOIR && window.MANOIR.interne && window.MANOIR.interne(); return !(i && (i.trans || i.charge || i.passage || i.sablier.occupe)); };
  async function manoirAller(adresse) {
    const [lieu, vue] = adresse.split('/'), fin = perf() + 30000, la = () => { const o = window.DM.ou(); return !!o && o.lieu === lieu && (!vue || o.vue === vue); };
    while (!la() && perf() < fin && !arret) { await Promise.race([window.DM.aller(adresse), attendre(25000)]); if (!la()) await attendre(300); else break; }
    await attendreQue(manoirPret, 20000); return la();
  }
  /* l'image est-elle noire ? (capture de l'écran dans l'application, image recomposée sinon) null : pas pu regarder */
  async function noire(e) {
    try {
      let blob = null;
      if (NATIF) { let b = ''; ui.cacher(true); NATIF.photo('noir', 160, 50); for (let k = 0; k < 40 && !b; k++) { await attendre(40); b = NATIF.photoPrete('noir'); } ui.cacher(false); if (b && b !== 'echec') blob = await (await fetch('data:image/jpeg;base64,' + b)).blob(); }
      if (!blob) { const x = await ordonner(e, 'photo', { larg: 160 }, 6000); if (x && x.octets) blob = new Blob([x.octets], { type: 'image/jpeg' }); }
      if (!blob) return null; const bm = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = 32; c.height = 18; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0, 32, 18); const p = g.getImageData(0, 0, 32, 18).data;
      let clairs = 0; for (let i = 0; i < p.length; i += 4) if (p[i] + p[i + 1] + p[i + 2] > 42) clairs++; return clairs < 3;
    } catch (x) { return null; }
  }

  /* ---------- la consigne d'une étape à toi : sans délai, le temps du parcours arrêté, repliable pour laisser la place */
  function consigne(e) {
    return new Promise((fin) => {
      const el = ui.el, c = ui.carte(); carteOuverte = true; robot.redaction(true);
      const rendre = (o) => { clearInterval(veille); carteOuverte = false; robot.clore = null; robot.redaction(false); ui.fermer(); if (NATIF) try { vusNatif = NATIF.touchers(); } catch (x) { /* */ } fin(o); };
      robot.clore = () => rendre({ passe: true });
      const veille = setInterval(() => { if (arret) rendre({ passe: true }); }, 500);
      el('small', 'sujet', c, 'Étape ' + (S.i + 1) + ' sur ' + E.length + ' · ' + e.titre); el('h2', '', c, e.consigne);
      const rangee = el('div', 'r', c); for (const t of e.choix) { const b = el('button', t === e.choix[0] ? 'fort' : '', rangee, t); b.addEventListener('click', () => rendre({ choix: t })); }
      const bas = el('div', 'r', c), p = el('button', 'leger', bas, 'Passer'); p.addEventListener('click', () => rendre({ passe: true }));
      const m = el('button', 'leger', bas, 'Cacher, je fais le geste'); let plie = false;
      m.addEventListener('click', () => { plie = !plie; for (const x of c.children) if (x !== bas) x.style.display = plie ? 'none' : ''; p.style.display = plie ? 'none' : ''; c.style.width = plie ? 'auto' : ''; c.style.left = plie ? 'auto' : ''; c.style.right = plie ? '8px' : ''; c.style.transform = plie ? 'none' : ''; m.textContent = plie ? 'Voir la consigne' : 'Cacher, je fais le geste'; });
    });
  }

  /* ---------- le bouton orange (brique remarques) : à la place de la pastille pendant les essais ; chaque note garde l'étape et l'expérience */
  const ICI_SRC = (document.currentScript && document.currentScript.src) || location.href;
  let noteDevant = false; // pendant la carte ou le menu d'une note, l'écran du robot s'efface : il passait devant
  setInterval(() => { const R = window.REMARQUES, e = R && R.etat && R.etat(), v = !!(e && (e.carte || e.menu)); if (v !== noteDevant) { noteDevant = v; ui.cacher(v); } }, 250);
  function remarques(oui) {
    if (!oui) { if (window.REMARQUES) window.REMARQUES.montrer(false); return; }
    const installer = () => window.REMARQUES && window.REMARQUES.installer({
      version: api.VERSION,
      pause: (oui) => { if (enMarche && !carteOuverte) robot.redaction(oui); },
      ou: () => { const e = (S && E[S.i]) || {}; return { module: e.m || '', essai: S ? S.n : 0, etape: S ? S.i + 1 : 0, experience: e.fiche ? e.m + '/' + e.fiche[0] : (e.mesures || []).join(' '), lieu: (e.titre || '') + (S ? ' · essai ' + S.n + ', étape ' + (S.i + 1) : '') }; },
      capturer: async () => { const e = (S && E[S.i]) || { m: 'boutique' }; let blob = null; if (NATIF) { let b = ''; NATIF.photo('remarque', 1280, 80); for (let k = 0; k < 60 && !b; k++) { await attendre(60); b = NATIF.photoPrete('remarque'); } if (b && b !== 'echec') blob = await (await fetch('data:image/jpeg;base64,' + b)).blob(); } if (!blob) { const r = await ordonner(e, 'photo', { larg: 960 }, 8000).catch(() => null); if (r && r.octets) blob = new Blob([r.octets], { type: 'image/jpeg' }); } const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180; if (!blob) return cv; const bm = await createImageBitmap(blob); cv.width = bm.width; cv.height = bm.height; cv.getContext('2d').drawImage(bm, 0, 0); return cv; },
    });
    if (window.REMARQUES) return installer();
    const dir = new URL('../remarques/', ICI_SRC).href;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = dir + 'remarques.css'; document.head.appendChild(l);
    const x = document.createElement('script'); x.src = dir + 'remarques.js'; x.onload = installer; document.head.appendChild(x);
  }

  /* une note en cours (geste, carte, menu) : le robot ne touche plus à rien */
  const noteEnCours = () => { const R = window.REMARQUES; if (!R || !R.etat) return false; const e = R.etat(); return !!(e.phase || e.carte || e.menu); };

  /* ---------- le robot */
  const robot = {};
  let S = null, E = [], P = null, enMarche = false, pause = null, attenteDefaut = false, gesteFin = 0, arret = false, etapeA = 0, horloge = 0, abandonEtape = null, carteOuverte = false, verrou = null;
  let redaction = false; // un mot en cours d'écriture
  const arrete = () => pause || attenteDefaut || redaction; // le temps ne compte pas
  const actif = () => (S ? S.actif + (arrete() ? 0 : perf() - etapeA) : 0);
  const compter = () => { if (!arrete()) S.actif += perf() - etapeA; etapeA = perf(); };
  const chien = (ms, f) => { let reste = ms; const id = setInterval(() => { if (!arrete() && (reste -= 250) <= 0) { clearInterval(id); f(); } }, 250); return () => clearInterval(id); }; // un délai qui attend pendant les pauses
  robot.redaction = (v) => { if (!S || v === redaction) return; if (v) { compter(); redaction = true; } else { redaction = false; etapeA = perf(); } };
  /* un geste du pilote : il attend la fin d'une pause, d'un défaut ou d'une carte, et le bandeau s'ôte de son chemin */
  VJ.garde = {
    async ouvrir(pts, zones) {
      while (enMarche && !arret && (arrete() || carteOuverte || noteEnCours())) await attendre(200);
      if (arret) return false;
      clearTimeout(gesteFin); ui.marquer(); ui.degager(pts, zones); await image(); await image(); return true;
    },
    fermer() { clearTimeout(gesteFin); gesteFin = setTimeout(() => ui.rendreAuDoigt(), 200); },
  };
  const sauver = () => base.ecrire('serie', S);

  /* parler au pilote : ici (la boutique) ou dans la page du module */
  const cadre = () => { const c = window.BT && window.BT.modules && window.BT.modules.courant; return c ? c.iframe : null; };
  let nOrdre = 0, parti = false; const attentes = new Map(); let pret = null; // parti : la page du module s'est rechargée, son pilote n'est plus là
  addEventListener('message', (e) => {
    const d = e.data, f = cadre(); if (!d || !f || e.source !== f.contentWindow) return;
    if (d.vj === 'rendu') { const r = attentes.get(d.n); if (r) { attentes.delete(d.n); r(d.r); } }
    else if (d.vj === 'pilote-pret') { if (pret) pret(d.ok); }
    else if (d.vj === 'personne') personne();
    else if (d.vj === 'geste') { const b = f.getBoundingClientRect(), pts = d.pts.map(([x, y]) => [x + b.left, y + b.top]), z = d.zones.map(([x, y, w, h]) => [x + b.left, y + b.top, w, h]); VJ.garde.ouvrir(pts, z).then((ok) => { if (f.contentWindow) f.contentWindow.postMessage({ vj: 'geste-ok', n: d.n, ok }, '*'); }); }
    else if (d.vj === 'geste-fin') VJ.garde.fermer();
  });
  const ici = (e) => e.m === 'boutique';
  /* certains modules rechargent leur page pour changer de scène : le pilote disparaît avec l'ordre en cours. Une fois le module ouvert, tout nouveau
     « load » de son cadre est un rechargement : l'étape s'arrête là, la suivante rouvre le module. (Le délai de garde de chaque ordre reste.) */
  function surveiller(f) {
    const poser = () => { if (cadre() !== f) return; f.addEventListener('load', () => { if (cadre() !== f) return; parti = true; if (S) S.ouvert = null; for (const [n, r] of attentes) { attentes.delete(n); r({ recharge: true }); } }); };
    let d = null; try { d = f.contentDocument; } catch (e) { /* cadre isolé */ }
    if (d && d.readyState !== 'complete') f.addEventListener('load', () => poser(), { once: true }); else poser();
  }
  function ordonner(e, q, o, delai) {
    if (ici(e)) return new Promise((ok, ko) => { const fin = chien(delai || BLOQUE, () => ko(new Error('bloquée'))); pilote.ordres[q](o || {}).then((x) => { fin(); ok(x); }, (x) => { fin(); ok({ panne: String(x) }); }); });
    const f = cadre(); if (!f) return Promise.reject(new Error('module fermé'));
    if (parti) return Promise.reject(new Error('rechargée'));
    return new Promise((ok, ko) => { const n = ++nOrdre; const fin = chien(delai || BLOQUE, () => { if (attentes.delete(n)) ko(new Error('bloquée')); }); attentes.set(n, (x) => { fin(); if (x && x.recharge) ko(new Error('rechargée')); else ok(x); }); f.contentWindow.postMessage({ vj: 'ordre', n, q, o: o || {} }, '*'); });
  }
  const T = (ms) => ms * (S && S.options.allure || 1); // « allure » : les vérifications jouent un parcours en accéléré

  /* ---- la photo : l'écran entier dans l'application, sinon l'image recomposée par le journal */
  async function photographier(e, legende) {
    try {
      const id = S.run + '/' + String(e.i).padStart(3, '0') + '-' + (++S.photos); let o = null;
      if (NATIF) {
        let b = ''; ui.cacher(true); // le bandeau n'est pas sur les captures
        try { await image(); await image(); await attendre(80); NATIF.photo(id, 960, 62); const f = perf() + 4000; while (perf() < f) { await attendre(60); b = NATIF.photoPrete(id); if (b) break; } } finally { ui.cacher(false); }
        if (b && b !== 'echec') { const t = atob(b), a = new Uint8Array(t.length); for (let k = 0; k < t.length; k++) a[k] = t.charCodeAt(k); o = { octets: a.buffer, l: 960, h: Math.round(960 * innerHeight / innerWidth), vraie: true }; }
      }
      if (!o) { const r = await ordonner(e, 'photo', { larg: 960 }, 8000).catch(() => null); if (r && r.octets) o = r; }
      if (!o) return null;
      await base.mettre('img', { id, m: e.m, legende: legende || e.nom, t: Date.now(), l: o.l, h: o.h, vraie: !!o.vraie, octets: o.octets }); return id;
    } catch (x) { return null; }
  }

  /* ---- ouvrir et fermer un module, par la mécanique de la boutique */
  const trouverFiche = (e) => [...window.BT.modules.catalogue.values()].find((m) => !m.futur && m.chemin === e.m && (m.hash || '') === e.hash);
  const present = (e) => ici(e) || !!(window.BT && window.BT.modules && trouverFiche(e));
  async function attendreQue(f, max) { const t = perf(); while (!f()) { if (perf() - t > max) return false; await attendre(80); } return true; }
  async function fermerModule() {
    parti = false;
    const M = window.BT.modules; if (M.present) { M.fermerNote(); await attendreQue(() => !M.present, 4000); }
    if (!M.courant) return true; M.fermer(); return attendreQue(() => !M.courant && !window.BT.vue.occupe, BLOQUE);
  }
  async function ouvrirModule(e) {
    const V = window.BT.vue, M = window.BT.modules, m = trouverFiche(e);
    await fermerModule(); parti = false; await attendreQue(() => !V.occupe, 8000);
    for (const k of Object.keys(localStorage)) if (/:qualite:/.test(k)) localStorage.removeItem(k); // chaque module part de sa qualité de départ (les réglages sont rendus à la fin)
    const t = performance.timeOrigin + perf(), c = V.cam, r = 60 / c.s;
    pret = null; const recu = new Promise((ok) => { pret = ok; });
    M.ouvrir(m.id, { id: 'essais', cx: c.x, cy: c.y, rect: [c.x - r, c.y - r, 2 * r, 2 * r], def: {}, plan: 0 }, { crochet: window.BT.entrees.zoom }).catch(() => {});
    const appel = setInterval(() => { const f = cadre(); if (f && f.contentWindow) try { f.contentWindow.postMessage({ vj: 'pilote' }, '*'); } catch (x) { /* */ } }, 300);
    try { const ok = await Promise.race([recu, attendre(BLOQUE).then(() => null)]); if (!ok) throw new Error(ok === null ? 'bloquée' : 'pilote absent'); } finally { clearInterval(appel); }
    surveiller(cadre());
    e.ecran = e.verifAttente ? await ordonner(e, 'attente', {}, 90000) : null;
    await ordonner(e, 'essai', { n: S.n }); S.ouvert = e.m + '#' + e.hash; return t;
  }
  const ouvertIci = (e) => ici(e) || (!!cadre() && S.ouvert === e.m + '#' + e.hash);

  /* ---- l'état de l'appareil, par étape */
  const resumeAppareil = () => { const a = etatAppareil(); return a ? { memLibre: a.memoireLibreMo, app: a.memoireAppMo, chaleur: a.thermique, batterie: a.batterie, temp: a.batterieTemp, cpu: a.cpuPourcent } : null; };

  /* ---- chaque sorte d'étape rend un résultat */
  const faire = {
    async ouvrir(e, r) {
      const t = await ouvrirModule(e); const a = await ordonner(e, 'attendreImage', { max: Math.max(20000, T(e.max)), apres: T(1200) }, e.max + BLOQUE);
      if (a.attente) r.attente = a.attente;
      if (e.ecran && !e.ecran.absent) { const x = e.ecran, sec = (v) => (v == null ? '?' : (v / 1000).toFixed(1).replace('.', ',')); r.ecran = x; r.texte = 'écran d’attente : image en ' + sec(x.imageMs) + ' s, prêt en ' + sec(x.pretMs) + ' s, ' + (x.attend ? 'il attend bien le toucher' : 'il est parti sans toucher'); if (!x.attend) r.constats.push({ type: 'attente', texte: 'l’écran d’attente n’attend pas le toucher' }); }
      r.premiere = a.utile ? Math.round(a.origine + a.utile - t) : null; if (r.premiere && e.ecran && e.ecran.tenu && r.premiere > (e.ecran.pretMs || 0) + e.ecran.tenu) r.premiere -= e.ecran.tenu; r.premierePage = a.utile || null; if (!a.utile) r.constats.push({ type: 'sans-image', texte: 'aucune image utile en ' + Math.round(e.max / 1000) + ' s' });
      r.phases.push({ nom: 'arrivée', m: a.m }); r.scene = a.scene; r.contexte = a.contexte; if (!S.contexte) S.contexte = a.contexte;
      await reposer(e, r);
    },
    async scene(e, r) {
      const dejaLa = !e.toujours && e.avant && e.cible && !e.cible.xy && !e.cible.mn && !e.cible.sc && !e.cible.vrai && (await ordonner(e, 'compter', { c: e.cible }, 20000)).n > 0; // un second appui refermerait le panneau
      if (!dejaLa) for (const c of e.avant || []) await ordonner(e, 'toucher', { c, min: 600, max: 2500 }, 20000);
      let visee = e.cible;
      if (e.appel) { const x = await ordonner(e, 'appel', e.appel, (e.appel.max || 30000) + 25000); if (x.xy && visee && visee.xy) visee = { xy: x.xy, nom: visee.nom }; r.texte = x.texte || ''; if (x.pretMs !== undefined) r.pretMs = x.pretMs; if (x.absent || x.panne) { r.etat = 'introuvable'; r.texte = x.panne || x.texte || 'ce lieu n’est pas dans cette version'; return; } }
      if (e.tir) { const x = await ordonner(e, 'tir', e.tir, 20000); if (x.bim && visee && visee.xy) visee = { xy: x.bim, nom: visee.nom }; }
      if (e.labo) { const y = await ordonner(e, 'labo', e.labo, (e.labo.max || 30000) + 20000); if (y && y.raison) r.constats.push({ type: 'préparation', texte: y.raison });
        if (y && y.toucher) { // le geste se finit au doigt ; un toucher perdu est refait une fois
          const viser = () => ordonner(e, 'toucher', { c: { xy: y.toucher, nom: 'l’image ronde' }, min: T(2200), max: T(6000), affiner: true }, BLOQUE);
          const x = await viser(); r.texte = x.texte || ''; if (x.m) r.phases.push({ nom: 'arrivée', m: x.m });
          if (!(await ordonner(e, 'attendreElement', { s: e.preuve, max: 30000 }, 50000)).la) { await viser(); r.constats.push({ type: 'préparation', texte: 'pas encore dedans après 30 s : image ronde touchée de nouveau' }); }
        } }
      if (e.cible) {
        const viser = () => ordonner(e, 'toucher', { c: e.deja ? Object.assign({ vite: true }, visee) : visee, min: T(2200), max: T(6000), affiner: true }, BLOQUE);
        let x = await viser();
        /* un tiroir de choix refermé entre-temps (la recherche elle-même touche l'image, ce qui le referme : longue pose des lucioles) : rouvert une fois */
        if (x.absent && e.avant && !e.deja) {
          const notes = [];
          for (const c of e.avant) { const y = await ordonner(e, 'toucher', { c, min: 600, max: 2500 }, 20000); notes.push((c.t || c.s) + (y.absent ? ' introuvable' : y.couvert ? ' recouvert par ' + y.couvert : ' touché')); }
          x = await viser();
          r.constats.push({ type: 'préparation', texte: 'bouton rouvert avant « ' + e.nom + ' » (' + notes.join(', ') + ')' + (x.absent ? ', sans succès' : '') });
        }
        for (const c of e.apres || []) await ordonner(e, 'toucher', { c, min: T(600), max: T(2500) }, 20000); // « Quitter cette feuille ? »
        if (x.absent && e.deja) { r.texte = 'la scène était déjà là'; await reposer(e, r); await gestes(e, r); return; }
        if (x.absent || x.interdit) { r.etat = 'introuvable'; r.texte = x.interdit ? 'bouton interdit au robot : ' + x.texte : 'bouton introuvable'; return; }
        r.texte = x.texte; r.scene = x.scene; r.reaction = x.reaction; if (x.attente) r.attente = x.attente; if (x.couvert) r.constats.push({ type: 'recouvert', texte: 'le bouton « ' + x.texte + ' » n’était pas atteignable au doigt (' + (x.couvert === 'invisible' ? 'invisible' : 'dessus : ' + x.couvert) + ')' });
        /* un premier toucher peut se perdre juste après des glissés (vu sur la tablette) : si la preuve ne vient pas, on retouche une fois */
        if (e.insister && e.preuve && !(await ordonner(e, 'attendreElement', { s: e.preuve, max: 4000 }, 24000)).la) { const y = await viser(); r.constats.push({ type: 'préparation', texte: 'premier toucher sans effet sur « ' + e.nom + ' » : touché de nouveau' + (y.absent ? ' (bouton introuvable)' : '') }); }
        r.phases.push({ nom: 'arrivée', m: x.m }); r.nettete = x.nettete; const f = flou(x.nettete); if (f) r.constats.push({ type: 'floue', texte: f });
      }
      if (e.regler) await ordonner(e, 'regler', e.regler, 20000);
      if (e.attend) robot.dire(e.attend);
      if (e.preuve && !(await ordonner(e, 'attendreElement', { s: e.preuve, t: e.texte, max: e.delai || 8000 }, (e.delai || 8000) + 20000)).la) { r.etat = 'introuvable'; r.texte = e.echec || 'la scène ne s’est pas ouverte'; r.photo = await photographier(e); return; }
      await reposer(e, r); await gestes(e, r);
    },
    async son(e, r) {
      if (e.cible) { const x = await ordonner(e, 'sonner', { c: e.cible }, BLOQUE); if (x.absent && !x.avant) r.etat = 'introuvable'; r.texte = x.avant ? 'le module sonnait déjà' : x.absent ? 'bouton du son introuvable' : 'touché : ' + x.texte; if (x.absent) r.constats.push({ type: 'son', texte: r.texte }); }
      if (S.options.allure >= 0.15) for (const g of e.gestes || []) await ordonner(e, 'gester', { g, xy: e.xy }, BLOQUE);
      const m = (await ordonner(e, 'mesurer', { ms: Math.max(1500, T(e.repos * 1000)) }, e.repos * 1000 + BLOQUE)).m; r.phases.push({ nom: 'écoute', m });
      const tu = (x) => !x.son || !/running/.test(x.son.etat || '') || x.son.silence > 90; if (!tu(m)) return;
      /* rien à l'écoute : certains modules ne sonnent que quand on agit. On touche l'image, et on ne signale que si cela ne donne rien non plus */
      const agir = S.options.allure >= 0.15; if (agir) for (const g of ['lent', 'rafale']) { const x = await ordonner(e, 'gester', { g, xy: e.xy }, BLOQUE); r.phases.push({ nom: 'écoute, ' + x.nom, m: x.m }); if (x.m && x.m.son && /running/.test(x.m.son.etat || '') && x.m.son.crete > -55) { r.texte = (r.texte ? r.texte + ' · ' : '') + 'son entendu seulement quand on agit'; return; } }
      r.constats.push({ type: 'silence', texte: !m.son || !/running/.test(m.son.etat || '') ? 'aucun son en marche' : 'le son est en marche mais on n’entend rien' + (agir ? ', même en touchant l’image' : '') });
    },
    /* une expérience : le pilote la joue ; ce qu'il ne peut pas juger (ou ce qui est à toi) passe par la consigne */
    async fiche(e, r) {
      r.fiche = e.fiche ? e.m + '/' + e.fiche[0] : '';
      if (e.fiche && !e.humain) {
        S.carte = S.carte || {}; const x = await ordonner(e, 'fiche', { f: e.fiche, carte: S.carte[e.m] || {} }, 100000);
        S.carte[e.m] = x.carte || S.carte[e.m]; r.scene = x.scene;
        if (x.v === 'boutique') { r.issue = 'passe'; r.texte = 'prouvé par l’entrée et la sortie du module'; return; }
        r.issue = x.v === 'passe' ? 'passe' : x.v === 'echoue' ? 'echoue' : 'verifier'; r.texte = x.r || '';
        if (r.issue === 'echoue') r.photo = await photographier(e);
        return;
      }
      if (e.fiche && /voix|capteur|caméra|menu/.test(e.fiche[2])) await ordonner(e, 'micro', {}, 10000).catch(() => {});
      if (e.ou !== undefined) { await manoirOuvrir(); if (e.ou) await manoirAller(e.ou).catch(() => {}); }
      const v = await consigne(e); r.reponse = v; const c = v.choix || '';
      r.issue = v.passe ? 'passee' : /marche pas|Rien|Gênant|revoir/.test(c) ? 'echoue' : /Ça marche|Bon|Tous bons/.test(c) ? 'passe' : 'verifier'; r.texte = e.consigne + ' → ' + (v.passe ? 'passée' : c);
      if (!v.passe) r.photo = await photographier(e);
    },
    /* le manoir : on va, on attend que la vue soit prête, on relève arrivée, cadence, pire image, noir */
    async manoir(e, r) {
      await manoirOuvrir();
      const M = (r.manoir = { quoi: e.quoi, ou: e.quoi === 'passage' || e.quoi === 'en marche' ? e.nom : e.adresse }), notes = [];
      if (e.quoi === 'passage') await manoirAller(e.de);
      let t = perf();
      if (e.quoi === 'passage') {
        let fini = false, vues = 0, noires = 0; const p = manoirAller(e.adresse).finally(() => { fini = true; });
        for (let apres = 0; apres < 2;) { const c = await noire(e); if (c !== null) { vues++; if (c) noires++; } if (fini) apres++; await attendre(80); }
        const ok = await p; M.arrivee = Math.round(perf() - t); M.noir = noires ? noires + ' image(s) noire(s) sur ' + vues : vues ? 'aucune noire (' + vues + ' regardées)' : 'non regardé'; if (noires) r.constats.push({ type: 'noir', texte: M.noir }); if (!ok) notes.push('pas arrivé');
      } else if (e.quoi === 'rêve') {
        if (!await manoirAller(e.adresse)) notes.push('vue non atteinte');
        t = perf(); const ok = await window.MANOIR.retourner(); const la = ok && await attendreQue(() => window.MANOIR.etat().reve && manoirPret(), 25000); M.arrivee = Math.round(perf() - t); if (!la) notes.push('le rêve ne vient pas');
      } else {
        if (!await manoirAller(e.adresse)) notes.push('vue non atteinte'); M.arrivee = Math.round(perf() - t);
        if (e.quoi === 'en marche') await attendre(T(3000));
      }
      if (e.quoi !== 'passage') {
        const s = api.sonde(), f = perf() + T(e.quoi === 'vue' ? 3000 : 6000); /* les vues : 3 s, pour tenir toutes en dix minutes */ while (perf() < f && !arret) await attendre(100); const x = s.fin(); r.phases.push({ nom: 'repos', m: x }); M.ips = x && x.ips; M.pire = x && x.pire;
        if (await noire(e)) { notes.push('image noire'); r.constats.push({ type: 'noir', texte: 'image noire' }); }
      } else r.phases.push({ nom: 'retour', m: { images: 1, pire: 0 } });
      if (e.quoi !== 'vue' || r.constats.length) r.photo = await photographier(e); // les vues sans souci : pas de photo, le temps compte
      if (e.quoi === 'rêve' && window.MANOIR.etat() && window.MANOIR.etat().reve) { await window.MANOIR.retourner(); await attendreQue(() => !window.MANOIR.etat().reve && manoirPret(), 20000); }
      M.note = notes.join(', '); if (notes.length) r.constats.push({ type: 'erreur', texte: M.note });
      r.texte = 'arrivée ' + (M.arrivee / 1000).toFixed(1) + ' s' + (M.ips ? ' · ' + Math.round(M.ips) + ' i/s' : '') + (M.noir ? ' · ' + M.noir : '') + (M.note ? ' · ' + M.note : '');
    },
    async quitter(e, r) { const x = await ordonner(e, 'toucher', { c: Object.assign({ max: 800 }, e.cible), min: T(800), max: T(2500), permis: true }, 20000); if (x.absent) await ordonner(e, 'ranger', {}, 20000); r.muette = true; },
    async reglage(e, r) {
      const f = await ordonner(e, 'forcer', { r: e.reglage, ms: T(1000) }, BLOQUE);
      r.reglage = e.reglage; r.scene = e.scene; r.qualite = f.qualite; r.definition = f.definition; r.juge = f.juge;
      if (!f.juge && e.reglage.echelle === 1) { r.etat = 'sans objet'; r.texte = 'pas de juge de qualité commun dans ce module'; return; }
      r.phases.push({ nom: 'repos', m: (await ordonner(e, 'mesurer', { ms: T(3000) }, BLOQUE)).m });
      r.photo = await photographier(e);
    },
    async liberer(e, r) { await ordonner(e, 'forcer', { r: null, ms: T(800) }, BLOQUE); r.muette = true; },
    async fermer(e, r) {
      const b = Object.assign({}, e, { m: 'boutique' }), s = api.sonde(), t = perf(), ok = await fermerModule(); if (!ok) throw new Error('bloquée');
      await attendre(T(1500)); r.phases.push({ nom: 'retour', m: s.fin() }); r.duree = Math.round(perf() - t); r.photo = await photographier(b, 'boutique au retour de ' + e.titre);
    },
    /* la boutique : un lieu, un objet du décor, un bouton */
    async lieu(e, r) {
      const V = window.BT.vue; await fermerModule(); await attendreQue(() => !V.occupe, 6000);
      const s = api.sonde(), t = perf(); if (V.lieuId !== e.lieu) { V.aller(e.lieu, { transition: 'travelling', depuisRect: [V.cam.x - 200, V.cam.y - 120, 400, 240] }); await attendre(200); await attendreQue(() => !V.occupe && V.lieuId === e.lieu, 12000); }
      r.reaction = Math.round(perf() - t); await attendre(T(600)); r.phases.push({ nom: 'arrivée', m: s.fin() }); r.scene = V.lieu && V.lieu.nom; await reposer(e, r); await gestes(e, r);
    },
    async point(e, r) {
      const V = window.BT.vue; await attendreQue(() => !V.occupe, 6000); const p = V.points.find((q) => q.id === e.point); if (!p) { r.etat = 'introuvable'; r.texte = 'objet du décor introuvable : ' + e.point; return; }
      V.cam.x = p.cx; V.cam.y = p.cy; V.cam = V.limites(V.cam); V.sale = true; await attendre(T(500)); const q = V.rectEcran(p);
      const x = await ordonner(e, 'toucher', { c: { xy: [Math.max(0.02, Math.min(0.98, q.cx / innerWidth)), Math.max(0.02, Math.min(0.98, q.cy / innerHeight))], nom: e.nom }, min: T(2600), max: T(6000) }, BLOQUE);
      r.phases.push({ nom: 'arrivée', m: x.m }); r.reaction = x.reaction; r.scene = x.scene; await reposer(e, r); await gestes(e, r);
    },
    /* entrer comme la personne : toucher l'objet du décor, puis « Entrer » sur sa note */
    async entree(e, r) {
      const V = window.BT.vue, M = window.BT.modules; await fermerModule(); await attendreQue(() => !V.occupe, 6000);
      if (V.lieuId !== e.lieu) { V.aller(e.lieu, { transition: 'travelling', depuisRect: [V.cam.x - 200, V.cam.y - 120, 400, 240] }); await attendre(200); await attendreQue(() => !V.occupe && V.lieuId === e.lieu, 12000); }
      const p = V.points.find((q) => q.id === e.point); if (!p) { r.etat = 'introuvable'; r.texte = 'objet du décor introuvable : ' + e.point; return; }
      V.cam.x = p.cx; V.cam.y = p.cy; V.cam = V.limites(V.cam); V.sale = true; await attendre(T(700)); const q = V.rectEcran(p);
      const cy = q.cy - (e.haut || 0) * p.rect[3] * V.cam.s; // `haut` : viser au-dessus du centre, quand une autre zone couvre le bas de l'objet
      await ordonner(e, 'toucher', { c: { xy: [Math.max(0.02, Math.min(0.98, q.cx / innerWidth)), Math.max(0.02, Math.min(0.98, cy / innerHeight))], nom: e.nom }, min: 800, max: 3000 }, BLOQUE);
      if (!await attendreQue(() => document.querySelector('.note-entrer') && !V.occupe, 8000)) { r.etat = 'introuvable'; r.texte = 'l’objet n’a pas ouvert sa note avec « Entrer »'; r.photo = await photographier(e); M.fermerNote(); return; }
      r.photo = await photographier(e, e.nom + ', la note'); for (const k of Object.keys(localStorage)) if (/:qualite:/.test(k)) localStorage.removeItem(k);
      pret = null; const recu = new Promise((ok) => { pret = ok; }), t = performance.timeOrigin + perf();
      await ordonner(e, 'toucher', { c: { s: '.note-entrer' }, min: 300, max: 1500 }, 20000);
      const appel = setInterval(() => { const f = cadre(); if (f && f.contentWindow) try { f.contentWindow.postMessage({ vj: 'pilote' }, '*'); } catch (x) { /* */ } }, 300);
      try { if (!await Promise.race([recu, attendre(BLOQUE).then(() => null)])) throw new Error('bloquée'); } finally { clearInterval(appel); }
      const cible = { m: e.vers.m, hash: e.vers.hash || '' }; S.ouvert = cible.m + '#' + cible.hash; await ordonner(cible, 'essai', { n: S.n });
      const a = await ordonner(cible, 'attendreImage', { max: 30000, apres: T(1200) }, 30000 + BLOQUE);
      r.premiere = a.utile ? Math.round(a.origine + a.utile - t) : null; r.premierePage = a.utile || null; r.texte = 'module ouvert par son objet'; r.phases.push({ nom: 'arrivée', m: a.m });
      await fermerModule();
    },
    async alterner(e, r) {
      for (const c of e.avant || []) await ordonner(e, 'toucher', { c, min: 700, max: 2500 }, 20000); // non accéléré : le menu finit de s'ouvrir
      r.alterne = e.quoi; r.photo = await photographier(e);
      const x = await ordonner(e, 'alterner', { quoi: e.quoi, ms: T(4000), pose: Math.max(300, T(700)) }, 20000 + BLOQUE);
      r.scene = x.scene; r.vitre = x.vitre; r.tours = x.tours; r.phases.push({ nom: 'avec', m: x.avec }, { nom: 'sans', m: x.sans });
      for (const c of e.apres || []) await ordonner(e, 'toucher', { c, min: T(600), max: T(2000) }, 20000);
      await ordonner(e, 'ranger', {}, 20000).catch(() => {});
    },
    async carte(e, r) { await questionner(e, r, e.q); },
    /* deux images l'une après l'autre, sans dire laquelle est laquelle ; l'ordre est tiré au sort */
    async comparer(e, r) {
      const l = Math.random() < 0.5 ? ['a', 'b'] : ['b', 'a']; r.montre = l.map((k) => Object.assign({ cle: k }, e.q[k])); r.mesures = [];
      for (let k = 0; k < 2; k++) { const f = await ordonner(e, 'forcer', { r: e.q[l[k]], ms: T(1200) }, BLOQUE); robot.dire('Image ' + (k + 1) + ' sur 2 : regarde bien'); r.montre[k].definition = f.definition; r.montre[k].qualite = f.qualite; r.mesures.push((await ordonner(e, 'mesurer', { ms: T(4500) }, BLOQUE)).m); }
      await ordonner(e, 'forcer', { r: null, ms: 200 }, BLOQUE);
      await questionner(e, r, { t: 'choix', q: e.q.q, r: ['La première', 'La deuxième', 'Aucune différence'] });
      const k = r.reponse && r.reponse.choix ? ['La première', 'La deuxième'].indexOf(r.reponse.choix[0]) : -1; if (k >= 0) r.reponse.prefere = r.montre[k];
    },
  };
  faire.carte.attente = faire.comparer.attente = true;
  function flou(l) { if (!l || l.length < 2) return ''; const f = l[l.length - 1][1]; if (f < 0.8) return ''; let t = 0; for (const [a, v] of l) if (v < f * 0.5) t = a; return t ? 'image nettement plus floue pendant ' + (t / 1000).toFixed(1).replace('.', ',') + ' s, puis affinée' : ''; }
  async function reposer(e, r) {
    const z = await ordonner(e, 'zones', {}, 15000); if (z.zones) ui.degager([], z.zones);
    const mesurer = () => ordonner(e, 'mesurer', { ms: T(e.repos * 1000) }, e.repos * 1000 + BLOQUE);
    let x = await mesurer();
    /* un doigt posé pendant la mesure met le robot en pause, qui l'annule : la phase revenait vide (« undefined i/s »). On attend la reprise et on remesure. */
    for (let k = 0; k < 2 && !arret && (!x.m || !x.m.images); k++) { if (pause) await pause.p; else await attendre(500); if (arret) break; r.remesuree = (r.remesuree || 0) + 1; x = await mesurer(); }
    r.phases.push({ nom: 'repos', m: x.m }); r.scene = r.scene || x.scene; r.photo = await photographier(e); }
  async function gestes(e, r) { if (S.options.allure < 0.15) return; for (const g of e.gestes || []) { if (pause || arret) return; const x = await ordonner(e, 'gester', { g, xy: e.xy }, BLOQUE); r.phases.push({ nom: x.nom || g, m: x.m }); } if ((e.gestes || []).length > 2) r.photo2 = await photographier(e, e.nom + ', après les gestes'); }

  /* ---- une question, avec au besoin le son allumé d'abord, ou une action confiée à la personne */
  async function questionner(e, r, q) {
    r.question = q.q; r.sorte = q.t; const cle = api.VERSION + '|' + e.m + '|' + e.hash + '|' + (e.cle || '') + '|' + q.q;
    if (q.t !== 'bilan' && (await base.lire('repondu:' + cle).catch(() => null))) { r.etat = 'déjà répondu'; return; }
    for (const c of [].concat(q.avant || [])) { const x = await ordonner(e, 'toucher', { c, min: T(500), max: T(1500) }, 20000); if (x.absent) r.constats.push({ type: 'préparation', texte: 'bouton introuvable avant la question : ' + (c.t || c.s) }); }
    if (q.ecoute) { robot.dire('Écoute quelques secondes…'); await attendre(T(q.ecoute * 1000)); }
    const sujet = e.titre + (e.sujet ? ' › ' + e.sujet : ''), avecSujet = (x) => Object.assign({ sujet }, x, x.t === 'bilan' ? { q: 'Tu y reviendrais, à « ' + e.titre + ' » ?', sujet: '' } : {});
    const zones = async () => { const z = await ordonner(e, 'zones', {}, 4000).catch(() => null), f = ici(e) ? null : cadre(), b = f ? f.getBoundingClientRect() : { left: 0, top: 0 }; return ((z && z.zones) || []).map(([x, y, w, h]) => [x + b.left, y + b.top, w, h]); };
    carteOuverte = true;
    try {
      if (q.t === 'action') {
        const ms = (q.duree || 12) * 1000; let finir; const mesure = ordonner(e, 'ecouter', { ms: T(ms) }, ms + BLOQUE).then((x) => { r.gestePersonne = x; if (finir) finir({ temps: true }); }).catch(() => { if (finir) finir({ temps: true }); });
        r.reponse = await carte(avecSujet(q), T(ms) + 2000, { surPret: (f) => { finir = f; }, zones: await zones() }); if (r.reponse.passe || r.reponse.fait) ordonner(e, 'annuler', {}).catch(() => {}); await mesure; r.phases.push({ nom: 'tes gestes', m: r.gestePersonne && r.gestePersonne.m }); if (r.gestePersonne) delete r.gestePersonne.m;
        if (q.puis && !r.reponse.passe && !arret) { r.suite = q.puis.q; r.suiteReponse = await carte(avecSujet(q.puis), T(QUESTION), { zones: await zones() }); }
      } else r.reponse = await carte(avecSujet(q), T(QUESTION), { zones: await zones() });
    } finally { carteOuverte = false; robot.clore = null; }
    const v = r.reponse; if (v && (v.etoiles || v.choix || v.fait)) await base.ecrire('repondu:' + cle, Date.now()).catch(() => {});
    if (v && v.defaut) await robot.defaut(e);
  }

  /* ---- « J'ai vu un défaut » : capture d'abord, deux mots ensuite */
  const DEFAUTS = ['saccade', 'flou', 'noir', 'laid', 'incompréhensible', 'son'];
  let defautEnCours = false;
  robot.defaut = async (depuis) => {
    if (!S || defautEnCours) return; defautEnCours = true; const e = depuis || E[S.i] || E[E.length - 1], quand = Date.now(), precedente = carteOuverte;
    compter(); attenteDefaut = true; ui.rendreAuDoigt(); if (NATIF) try { NATIF.lacher(); } catch (x) { /* */ } // le parcours attend la réponse
    try {
      if (robot.clore && precedente) { robot.clore(); await attendre(50); }
      const limite = (p) => Promise.race([p, attendre(5000).then(() => null)]); // une page muette ne doit pas bloquer la pause (le délai commun, lui, attend)
      const instant = depuis ? null : limite(ordonner(e, 'info', {}, 4000).catch(() => null)), photo = await limite(photographier(ici(e) || cadre() ? e : Object.assign({}, e, { m: 'boutique' }), 'défaut vu : ' + e.nom)); carteOuverte = true; // la capture avant la carte
      const v = await carte({ t: 'choix', plusieurs: true, q: 'Qu’as-tu vu ?', r: DEFAUTS }, 60000); carteOuverte = false; robot.clore = null; const i = await instant;
      const o = { id: S.run + '/d' + quand.toString(36), genre: 'defaut', t: quand, i: e.i, m: e.m, etape: e.nom, choix: v.choix || [], mot: v.mot || '', photo, scene: i && i.scene, qualite: i && i.qualite, definition: i && i.definition };
      if (v.passe) return; await base.mettre('etapes', o); ordonner(e, 'signaler', { choix: o.choix.join(', ') || 'sans précision', mot: o.mot, quand: { parcours: S.n, etape: e.nom } }, 4000).catch(() => {});
    } catch (x) { /* */ } finally { attenteDefaut = false; etapeA = perf(); defautEnCours = false; carteOuverte = false; }
  };

  /* ---- pause : un toucher de la personne, ou l'application en arrière-plan */
  function personne() { if (!enMarche || pause || carteOuverte || arret || defautEnCours || noteEnCours()) return; mettreEnPause('toucher'); }
  function mettreEnPause(pourquoi) {
    compter(); if (E[S.i]) E[S.i].derange = true; let finir; pause = { pourquoi, p: new Promise((r) => { finir = r; }), finir: () => { pause = null; etapeA = perf(); finir(); } };
    const f = cadre(); if (f) f.contentWindow.postMessage({ vj: 'ordre', n: 0, q: 'annuler', o: {} }, '*'); pilote.ordres.annuler(); if (NATIF) try { NATIF.lacher(); } catch (e) { /* */ }
    if (pourquoi === 'arriere-plan') return;
    robot.clore && robot.clore(); carteOuverte = true;
    carte({ t: 'message', q: 'En pause. Je reprends tout seul dans vingt secondes.', r: [['Reprendre', 'reprendre', true], ['Arrêter le parcours', 'arreter']] }, 20000).then((v) => { carteOuverte = false; if (v.choix === 'arreter') arret = true; if (pause) pause.finir(); });
  }
  document.addEventListener('visibilitychange', () => { if (!enMarche) return; if (document.hidden) { if (!pause) mettreEnPause('arriere-plan'); } else if (pause && pause.pourquoi === 'arriere-plan') setTimeout(() => { if (pause) pause.finir(); }, 2500); });

  robot.arreter = () => { arret = true; if (robot.clore) robot.clore(); if (pause) pause.finir(); const f = cadre(); if (f) f.contentWindow.postMessage({ vj: 'ordre', n: 0, q: 'annuler', o: {} }, '*'); pilote.ordres.annuler(); };
  robot.dire = (t) => { robot.message = t; ui.dire(t + ' · reste ' + dureeTexte(limite(P) - actif())); };

  /* ---------- la boucle */
  async function derouler() {
    enMarche = true; arret = false; ui.bandeau(true); remarques(true); etapeA = perf(); api.essai(S.n); pilote.surPersonne(personne);
    try { if (navigator.wakeLock) verrou = await navigator.wakeLock.request('screen'); } catch (e) { /* dans l'application, l'écran reste déjà allumé */ }
    if (NATIF) try { NATIF.veiller(BLOQUE); vusNatif = NATIF.touchers(); } catch (e) { /* */ }
    clearInterval(horloge); horloge = setInterval(() => {
      if (NATIF) try { NATIF.battre(); const n = NATIF.touchers(); if (n > vusNatif) { vusNatif = n; personne(); } } catch (e) { /* */ }
      if (enMarche && !pause && !carteOuverte) robot.dire(robot.message || '');
      if (actif() > limite(P) - 6000 && !arret) { arret = true; S.coupe = true; if (robot.clore) robot.clore(); if (abandonEtape) abandonEtape(new Error('temps')); }
    }, 1000);
    try {
      await attendreQue(() => document.body.classList.contains('pret') && window.BT && !window.BT.vue.occupe, 20000);
      while (S.i < E.length && !arret) {
        if (pause) { await pause.p; continue; }
        if (attenteDefaut) { await attendre(200); continue; }
        if (window.REMARQUES) remarques(true); // l'hôte de l'essai est reposé à chaque étape : le domaine a pu prendre la main
        const e = E[S.i], r = { mesures: e.mesures, id: S.run + '/' + String(S.i).padStart(3, '0'), i: S.i, m: e.m, hash: e.hash, titre: e.titre, op: e.op, nom: e.nom, cle: e.cle || '', etat: 'ok', phases: [], constats: [], t: Date.now(), a: Math.round(actif() / 1000) };
        const suite = async () => {
          // ce qui n'a pas été vu (bouton introuvable, faute de temps, page muette) ne fait l'objet d'aucune question
          if (e.cle && /ouvrir|scene|son|alterner|lieu|point|entree/.test(e.op)) { const k = e.m + '#' + e.hash + '|' + e.cle; S.ratees = S.ratees || {}; if (/introuvable|temps|sauté|bloquée|plantage|erreur/.test(r.etat)) S.ratees[k] = true; else delete S.ratees[k]; }
          S.enCours = null; S.i++; compter(); if (!r.muette) await base.mettre('etapes', r); await sauver(); };
        const question = /carte|comparer/.test(e.op);
        if (!present(e)) { r.etat = 'absent'; r.texte = 'module absent de cette version'; if (e.op !== 'ouvrir') r.muette = true; await suite(); continue; }
        if (question && !S.options.questions) { r.muette = true; await suite(); continue; }
        if ((S.plantages[e.m] || 0) >= 2 && e.op !== 'fermer') { r.etat = 'sauté'; r.texte = 'module arrêté deux fois'; if (question) r.muette = true; await suite(); continue; }
        const vise = question ? e.cle : e.op === 'reglage' ? e.de : '';
        if (vise && vise !== 'bilan' && vise !== 'fin' && (S.ratees || {})[e.m + '#' + e.hash + '|' + vise]) { r.etat = 'sauté'; r.texte = 'scène non ouverte'; if (question) r.muette = true; await suite(); continue; }
        /* le temps : une étape doit tenir avant la fin douce ; une étape secondaire cède la place si les suivantes en ont besoin */
        const reste = limite(P) - 0.75 * MIN - actif(), a = T(e.est * 1000), apres = T(1000 * E.slice(S.i + 1).filter((x) => !x.bonus && present(x) && !(/carte|comparer/.test(x.op) && !S.options.questions)).reduce((s, x) => s + x.est, 0));
        if (e.op === 'manoir' && reste < a) { arret = true; S.coupe = true; break; } // le manoir : rien n'est sauté, « Reprendre » continue à cette vue
        if (e.op !== 'fermer' && !e.humain && (reste < (question ? T(QUESTION) + 3000 : a) || (e.bonus && reste < a + apres))) { r.etat = 'temps'; r.texte = 'pas faite, faute de temps'; if (question || /liberer|quitter/.test(e.op)) r.muette = true; await suite(); continue; }
        S.enCours = { i: S.i, depuis: Date.now(), quoi: e.nom, ops: r }; await sauver();
        robot.dire(P.n + ' · ' + e.titre + ' › ' + (question ? 'ton avis' : e.nom));
        try {
          if (ici(e) && cadre()) await fermerModule();
          if (!ouvertIci(e) && e.op !== 'ouvrir') { if (e.op === 'fermer') { r.muette = true; await suite(); continue; } await ouvrirModule(e); await ordonner(e, 'attendreImage', { max: 20000 }, 20000 + BLOQUE); r.rouvert = true; }
          await Promise.race([faire[e.op](e, r), new Promise((_, ko) => { abandonEtape = ko; })]); abandonEtape = null;
          while (attenteDefaut) await attendre(200);
          if ((pause || e.derange) && !question && !e.repris) { e.repris = true; e.derange = false; if (pause) await pause.p; if (!arret) { S.photos++; continue; } } // dérangée par un toucher : on la rejoue une fois
          if (!r.muette) { const c = await ordonner(e.op === 'fermer' ? { m: 'boutique' } : e, 'constats', {}, 15000); r.constats.push(...c.l); if (c.son) r.moteurSon = c.son; r.qualite = r.qualite || c.qualite; r.definition = r.definition || c.definition; }
          if (r.etat === 'ok' && arret) r.etat = S.coupe ? 'temps' : 'arrêtée';
        } catch (x) {
          abandonEtape = null; const mot = String(x && x.message || x);
          if (mot === 'temps') { r.etat = 'temps'; r.texte = 'coupée par la limite des dix minutes'; }
          else if (mot === 'rechargée') { r.etat = 'rechargée'; r.texte = 'la page s’est rechargée pendant l’étape : on passe à la suivante'; if (e.op === 'fiche') { r.issue = 'verifier'; S.carte = S.carte || {}; (S.carte[e.m] = S.carte[e.m] || {}).__sansTour = 1; } S.ouvert = null; S.rechargees = (S.rechargees || 0) + 1; await attendre(T(4000)); }
          else if (/bloquée|fermé|absent/.test(mot)) { // la page ne répond plus : l'étape est notée, puis tout repart d'une page neuve
            r.etat = 'bloquée'; r.texte = 'la page n’a plus répondu pendant ' + BLOQUE / 1000 + ' s'; S.plantages[e.m] = (S.plantages[e.m] || 0) + 1; S.voulu = true; r.appareil = resumeAppareil(); await suite(); location.reload(); await new Promise(() => {});
          } else { r.etat = 'erreur du robot'; r.texte = mot; }
        }
        r.appareil = resumeAppareil(); r.duree = r.duree || Math.round(Date.now() - r.t); await suite();
      }
    } catch (x) { S.panne = String(x && x.stack || x); }
    enMarche = false; clearInterval(horloge); if (NATIF) try { NATIF.veiller(0); } catch (e) { /* */ }
    await terminer();
  }

  /* ---------- départ, reprise, fin */
  const purger = async () => { const d = await base.lire('reglages').catch(() => null); if (!d) return; for (const k of Object.keys(localStorage)) if (!k.startsWith('voyages-journal') && !(k in d)) localStorage.removeItem(k); for (const k in d) if (localStorage.getItem(k) !== d[k]) try { localStorage.setItem(k, d[k]); } catch (e) { /* */ } await base.oublier('reglages'); };
  async function lancer(n, o) {
    const p = PARCOURS.find((x) => x.n === n); if (!p) return false; o = o || {};
    const run = 'p' + String(n).padStart(2, '0'), pos = o.debut ? 0 : (await base.lire('pos:' + n).catch(() => 0)) || 0; // interrompu : on reprend à la même étape
    if (!pos) { await base.vider('etapes', run); await base.vider('img', run); } // on ne garde que le dernier passage de chaque parcours
    S = { run, n, i: pos, debut: Date.now(), actif: 0, photos: 0, plantages: {}, enCours: null, voulu: true, file: o.file || [], options: { questions: o.questions !== false, allure: o.allure || 1 }, appareil: APPAREIL, conditions: { appareil: etatAppareil(), mots: o.mots || [], mot: o.mot || '' }, version: api.VERSION, natif: !!NATIF };
    await sauver(); localStorage.setItem(DRAPEAU, '1'); localStorage.setItem(ISOLE, '1'); /* profil d'essai jetable : la page rechargée ne voit plus celui de la personne */ api.ficher(); location.reload(); return true; // une page neuve : la boutique aussi se mesure à froid
  }
  async function reprendre() {
    S = await base.lire('serie').catch(() => null); if (!S || S.fini) { localStorage.removeItem(DRAPEAU); return quitterProfil(); }
    P = PARCOURS.find((x) => x.n === S.n); if (!P) { localStorage.removeItem(DRAPEAU); return quitterProfil(); } E = etapes(P);
    let raison = ''; if (NATIF) try { raison = NATIF.raison(); } catch (e) { /* */ }
    const vieux = Date.now() - (S.enCours ? S.enCours.depuis : S.vu || S.debut);
    if (S.enCours) { // la page est morte pendant une étape
      const c = S.enCours, e = E[c.i], r = c.ops; r.etat = 'plantage'; let gel = 0;
      try { const J = await VJ.lire(); for (const g of J.ev) if (g.type === 'gel-en-cours' && g.at > c.depuis - 3000 && g.at < c.depuis + 300000) gel = Math.max(gel, g.d.duree); } catch (x) { /* */ }
      r.texte = 'la page s’est arrêtée pendant cette étape' + (raison ? ' (' + raison + ')' : '') + (gel ? ', après un gel d’au moins ' + (gel / 1000).toFixed(0) + ' s' : ''); if (gel) r.gel = gel;
      S.plantages[e.m] = (S.plantages[e.m] || 0) + 1; S.actif += Math.min(vieux, 60000); S.enCours = null; S.i = c.i + 1; r.appareil = resumeAppareil(); await base.mettre('etapes', r); S.reprises = (S.reprises || 0) + 1; await sauver();
    }
    if (vieux > 10 * MIN && !S.voulu) {
      const v = await carte({ t: 'message', q: 'Le parcours ' + S.n + ' s’était interrompu. On le finit ?', r: [['Reprendre', 'oui', true], ['Garder ce qui est fait', 'fin'], ['Abandonner', 'non']] }, 60000);
      if (v.choix === 'non') { localStorage.removeItem(DRAPEAU); S.fini = Date.now(); await sauver(); await purger(); return quitterProfil(); } if (v.choix !== 'oui') { arret = true; api.essai(S.n); return terminer(); }
    } else if (S.reprises && !S.voulu) { const v = await carte({ t: 'message', q: 'La page s’est arrêtée. C’est noté, je continue avec l’étape suivante.', r: [['Continuer', 'oui', true], ['Arrêter le parcours', 'non']] }, 5000); if (v.choix === 'non') { api.essai(S.n); return terminer(); } }
    S.voulu = false; await sauver(); if (window.VOYAGES_ATTENTE && window.VOYAGES_ATTENTE.couvre) await window.VOYAGES_ATTENTE.passer(); await derouler();
  }
  /* rendre la personne à son profil : on jette ce qui appartient à l'essai, puis page neuve */
  async function quitterProfil(suite) {
    if (!localStorage.getItem(ISOLE)) { ui.fermer(); return suite === 'liste' ? liste() : undefined; }
    localStorage.removeItem(ISOLE); if (window.ESSAI_PROFIL) await window.ESSAI_PROFIL.jeter();
    if (suite === 'liste') try { sessionStorage.setItem('voyages-journal:liste', '1'); } catch (e) { /* */ }
    location.reload();
  }
  async function terminer() {
    ui.bandeau(false); if (window.BT && window.BT.modules.courant) await fermerModule(); if (window.BT && window.BT.domaine && window.BT.domaine.actif) await Promise.race([window.BT.domaine.quitter().catch(() => {}), attendre(8000)]); api.essai(false); try { if (verrou) verrou.release(); } catch (e) { /* */ }
    S.fin = Date.now(); S.fini = S.fin; S.duree = Math.round(S.actif); S.conditionsFin = etatAppareil(); await sauver(); const reste = arret && S.i < E.length ? E.length - S.i : 0;
    await base.ecrire('fait:' + S.n, { fin: S.fin, duree: S.duree, version: S.version, serie: S, reste }); localStorage.removeItem(DRAPEAU);
    if (reste) await base.ecrire('pos:' + S.n, S.i); else await base.oublier('pos:' + S.n);
    const suivant = arret && !S.coupe ? null : S.file[0];
    if (S.file.length && suivant) { // « tout enchaîner » : le résultat est enregistré, puis le suivant démarre
      const r = await exporter(S).catch(() => false), v = await carte({ t: 'message', q: 'Parcours ' + S.n + ' terminé' + (r ? ', résultat enregistré.' : '. Le résultat n’a pas pu être enregistré, il reste dans la liste.') + ' Le ' + suivant + ' commence dans dix secondes.', r: [['Continuer', 'oui', true], ['M’arrêter là', 'non']] }, 10000);
      if (v.choix !== 'non') return lancer(suivant, { file: S.file.slice(1), questions: S.options.questions, allure: S.options.allure, mots: S.conditions.mots, mot: S.conditions.mot });
      await purger(); return quitterProfil('liste');
    }
    await purger(); remarques(false); const c = ui.volet(), el = ui.el; el('h2', '', c, 'Parcours ' + S.n + (arret && !S.coupe ? ' arrêté' : ' terminé')); el('p', '', c, P.titre + ' · ' + dureeTexte(S.duree) + '. Merci !');
    const l = el('div', 'r', c), msg = el('p', '', c, 'Le résultat est un fichier à me renvoyer. Tu peux aussi l’enregistrer plus tard, depuis la liste.'); const x = el('button', 'fort', l, 'Enregistrer le résultat'); x.addEventListener('click', () => { msg.textContent = 'Je prépare le fichier…'; exporter(S).then(async (r) => { const R = window.REMARQUES; if (R && R.etat().nouvelles) await R.enregistrer(); msg.textContent = r ? 'Enregistré : ' + VJ.dernierExport.nom + (r === 'android' ? ' (dossier Téléchargements/Voyages)' : '') : 'L’enregistrement a échoué.'; }); });
    const y = el('button', '', l, 'Retour à la liste'); y.addEventListener('click', () => quitterProfil('liste')); const z = el('button', '', l, 'Fermer'); z.addEventListener('click', () => quitterProfil());
  }

  /* ---------- la liste des parcours */
  const CONDITIONS = ['Appareil redémarré juste avant', 'Une autre application est ouverte', 'En charge', 'Son monté'];
  let choixMots = new Set(), motLibre = '', avecQuestions = (() => { try { return localStorage.getItem(CLE_QUESTIONS) !== 'non'; } catch (e) { return true; } })();
  const sainPhrase = (a) => (a && a.memoireLibreMo ? 'Démarrée depuis ' + dureeTexte(a.depuisDemarrageS * 1000) + ' · mémoire libre ' + a.memoireLibreMo + ' Mo · chaleur : ' + a.thermiqueNom + ' · batterie ' + a.batterie + ' %' + (a.enCharge ? ' en charge' : '') + ', ' + a.batterieTemp + ' °C' + (a.economie ? ' · économie d’énergie active' : '') : '');
  /* les parcours proposés : un parcours `siModule` attend son module, et passe alors juste après le premier */
  const GROUPES = [['manoir', 'Le manoir et l’île'], ['theme', 'Les douze parcours'], ['sens', 'Ensuite : tes yeux et tes oreilles'], ['plus', 'En plus, si tu veux : les gestes'], ['atelier', 'Jouées d’abord à l’atelier : les preuves']];
  const deplies = new Set(['manoir', 'theme', 'sens']);
  const proposes = () => PARCOURS.filter((p) => deplies.has(p.groupe || 'theme'));
  async function liste() {
    if (enMarche) return; ui.monter(); const c = ui.volet(), el = ui.el, bas = el('div', 'r', c); el('h2', '', bas, 'Essais automatiques · ' + APPAREIL_NOM).style.flex = '1'; const nb = el('button', '', bas, 'Mes notes (bouton orange)'); nb.addEventListener('click', () => { ui.fermer(); remarques(true); }); const f = el('button', '', bas, 'Fermer'); f.addEventListener('click', () => ui.fermer());
    el('p', '', c, 'Dix minutes au plus à chaque fois. Les essais se font dans un profil à part : le tien n’est ni lu ni modifié. Le bouton orange note ce que tu vois. Une séance arrêtée reprend à la même étape.');
    const a = etatAppareil(); if (a) el('p', '', c, sainPhrase(a));
    el('h3', '', c, 'Conditions (si tu veux)'); const l = el('div', 'r', c); for (const m of CONDITIONS) { const b = el('button', choixMots.has(m) ? 'on' : '', l, m); b.addEventListener('click', () => { if (choixMots.has(m)) choixMots.delete(m); else choixMots.add(m); b.className = choixMots.has(m) ? 'on' : ''; }); }
    const l2 = el('div', 'r', c), i = el('input', '', l2); i.type = 'text'; i.placeholder = 'Autre chose à savoir ?'; i.maxLength = 200; i.value = motLibre; i.addEventListener('input', () => { motLibre = i.value; });
    const faits = new Map(), PROPOSES = proposes(); for (const p of PROPOSES) faits.set(p.n, await base.lire('fait:' + p.n).catch(() => null));
    const o = (file) => ({ file, questions: false, mots: [...choixMots], mot: motLibre }), msg = el('p', '', c, ''), afaire = PROPOSES.filter((p) => { const x = faits.get(p.n); return !x || x.version !== api.VERSION; }).map((p) => p.n);
    const tout = el('button', 'fort', c, afaire.length ? 'Tout enchaîner (' + afaire.length + ' à faire)' : 'Tout refaire'); tout.addEventListener('click', () => { const t = afaire.length ? afaire : PROPOSES.map((p) => p.n); lancer(t[0], o(t.slice(1))); }); el('p', '', c, 'En les enchaînant, chaque résultat s’enregistre tout seul à la fin de son parcours.');
    for (const [g, nomG] of GROUPES) {
    const dedans = PARCOURS.filter((p) => (p.groupe || 'theme') === g); if (!dedans.length) continue;
    const h = el('button', 'leger', c, (deplies.has(g) ? '▾ ' : '▸ ') + nomG + ' (' + dedans.length + ')'); h.addEventListener('click', () => { if (deplies.has(g)) deplies.delete(g); else deplies.add(g); liste(); });
    if (deplies.has(g)) for (const p of dedans) {
      const d = el('div', 'p', c), x = faits.get(p.n); el('b', '', d, x ? '✓' : String(p.n)); const t = el('div', '', d); el('strong', '', t, p.n + ' · ' + p.titre); const noms = [...new Set(p.modules.map((m) => m.titre))];
      el('small', '', t, noms.join(', ')); el('small', '', t, (p.qui || '') + ' · environ ' + Math.ceil(estimer(p, avecQuestions) / MIN) + ' min' + (x ? ' · fait le ' + new Date(x.fin).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + (x.version !== api.VERSION ? ', version précédente' : '') : ''));
      if (x) { const y = el('button', '', d, 'Résultat'); y.addEventListener('click', () => { msg.textContent = 'Je prépare le fichier…'; c.scrollTop = 0; exporter(x.serie).then((r) => { msg.textContent = r ? 'Enregistré : ' + VJ.dernierExport.nom : 'L’enregistrement a échoué.'; }); }); }
      const b = el('button', 'fort', d, x && x.reste ? 'Reprendre' : x ? 'Refaire' : 'Lancer'); b.addEventListener('click', () => lancer(p.n, o([])));
    }
    }
  }

  /* ================================================================ le résultat : un seul fichier HTML */
  /* rouge : seulement ce que l'œil remarque (gel de plus d'une demi-seconde, moins de 18 images par seconde, noir, panne) ;
     orange : passable, ou à vérifier (dont tout ce qui touche au son) ; vert : fluide */
  const noteMesure = (m, arrivee) => { if (!m || !m.images) return 0; if (!arrivee && m.ips != null && m.ips < 18) return 3; if (m.pire > 500) return 2; if (arrivee) return 1; return m.ips >= 24 ? 1 : 2; }; // 24 i/s tenues : vert ; 18 à 24 : orange ; dessous : rouge ; arrêt de plus de 0,5 s : signalé
  const moteurEnTexte = (o) => (o ? Object.entries(o).filter(([k, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => k + ' ' + (typeof v === 'object' ? JSON.stringify(v) : v)).join(' · ').slice(0, 700) : '');
  const malSon = (s) => !!s && (s.arrets > 0 || s.ruptures > 3 || s.manque > 250 || s.ecrete > 0);
  const GRAVE = /^(noir|sans-image|webgl|contexte-perdu|gel-en-cours)/, A_VOIR = /erreur|recouvert|floue|image-unie|image-figee|silence|son/;
  function verdict(r) {
    if (r.issue) return { echoue: 3, verifier: 2, passe: 1, passee: 0 }[r.issue];
    if (/plantage|bloquée/.test(r.etat)) return 3; if (!r.phases.length || /introuvable|temps|sauté|absent|sans objet/.test(r.etat)) return /introuvable/.test(r.etat) ? 2 : 0;
    let v = 0; for (const p of r.phases) v = Math.max(v, noteMesure(p.m, /arrivée|retour/.test(p.nom))); if (r.premiere > 3000 || r.premiere === null) v = Math.max(v, 2); if (r.constats.some((c) => GRAVE.test(c.type))) v = 3; else if (r.constats.some((c) => A_VOIR.test(c.type)) || r.phases.some((q) => q.m && malSon(q.m.son))) v = Math.max(v, 2); return v;
  }
  const secondes = (a) => (a.ms / 1000).toFixed(1).replace('.', ',') + ' s' + (a.finie ? '' : ' (pas finie)');
  /* ce que la même étape mesurait sur la tablette en version 11 (sinon 10) : [images par seconde au repos, pire arrêt à l'arrivée en ms, ouverture en s, version] */
  const REFERENCE = window.VOYAGES_REFERENCE || {};
  const maintenant = (r) => { const f = phase(r, 'repos') || phase(r, 'écoute') || phase(r, 'retour'), a = phase(r, 'arrivée') || phase(r, 'retour'); return [f && f.ips != null ? f.ips : null, a && a.pire != null ? a.pire : null]; };
  const phase = (r, n) => { const p = r.phases.find((x) => x.nom === n); return p && p.m; };
  const enNote = (v) => { if (!v) return ''; if (v.sans) return 'sans réponse'; if (v.passe) return 'passée'; if (v.coupe) return 'interrompue'; return [v.etoiles ? '★'.repeat(v.etoiles) + '☆'.repeat(5 - v.etoiles) : '', (v.choix || []).join(', '), v.fait ? 'fait' : '', v.temps ? 'a eu la main' : '', v.mot ? '« ' + v.mot + ' »' : ''].filter(Boolean).join(' · '); };
  async function alleger(i, larg, q) { try { const bm = await createImageBitmap(new Blob([i.octets], { type: 'image/jpeg' })), c = document.createElement('canvas'); c.width = Math.min(larg, bm.width); c.height = Math.round(bm.height * c.width / bm.width); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close(); const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q)); return Object.assign({}, i, { octets: await b.arrayBuffer(), l: c.width, h: c.height }); } catch (e) { return i; } }
  async function rapport(s) {
    const lignes = (await base.tout('etapes', s.run)).sort((a, b) => a.t - b.t), imgs = await base.tout('img', s.run), L = lignes.filter((r) => r.genre !== 'defaut'), defauts = lignes.filter((r) => r.genre === 'defaut'), p = PARCOURS.find((x) => x.n === s.n) || { titre: '' };
    for (const r of L) r.verdict = verdict(r);
    /* moins de 8 Mo : 5,6 Mo d'images au plus, les étapes à problème et les défauts vus gardent leur taille, les autres sont réduites puis laissées */
    const BUDGET = 5.6 * 1048576, poids = (l) => l.reduce((x, i) => x + i.octets.byteLength, 0), cles = new Set(defauts.map((d) => d.photo)); for (const r of L) if (r.verdict === 3 || r.reponse) { cles.add(r.photo); }
    let gardees = imgs.slice(), laissees = 0; for (const [larg, q] of [[720, 0.55], [480, 0.5]]) if (poids(gardees) > BUDGET) { const g = []; let reste = poids(gardees); for (const i of gardees) { if (reste > BUDGET && !cles.has(i.id)) { const x = await alleger(i, larg, q); reste -= i.octets.byteLength - x.octets.byteLength; g.push(x); } else g.push(i); } gardees = g; }
    while (poids(gardees) > BUDGET && gardees.length) { const k = gardees.findIndex((i) => !cles.has(i.id)); gardees.splice(k < 0 ? 0 : k, 1); laissees++; }
    const parId = new Map(gardees.map((i) => [i.id, i])), figure = async (id, t) => { const i = parId.get(id); return i ? '<figure><img alt="" loading="lazy" width="' + i.l + '" height="' + i.h + '" src="' + (await api.b64(i.octets)) + '"><figcaption>' + ech(t || i.legende) + '</figcaption></figure>' : ''; };
    const heure = (t) => new Date(t).toLocaleString('fr-FR'), C = ['g', 'v', 'o', 'r'], nb = (x) => (x == null ? '–' : String(x).replace('.', ','));
    const app = (a) => (a ? sainPhrase(a) + (a.frequenceEcran ? ' · écran ' + Math.round(a.frequenceEcran) + ' Hz' : '') : 'non lisible (page seule, sans l’application)');
    const mods = []; for (const r of L) { const k = r.m + '#' + r.hash; let x = mods.find((y) => y.k === k); if (!x) mods.push((x = { k, titre: r.titre, l: [] })); x.l.push(r); }
    let h = '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voyages · essais, parcours ' + s.n + '</title><style>body{font:14px/1.45 system-ui,sans-serif;margin:16px;max-width:1180px;color:#222;background:#fff}table{border-collapse:collapse;width:100%;margin:8px 0;font-size:13px}td,th{border:1px solid #bbb;padding:3px 6px;text-align:left;vertical-align:top}th{background:#eee}figure{display:inline-block;margin:6px 10px 6px 0;vertical-align:top;max-width:100%}img{max-width:min(100%,560px);height:auto;border:1px solid #888;background:#000}figcaption{font-size:12px;color:#555}h2{margin-top:30px}.v{background:#cdebc9}.o{background:#ffe3ad}.r{background:#f7b9b0}.g{background:#eee;color:#666}.cases{display:flex;flex-wrap:wrap;gap:4px}.cases span{padding:3px 7px;border-radius:6px;font-size:12px}small{color:#666}.d{border-left:5px solid #c33;padding:4px 10px;margin:10px 0;background:#fff4f2}.t{overflow-x:auto}</style>';
    h += '<h1>Voyages · parcours ' + s.n + ' : ' + ech(p.titre) + ' · ' + (s.appareil === 'telephone' ? 'téléphone' : 'tablette') + '</h1>';
    h += '<p><b>' + heure(s.debut) + '</b> · durée ' + dureeTexte(s.duree || s.actif) + (s.coupe ? ' (coupé à la limite)' : '') + ' · version ' + ech(s.version) + (s.reprises ? ' · ' + s.reprises + ' reprise' + (s.reprises > 1 ? 's' : '') + ' après un arrêt de la page' : '') + ' · ' + (s.natif ? 'vrais touchers et captures de l’écran' : 'touchers de synthèse, captures recomposées (hors application)') + (s.options.questions ? '' : ' · sans questions') + (s.options.allure !== 1 ? ' · joué en accéléré ×' + nb(+(1 / s.options.allure).toFixed(1)) : '') + '</p>';
    h += '<p><b>Conditions</b> : ' + ech([...(s.conditions.mots || []), s.conditions.mot].filter(Boolean).join(' · ') || 'rien de précisé') + '<br>Au départ : ' + ech(app(s.conditions.appareil)) + (s.conditionsFin ? '<br>À la fin : ' + ech(app(s.conditionsFin)) : '') + (s.contexte ? '<br><small>' + ech([s.contexte.gpu, s.contexte.fenetre + ' × ' + s.contexte.dpr, s.contexte.coeurs + ' cœurs', s.contexte.webgl ? 'textures ' + s.contexte.webgl.textureMax : '', s.contexte.webgl ? 'compilation parallèle ' + (s.contexte.webgl.compilationParallele ? 'offerte' : 'absente') : ''].filter(Boolean).join(' · ')) + '</small>' : '') + '</p>';
    if (s.panne) h += '<p class="d">Le robot s’est arrêté sur une erreur : ' + ech(s.panne) + '</p>';
    const man = L.filter((r) => r.manoir);
    if (man.length) { const s1 = (v) => (v == null ? '' : (v / 1000).toFixed(1).replace('.', ',')); h += '<h2>Le manoir</h2><table><tr><th>quoi<th>où<th>arrivée (s)<th>images/s<th>pire image (ms)<th>à voir</tr>' + man.map((r) => { const M = r.manoir; return '<tr><td>' + ech(M.quoi) + '<td>' + ech(M.ou) + '<td>' + s1(M.arrivee) + '<td>' + (M.ips ? Math.round(M.ips) : '') + '<td>' + (M.pire ? Math.round(M.pire) : '') + '<td>' + ech([M.noir, M.note, r.etat !== 'ok' ? r.etat : ''].filter(Boolean).join(' · ')) + '</tr>'; }).join('') + '</table>'; }
    h += '<h2>Synthèse</h2><p><small>Images par seconde au repos, puis pire image à l’arrivée. <span class="v">Vert</span> : fluide. <span class="o">Orange</span> : passable, ou à vérifier (18 à 24 images par seconde, arrêt de plus de 0,5 s, son). <span class="r">Rouge</span> : ce que l’œil remarque, c’est-à-dire moins de 18 images par seconde, du noir ou une panne. Gris : pas mesuré.</small></p><table><tr><th>module<th>première image<th>étapes</tr>';
    for (const x of mods) { const o = x.l.find((r) => r.op === 'ouvrir'); h += '<tr><td><b>' + ech(x.titre) + '</b><td>' + (o && o.premiere ? nb((o.premiere / 1000).toFixed(1)) + ' s' : '–') + '<td><div class="cases">' + x.l.filter((r) => !r.question && r.op !== 'reglage').map((r) => { const m = phase(r, 'repos'), a = phase(r, 'arrivée') || phase(r, 'retour'), av = phase(r, 'avec'), sa = phase(r, 'sans'); return '<span class="' + C[r.verdict] + '">' + ech(r.nom) + (r.etat !== 'ok' ? ' : ' + ech(r.etat) : ' ' + [r.attente ? 'attente ' + secondes(r.attente) : '',av && sa ? nb(av.ips) + ' i/s avec, ' + nb(sa.ips) + ' sans' : '', m && m.ips != null ? m.ips + ' i/s' : '', a && a.pire ? a.pire + ' ms' : ''].filter(Boolean).join(' · ')) + '</span>'; }).join('') + '</div></tr>'; } h += '</table>';
    const att = L.filter((r) => r.attente); if (att.length) h += '<h2>Les attentes avant une scène</h2><p><small>Temps entre le toucher et la scène prête, quand le module annonce une préparation. Ce n’est pas un gel : l’écran reste vivant, et seuls les vrais arrêts d’image comptent dans les couleurs.</small></p><table><tr><th>module<th>étape<th>attente</tr>' + att.map((r) => '<tr><td>' + ech(r.titre) + '<td>' + ech(r.nom) + '<td>' + secondes(r.attente) + '</tr>').join('') + '</table>';
    const alt = L.filter((r) => r.alterne && phase(r, 'avec') && phase(r, 'sans'));
    for (const [quoi, titre, mot] of [['flou', 'Le flou des menus (backdrop-filter) : avec ou sans', 'Même scène, menus ouverts, qualité figée : avec, sans, avec, sans, 4 secondes chacune. « Vitré » : part de l’écran couverte par des menus vitrés ; à 0 %, la comparaison ne dit rien.'], ['muet', 'Ce que le journal d’essai coûte lui-même', 'Même alternance, avec puis sans l’analyse d’image du journal (recopie des canevas, relevé de la page). Le comptage des images reste en marche dans les deux cas.']]) {
      const l = alt.filter((r) => r.alterne === quoi); if (!l.length) continue;
      h += '<h2>' + titre + '</h2><p><small>' + mot + '</small></p><div class="t"><table><tr><th>module<th>scène' + (quoi === 'flou' ? '<th>vitré' : '') + '<th>i/s médiane, avec<th>sans<th>i/s 5e centile, avec<th>sans<th>images à temps pour 60, avec<th>sans<th>pire (ms), avec<th>sans<th>qualité</tr>' + l.map((r) => { const a = phase(r, 'avec'), b = phase(r, 'sans'); return '<tr><td>' + ech(r.titre) + '<td>' + ech(r.scene || '') + (quoi === 'flou' ? '<td>' + nb(r.vitre) + ' %' : '') + '<td><b>' + nb(a.ips) + '</b><td><b>' + nb(b.ips) + '</b><td>' + nb(a.ips5) + '<td>' + nb(b.ips5) + '<td>' + nb(a.part60) + ' %<td>' + nb(b.part60) + ' %<td>' + nb(a.pire) + '<td>' + nb(b.pire) + '<td>' + ech([...new Set((a.qualite || []).concat(b.qualite || []))].filter(Boolean).join(' / ')) + (r.tours < 4 ? ' (interrompu)' : '') + '</tr>'; }).join('') + '</table></div>';
    }
    const cmp = L.map((r) => { const ref = !r.question && r.etat === 'ok' && REFERENCE[r.m + '|' + r.nom]; if (!ref) return null; const n = maintenant(r), o = r.premiere ? r.premiere / 1000 : null, f = ref[0] != null && n[0] != null, p = ref[1] != null && n[1] != null, q = ref[2] != null && o != null; return f || p || q ? { r, ref, n, o, f, p, q } : null; }).filter(Boolean);
    if (cmp.length) h += '<h2>Depuis la version 11 (ou 10), même tablette</h2><p><small>La même étape, mesurée sur la tablette avec la version 11 (27/12) ; à défaut avec la version 10 (25/12), signalée « v10 ». ' + (s.appareil === 'telephone' ? 'Ici c’est un téléphone, un autre appareil : compare seulement les gros écarts.' : '') + '</small></p><table><tr><th>module<th>étape<th>référence<th>images par seconde, avant → maintenant<th>pire arrêt à l’arrivée (ms), avant → maintenant<th>ouverture (s), avant → maintenant</tr>' + cmp.map((x) => '<tr><td>' + ech(x.r.titre) + '<td>' + ech(x.r.nom) + '<td>' + ech(x.ref[3] || '') + '<td>' + (x.f ? nb(x.ref[0]) + ' → <b>' + nb(x.n[0]) + '</b>' : '–') + '<td>' + (x.p ? x.ref[1] + ' → <b>' + x.n[1] + '</b>' : '–') + '<td>' + (x.q ? nb(x.ref[2]) + ' → <b>' + nb(x.o.toFixed(1)) + '</b>' : '–') + '</tr>').join('') + '</table>';
    const sons = L.map((r) => { const l = r.phases.map((q) => q.m && q.m.son).filter(Boolean); if (!l.length) return null; const mx = (k) => Math.max(...l.map((x) => (x[k] == null ? -1e9 : x[k]))), so = (k) => l.reduce((a, x) => a + (x[k] || 0), 0); return { r, etat: l[l.length - 1].etat, voix: mx('voix'), crete: mx('crete'), manque: so('manque'), ruptures: l.some((x) => x.ruptures != null) ? so('ruptures') : null, arrets: so('arrets'), ecrete: so('ecrete'), latence: mx('latence'), charge: Math.max(0, mx('charge')), module: r.moteurSon || l[l.length - 1].module }; }).filter(Boolean);
    if (sons.length) h += '<h2>Le son</h2><p><small>« Manque » : son qui aurait dû être joué et ne l’a pas été. « Ruptures » : trous comptés par le navigateur, quand il les donne. Crête : 0 dB et plus, le son est écrêté. Orange : grésillement ou coupure possibles (la mesure peut se tromper, à confirmer à l’oreille).</small></p><table><tr><th>module<th>étape<th>état<th>voix au plus<th>crête<th>manque<th>ruptures<th>coupures<th>retard<th>charge<th>mesures du module</tr>' + sons.map((x) => '<tr' + (malSon(x) ? ' class="o"' : '') + '><td>' + ech(x.r.titre) + '<td>' + ech(x.r.nom) + '<td>' + ech(x.etat) + '<td>' + x.voix + '<td>' + (x.crete > -100 ? nb(x.crete) + ' dB' : 'silence') + '<td>' + x.manque + ' ms<td>' + nb(x.ruptures) + '<td>' + x.arrets + '<td>' + x.latence + ' ms<td>' + (x.charge ? x.charge + ' %' : '–') + '<td><small>' + ech(moteurEnTexte(x.module)) + '</small></tr>').join('') + '</table>';
    /* la meilleure qualité qui tient */
    const regl = L.filter((r) => r.op === 'reglage' && r.phases.length); if (regl.length) {
      h += '<h2>Quelle qualité tient 30 et 60 images par seconde ?</h2><p><small>« Tient » : au moins neuf images sur dix rendues à temps. Quand la définition réelle ne change pas, le module n’a pas suivi la demande.</small></p><table><tr><th>module, scène<th>réglage demandé<th>obtenu<th>i/s médiane<th>i/s 5e centile<th>à temps pour 60<th>à temps pour 30</tr>';
      const groupes = {}; for (const r of regl) (groupes[r.titre + ' › ' + r.scene] = groupes[r.titre + ' › ' + r.scene] || []).push(r);
      for (const [g, l] of Object.entries(groupes)) { for (const r of l) { const m = phase(r, 'repos') || {}; h += '<tr><td>' + ech(g) + '<td>' + r.reglage.niveau + ' ×' + nb(r.reglage.echelle) + '<td>' + ech([r.juge ? r.qualite : 'pas de juge commun', r.definition].filter(Boolean).join(' · ')) + '<td>' + nb(m.ips) + '<td>' + nb(m.ips5) + '<td class="' + (m.part60 >= 90 ? 'v' : 'o') + '">' + nb(m.part60) + ' %<td class="' + (m.part30 >= 90 ? 'v' : 'o') + '">' + nb(m.part30) + ' %</tr>'; }
        const ordre = (r) => ['basse', 'moyenne', 'haute'].indexOf(r.reglage.niveau) * 10 + r.reglage.echelle, mieux = (k) => { const t = l.filter((r) => (phase(r, 'repos') || {})[k] >= 90).sort((a, b) => ordre(b) - ordre(a))[0]; return t ? t.reglage.niveau + ' ×' + nb(t.reglage.echelle) : 'aucune'; }; h += '<tr><td colspan="7"><b>' + ech(g) + '</b> : 60 i/s, ' + mieux('part60') + ' ; 30 i/s, ' + mieux('part30') + '</tr>'; } h += '</table>';
    }
    /* les avis, les désaccords, les défauts vus */
    const avis = L.filter((r) => r.question && r.etat === 'ok'), avant = (r) => { const l = L.filter((x) => x.m === r.m && !x.question && x.i < r.i && x.phases.length); return r.cle && r.cle !== 'bilan' && l.filter((x) => x.cle === r.cle).pop() || l.pop(); };
    /* à côté de chaque réponse : ce que l'on mesurait du son dans l'étape qui précède, et ce que le moteur en disait à la fin */
    const sonDe = (r, x) => { const l = ((x && x.phases) || []).map((q) => q.m && q.m.son).filter(Boolean), s = l[l.length - 1], o = r.moteurSon || (x && x.moteurSon), n = o && ['retards', 'retardMs', 'recreations', 'reprises', 'allegements', 'niveau', 'voixPic', 'refusees'].filter((k) => o[k] != null).map((k) => k + ' ' + o[k]).join(', '); return (s ? api.sonEnTexte(s) : '') + (n ? '<br><small>moteur : ' + ech(n) + '</small>' : ''); };
    if (avis.length) { h += '<h2>Tes réponses (' + avis.length + ')</h2><table><tr><th>module<th>étape mesurée juste avant<th>mesure<th>question<th>réponse<th>le son à ce moment<th>gestes relevés</tr>'; for (const r of avis) { const x = avant(r), m = x && phase(x, 'repos'), g = r.gestePersonne; h += '<tr><td>' + ech(r.titre) + '<td>' + ech(x ? x.nom : '') + '<td class="' + (x ? C[x.verdict] : 'g') + '">' + (m && m.ips != null ? m.ips + ' i/s, pire ' + m.pire + ' ms' : '–') + '<td>' + ech(r.question) + (r.suite ? '<br>puis : ' + ech(r.suite) : '') + '<td><b>' + ech(enNote(r.reponse)) + (r.suiteReponse ? '<br>' + ech(enNote(r.suiteReponse)) : '') + '</b>' + (r.reponse && r.reponse.prefere ? '<br><small>montré : ' + ech(r.montre.map((q) => q.niveau + ' ×' + nb(q.echelle || 1)).join(' puis ')) + '. Préférée : ' + ech(r.reponse.prefere.niveau + ' ×' + nb(r.reponse.prefere.echelle || 1)) + '</small>' : '') + '<td>' + sonDe(r, x) + '<td>' + (g ? ech(g.touchers + ' touchers, premier à ' + (g.premier == null ? '–' : nb((g.premier / 1000).toFixed(1)) + ' s') + ', ' + g.glisses + ' glissés, ' + g.longs + ' appuis longs, ' + g.doigts + ' doigt(s), ' + g.vitesse + ' px/s au plus') : '') + '</tr>'; } h += '</table>'; }
    const des = []; for (const r of avis) for (const v of [r.reponse, r.suiteReponse]) if (v && v.etoiles) { const x = avant(r); if (x && x.verdict === 1 && v.etoiles <= 2) des.push([r, x, v, 'mesure bonne, note basse']); if (x && x.verdict === 3 && v.etoiles >= 4) des.push([r, x, v, 'mesure mauvaise, note haute']); }
    if (avis.length) { h += '<h2>Désaccords entre la mesure et l’avis</h2>' + (des.length ? '<table><tr><th>module<th>étape<th>désaccord<th>question<th>note</tr>' + des.map(([r, x, v, t]) => '<tr><td>' + ech(r.titre) + '<td>' + ech(x.nom) + '<td>' + t + '<td>' + ech(r.question) + '<td>' + enNote(v) + '</tr>').join('') + '</table>' : '<p>Aucun.</p>'); }
    if (defauts.length) { h += '<h2>Défauts vus en direct (' + defauts.length + ')</h2>'; for (const d of defauts) h += '<div class="d"><b>' + ech(d.m) + ' › ' + ech(d.etape) + '</b> · ' + ech(d.choix.join(', ') || 'sans précision') + ' · ' + heure(d.t) + (d.mot ? '<p style="white-space:pre-wrap">« ' + ech(d.mot) + ' »</p>' : '') + '<div><small>' + ech([d.scene, d.qualite, d.definition].filter(Boolean).join(' · ')) + '</small></div>' + (await figure(d.photo)) + '</div>'; }
    const chauds = L.filter((r) => r.appareil && r.op === 'fermer'); if (chauds.length) h += '<h2>L’appareil au fil du parcours</h2><table><tr><th>après<th>à<th>mémoire libre (Mo)<th>mémoire de l’application (Mo)<th>chaleur<th>batterie</tr>' + chauds.map((r) => '<tr><td>' + ech(r.titre) + '<td>' + dureeTexte(r.a * 1000) + '<td>' + nb(r.appareil.memLibre) + '<td>' + nb(r.appareil.app) + '<td>' + nb(r.appareil.chaleur) + '<td>' + nb(r.appareil.batterie) + ' %, ' + nb(r.appareil.temp) + ' °C</tr>').join('') + '</table>';
    /* les mesures attendues : l'ancienne valeur connue à côté de la nouvelle */
    const attendues = [], unS = (v) => (v == null ? '–' : (v / 1000).toFixed(1).replace('.', ',') + ' s');
    const mesureDe = (r) => { if (!r) return '–'; const f = phase(r, 'repos') || phase(r, 'écoute'), a = phase(r, 'arrivée') || phase(r, 'retour'); return [r.etat !== 'ok' ? r.etat : '', r.premiere ? 'ouvert en ' + unS(r.premiere) : '', r.pretMs !== undefined ? (r.pretMs === null ? 'détail pas prêt' : 'détail prêt en ' + unS(r.pretMs)) : '', f && f.ips != null ? nb(f.ips) + ' i/s' : '', a && a.pire != null ? 'pire arrêt ' + a.pire + ' ms' : ''].filter(Boolean).join(' · '); };
    for (const [cle, avant] of Object.entries(window.VOYAGES_REFERENCES || {})) { const [m, nom] = cle.split('|'), r = L.find((x) => x.m === m && x.nom === nom && !x.question); if (r) attendues.push([r.titre, nom, avant, mesureDe(r)]); }
    for (const r of L) if (/ \(à la fin\)$/.test(r.nom)) { const d = L.find((x) => x.m === r.m && x.nom === r.nom.replace('à la fin', 'au début')); if (d) attendues.push([r.titre, r.nom.replace(' (à la fin)', ', début puis fin'), mesureDe(d), mesureDe(r)]); }
    if (attendues.length) h += '<h2>Mesures attendues : avant et maintenant</h2><table><tr><th>module<th>étape<th>avant<th>maintenant</tr>' + attendues.map((x) => '<tr><td>' + x.map(ech).join('<td>') + '</tr>').join('') + '</table>';
    /* le détail */
    h += '<h2>Étape par étape</h2>' + (laissees ? '<p><small>' + laissees + ' captures laissées de côté pour alléger le fichier.</small></p>' : '');
    for (const x of mods) {
      h += '<h3>' + ech(x.titre) + '</h3>';
      for (const r of x.l) {
        if (r.question && r.etat !== 'ok') continue; const infos = [r.a != null ? 'à ' + dureeTexte(r.a * 1000) : '', r.texte, r.scene, r.premiere ? 'première image utile ' + nb((r.premiere / 1000).toFixed(1)) + ' s après le toucher' + (r.premierePage ? ' (' + nb((r.premierePage / 1000).toFixed(1)) + ' s dans la page)' : '') : '', r.reaction ? 'première image après le toucher : ' + r.reaction + ' ms' : '', r.attente ? 'attente de la scène : ' + secondes(r.attente) : '', r.qualite ? 'qualité ' + r.qualite : '', r.definition, r.rouvert ? 'module rouvert avant cette étape' : ''].filter(Boolean);
        h += '<details' + (r.verdict === 3 ? ' open' : '') + '><summary><span class="' + C[r.verdict] + '">&nbsp;' + ech(r.etat) + '&nbsp;</span> <b>' + ech(r.nom) + '</b>' + (r.question ? ' · ' + ech(enNote(r.reponse)) : '') + '</summary><p>' + ech(infos.join(' · ')) + '</p>';
        const ph = r.phases.filter((q) => q.m && q.m.images); if (ph.length) h += '<div class="t"><table><tr><th>phase<th>secondes<th>i/s médiane<th>i/s 5e centile<th>pire (ms)<th>&gt; 50 ms<th>&gt; 100 ms<th>gels<th>compilation<th>textures<th>relectures<th>son<th>tâches longues<th>scripts les plus longs</tr>' + ph.map(({ nom, m }) => { const q = (o) => (o ? o.ms + ' ms (max ' + o.max + ')' : ''); return '<tr><td class="' + C[noteMesure(m, /arrivée|retour/.test(nom))] + '">' + ech(nom) + '<td>' + nb(m.s) + '<td>' + nb(m.ips) + '<td>' + nb(m.ips5) + '<td>' + m.pire + '<td>' + m.acoups50 + '<td>' + m.acoups + '<td>' + m.gels + '<td>' + q(m.compil) + '<td>' + q(m.textures) + '<td>' + q(m.lecture) + '<td' + (malSon(m.son) ? ' class="o"' : '') + '>' + api.sonEnTexte(m.son) + '<td>' + (m.taches ? m.taches.n + ', max ' + m.taches.max : '') + '<td>' + ech((m.scripts || []).map(([k, v]) => k + ' ' + v + ' ms').join(' ; ')) + '</tr>'; }).join('') + '</table></div>';
        if (r.nettete) h += '<p><small>finesse de l’image (ms : valeur) ' + ech(r.nettete.map((q) => q[0] + ' : ' + nb(q[1])).join(' · ')) + '</small></p>';
        if (r.constats.length) h += '<ul>' + r.constats.map((c) => '<li><b>' + ech(c.type) + '</b> ' + ech(c.texte) + '</li>').join('') + '</ul>';
        h += (await figure(r.photo)) + (await figure(r.photo2)) + '</details>';
      }
    }
    const D = Object.assign({ exporte: Date.now(), serie: Object.assign({}, s, { enCours: undefined }), titre: p.titre }, { etapes: L, attendues, defauts, captures: gardees.map((i) => ({ id: i.id, legende: i.legende, t: i.t, l: i.l, h: i.h, vraie: i.vraie })) });
    h += '<script type="application/json" id="donnees">' + JSON.stringify(D).replace(/</g, '\\u003c') + '</scr' + 'ipt></html>'; return new Blob([h], { type: 'text/html' });
  }
  async function exporter(s) {
    const b = await rapport(s), d = new Date(s.debut - new Date(s.debut).getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace(/[:T]/g, '-'), nom = 'voyages-essais-' + (s.appareil || APPAREIL) + '-parcours-' + String(s.n).padStart(2, '0') + '-' + d + '.html';
    VJ.dernierExport = { nom, taille: b.size }; return api.exporterFichier(b, nom);
  }

  VJ.essais = {
    ouvrir: liste, reprendre, lancer, etapes, estimer, parcours: PARCOURS, proposes,
    etat: () => (S ? { n: S.n, i: S.i, sur: E.length, actif: Math.round(actif()), enMarche, fini: !!S.fini, pause: pause && pause.pourquoi, etape: E[S.i] && E[S.i].nom, carte: carteOuverte } : null),
    rapport: async (n) => { const f = n ? await base.lire('fait:' + n) : null; return (await rapport(f ? f.serie : S)).text(); }, resultats: (n) => base.tout('etapes', 'p' + String(n).padStart(2, '0')),
  };
})();
