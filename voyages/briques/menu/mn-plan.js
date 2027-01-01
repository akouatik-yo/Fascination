/* Voyages · menus · le plan de toute l'application (contrat § 7). Script classique, à charger après menu.js et avant les plan/<module>.js.
     MENU.plan(module, def)   une liste de scènes
     MENU.ouvrirPlan(N)       la feuille (liste avec recherche, carte)
     MENU.reussir(scene)      un succès dans le module courant : la scène est « pratiquée »
     MENU.etatScene(module, scene) → 'inconnu' | 'decouvert' | 'pratique'
     MENU.sceneComplete(module, scene) → bool (le cadre doré ; la règle : NOTES.md)
     MENU.vignette(module, scene) → adresse de la capture (menu/vignettes/, ou MENU.vignettes['module/scene'] dans une page d'un seul fichier)
     MENU.planCarte(hote, modules, o)   la carte, très simple et séparée : remplaçable telle quelle
   Il enveloppe MENU.creer pour suivre la scène courante (o.scene), recevoir #scene=<id> (o.aller) et prévenir la boutique. */
(function (g) {
  'use strict';
  const MENU = (g.MENU = g.MENU || {});
  if (MENU.plans) return;
  const PLANS = (MENU.plans = {});
  MENU.plan = (module, def) => { PLANS[module] = def; };
  /* les captures : à côté de ce script (application, sources) ; une page d'un seul fichier les porte dans MENU.vignettes */
  const ADRESSE = (g.document && document.currentScript && document.currentScript.src) || '';
  MENU.vignette = (m, id) => { const V = MENU.vignettes; return (V && V[m + '/' + id]) || (ADRESSE ? new URL('vignettes/' + m + '/' + id + '.webp', ADRESSE).href : ''); };

  const CLE = 'voyages:plan:', MINUTE = 60, REPOS = 45000;
  const lsJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const lsMettre = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* plein ou interdit : on garde en mémoire */ } };
  const lsLire = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const profil = () => lsLire('voyages.profils.courant') || 'p1';
  const robot = () => lsLire('voyages-journal:essais') !== null || lsLire('voyages.profils.echange') !== null;   // série d'essai ou échange : rien n'est écrit

  /* ---------------------------------------------------------------- le suivi : { id: { t: secondes, n: touchers, ok } } */
  let ici = null, options = null, noyau = null;              // module courant, options de MENU.creer, N
  const gardes = {};
  const garde = (m) => gardes[m] || (gardes[m] = lsJSON(CLE + m, {}));
  const ecrire = (m) => { if (!robot()) lsMettre(CLE + m, JSON.stringify(garde(m))); };

  /* ce que les profils savent déjà : les annonces en attente (« fil ») et le suivi gardé par la boutique (base voyages-profils, jamais créée d'ici) */
  let suivi = {};                                            // { module: { vus } }
  function amorce() {
    const p = profil();
    const fil = () => { for (const e of lsJSON('voyages.profils.fil', [])) if (e && e.p === p && e.t === 'vu') { const f = suivi[e.m] || (suivi[e.m] = { vus: {} }); f.vus[e.id] = 1; } };
    return new Promise((fini) => {
      const rendre = () => { try { fil(); } catch (e) { /* */ } fini(); };
      try {
        const r = indexedDB.open('voyages-profils');
        r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { /* */ } };
        r.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); suivi = {}; rendre(); };
        r.onsuccess = () => {
          const db = r.result;
          try {
            const q = db.transaction('suivi').objectStore('suivi').get(p);
            q.onsuccess = () => { suivi = {}; const s = q.result; if (s && s.modules) for (const m in s.modules) suivi[m] = { vus: Object.assign({}, s.modules[m].vus) }; db.close(); rendre(); };
            q.onerror = () => { db.close(); rendre(); };
          } catch (e) { db.close(); rendre(); }
        };
        setTimeout(rendre, 1500);
      } catch (e) { rendre(); }
    });
  }
  const scene = (m, id) => { const d = PLANS[m]; return d && d.scenes.find((s) => s.id === id); };
  function etatScene(m, id) {
    const s = scene(m, id), e = garde(m)[id];
    const decs = s && s.decouverte ? [].concat(s.decouverte) : [], vus = (suivi[m] && suivi[m].vus) || {};
    const deja = decs.some((d) => vus[d]);
    if ((e && (e.ok || (e.t >= MINUTE && e.n > 0))) || (deja && s && s.succes)) return 'pratique';
    return e || deja ? 'decouvert' : 'inconnu';
  }
  MENU.etatScene = etatScene;
  /* complet : toutes les découvertes de la scène sont faites (un chapitre et ses épreuves) ; avec une seule découverte, ou aucune, la visite
     ne suffit pas : il faut l'avoir pratiquée (une minute et un geste, ou un succès) */
  function sceneComplete(m, id) {
    if (etatScene(m, id) === 'inconnu') return false;
    const s = scene(m, id), decs = s && s.decouverte ? [].concat(s.decouverte) : [], vus = (suivi[m] && suivi[m].vus) || {};
    if (decs.length < 2) return etatScene(m, id) === 'pratique';
    return decs.every((d) => vus[d]);
  }
  MENU.sceneComplete = sceneComplete;
  MENU.reussir = (id) => { if (!ici || robot()) return; const e = garde(ici)[id] || (garde(ici)[id] = { t: 0, n: 0 }); e.ok = 1; ecrire(ici); };

  /* une seconde compte quand la page est visible et qu'on a touché la scène depuis moins de 45 s (vrais touchers, hors des menus) */
  let dernier = -1e9, touches = 0, avant = null, depuis = 0, sale = 0;
  function toucher(e) {
    if (!e.isTrusted) return;
    const t = e.target; if (t && t.closest && t.closest('[class*="mn-"]')) return;
    dernier = performance.now(); touches++;
  }
  function battre() {
    if (document.hidden || !ici || !options || typeof options.scene !== 'function') return;
    let id = null; try { id = options.scene(); } catch (e) { return; }
    if (typeof id === 'string' && document.body) document.body.dataset.scene = id;
    if (id !== avant) { if (sale) { ecrire(ici); sale = 0; } avant = id; depuis = 0; touches = 0; return; }
    if (!id || !scene(ici, id)) return;
    const A = g.VOYAGES_ATTENTE; if (A && A.couvre) return;
    depuis++;
    if (depuis < 2) return;                                   // un passage d'une seconde ne découvre rien
    const G = garde(ici); let e = G[id];
    if (!e) { e = G[id] = { t: 0, n: 0 }; sale = 99; }
    if (performance.now() - dernier < REPOS) { const avantT = e.t; e.t++; e.n += touches; touches = 0; sale++; if (avantT < MINUTE && e.t >= MINUTE) sale = 99; }
    if (sale >= 5) { ecrire(ici); sale = 0; }
  }

  /* ---------------------------------------------------------------- aller */
  /* « coquille » : la page qui porte les modules (la boutique) ouvre elle-même ce qu'on touche au plan */
  const coquille = () => (noyau && noyau.cfg && noyau.cfg.coquille) || null;
  const embarque = () => !!coquille() || (g.parent && g.parent !== g);
  function allerIci(id) { try { if (options && options.aller) options.aller(id); } catch (e) { console.warn('plan', e); } }
  function aller(m, id) {
    if (noyau && noyau.fermerFeuille) noyau.fermerFeuille();
    if (m === ici) allerIci(id);
    else if (coquille()) coquille().aller(m, id);
    else if (embarque()) g.parent.postMessage({ voyages: 'aller', module: m, scene: id }, '*');
  }
  const ancre = () => { const x = /(?:^#|&)scene=([^&]+)/.exec(location.hash); try { return x ? decodeURIComponent(x[1]) : null; } catch (e) { return null; } };
  function arriver(id) {
    const lancer = () => {
      const A = g.VOYAGES_ATTENTE;
      if (document.readyState === 'loading' || (A && A.couvre)) return setTimeout(lancer, 200);
      allerIci(id);
    };
    setTimeout(lancer, 200);
  }

  /* MENU.creer enveloppé (menu.js a été chargé avant) */
  function envelopper() {
    const creer = MENU.creer; if (!creer || creer.plan) return !!creer;
    const neuf = function (o) {
      /* #scene=<id> est pris avant que le noyau ne le voie : on n'y va qu'une fois, écran d'attente levé */
      const voulu = ancre();
      if (voulu) { try { history.replaceState(history.state, '', location.href.split('#')[0]); } catch (e) { /* */ } }
      const N = creer.apply(this, arguments);
      options = o || {}; ici = options.module || ici; noyau = N;
      amorce();
      document.addEventListener('pointerdown', toucher, true);
      setInterval(battre, 1000);
      addEventListener('pagehide', () => { if (sale) ecrire(ici); });
      addEventListener('hashchange', () => { const id = ancre(); if (id) arriver(id); });
      if (voulu) arriver(voulu);
      return N;
    };
    neuf.plan = true; MENU.creer = neuf; return true;
  }
  if (!envelopper() && g.document) document.addEventListener('DOMContentLoaded', envelopper);

  /* ---------------------------------------------------------------- dessins */
  const svg = (d, cls) => '<svg class="' + (cls || 'mn-pl-ic') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const GENRES = {
    lieu: ['Lieu', '<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.800 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>'],
    experience: ['Expérience', '<path d="M9 3h6M10 3v6l-5.500 9.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7.500 15h9"/>'],
    atelier: ['Atelier', '<path d="M14 6a4.500 4.500 0 0 0 6 5.500L11 20.500a2.100 2.100 0 0 1-3-3L17 8.500M14 6l3-3 4 4-3 3"/>'],
    jeu: ['Jeu', '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M8.500 8.500h0M15.500 15.500h0M12 12h0M15.500 8.500h0M8.500 15.500h0" stroke-width="2.800"/>'],
    spectacle: ['Spectacle', '<path d="m12 3 2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800Z"/>'],
  };
  const CADENAS = '<rect x="5.500" y="11" width="13" height="9" rx="2"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>';
  const LOUPE = '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>';
  const simple = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const texte = (tag, cls, parent, t) => { const e = el(tag, cls, parent); e.textContent = t; return e; };

  /* les modules à montrer : le module en cours d'abord, puis par famille */
  function modules() {
    const ids = Object.keys(PLANS);
    const familles = []; for (const m of ids) if (!familles.includes(PLANS[m].famille)) familles.push(PLANS[m].famille);
    ids.sort((a, b) => (b === ici) - (a === ici) || familles.indexOf(PLANS[a].famille) - familles.indexOf(PLANS[b].famille) || PLANS[a].nom.localeCompare(PLANS[b].nom, 'fr'));
    return ids.map((m) => ({
      id: m, nom: PLANS[m].nom, famille: PLANS[m].famille, teinte: PLANS[m].teinte || '#e8b04a', ici: m === ici,
      possible: m === ici || embarque(),
      scenes: PLANS[m].scenes.map((s) => {
        let ferme = false; try { ferme = !!(s.ferme && s.ferme()); } catch (e) { /* */ }
        return { id: s.id, nom: s.nom, genre: GENRES[s.genre] ? s.genre : 'lieu', groupe: s.groupe || '', indice: s.indice || '', image: s.image ? (m === ici ? '' : '../' + m + '/') + s.image : MENU.vignette(m, s.id), etat: etatScene(m, s.id), complet: sceneComplete(m, s.id), ferme };
      }),
    }));
  }

  /* ---------------------------------------------------------------- la liste */
  function puce(M, s, o) {
    const b = el('button', 'mn-pl-puce mn-pl-' + s.etat + (s.complet ? ' mn-pl-complet' : '') + (s.ferme ? ' mn-pl-ferme' : '') + (o.courante ? ' mn-pl-la' : ''));
    b.type = 'button'; b.dataset.mn = 'plan:' + M.id + '/' + s.id; b.disabled = s.ferme || !M.possible;
    b.style.setProperty('--mn-teinte', M.teinte);
    /* la capture : grise et voilée tant que la scène est inconnue ; sans capture, le dessin du genre */
    const r = el('span', 'mn-pl-vue', b, svg(GENRES[s.genre][1]));
    if (s.image) { const im = document.createElement('img'); im.alt = ''; im.width = 384; im.height = 240; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.onerror = () => im.remove(); im.src = s.image; r.appendChild(im); }
    if (s.ferme) el('span', 'mn-pl-verrou', r, svg(CADENAS));
    const t = el('span', 'mn-pl-mots', b);
    if (s.etat === 'inconnu') { texte('span', 'mn-pl-nom', t, '?'); texte('span', 'mn-pl-indice', t, s.ferme ? 'À gagner' : s.indice); b.setAttribute('aria-label', GENRES[s.genre][0] + ' inconnu : ' + s.indice); }
    else { texte('span', 'mn-pl-nom', t, s.nom); if (o.courante) texte('span', 'mn-pl-indice', t, 'Tu es là'); else if (s.ferme) texte('span', 'mn-pl-indice', t, 'À gagner'); }
    if (s.complet) b.setAttribute('aria-description', 'Complet');
    b.addEventListener('click', () => aller(M.id, s.id));
    return b;
  }
  function courante() { try { return options && options.scene ? options.scene() : null; } catch (e) { return null; } }

  function liste(hote, L, filtre, ouverts) {
    hote.textContent = '';
    const q = simple(filtre).trim(), la = courante();
    let famille = null, grille = null, rien = true;
    for (const M of L) {
      /* la recherche ne lit jamais le nom d'une scène inconnue */
      const duModule = q && simple(M.nom + ' ' + M.famille).includes(q);
      const scenes = !q || duModule ? M.scenes : M.scenes.filter((s) => simple((s.etat === 'inconnu' ? '' : s.nom + ' ') + s.indice + ' ' + GENRES[s.genre][0]).includes(q));
      if (!scenes.length) continue;
      rien = false;
      const fam = M.ici ? '' : M.famille;
      if (fam !== famille) { famille = fam; if (fam) texte('h3', 'mn-pl-famille', hote, fam); grille = el('div', 'mn-pl-modules', hote); }
      const ouvert = !!q || M.ici || ouverts.has(M.id);
      const bloc = el('section', 'mn-pl-module' + (ouvert ? ' mn-pl-ouvert' : '') + (M.possible ? '' : ' mn-pl-ailleurs'), grille);
      bloc.style.setProperty('--mn-teinte', M.teinte);
      const tete = el('button', 'mn-pl-tete', bloc); tete.type = 'button'; tete.dataset.mn = 'plan:' + M.id; tete.setAttribute('aria-expanded', String(ouvert));
      el('i', 'mn-pl-pastille', tete);
      texte('span', 'mn-pl-titre', tete, M.nom);
      if (M.ici) texte('span', 'mn-pl-ici', tete, 'ici');
      const points = el('span', 'mn-pl-points', tete); for (const s of M.scenes) el('i', 'mn-pl-p-' + (s.complet ? 'complet' : s.etat), points);
      const n = M.scenes.filter((s) => s.etat !== 'inconnu').length;
      texte('span', 'mn-pl-compte', tete, n + ' / ' + M.scenes.length);
      tete.addEventListener('click', () => { if (M.ici || q) return; if (ouverts.has(M.id)) ouverts.delete(M.id); else ouverts.add(M.id); const h = defilant(hote), y = h ? h.scrollTop : 0; liste(hote, L, filtre, ouverts); if (h) h.scrollTop = y; });
      if (!ouvert) continue;
      if (!M.possible) texte('p', 'mn-pl-note', bloc, 'Dans l’application, on y va d’un toucher.');
      let groupe = null, rang = null;
      for (const s of scenes) {
        if (s.groupe !== groupe || !rang) { groupe = s.groupe; if (groupe && (M.scenes.some((x) => x.groupe !== groupe))) texte('h4', 'mn-pl-groupe', bloc, groupe); rang = el('div', 'mn-pl-rang', bloc); }
        rang.appendChild(puce(M, s, { courante: M.ici && s.id === la }));
      }
    }
    if (rien) texte('p', 'mn-pl-note', hote, 'Rien à ce nom-là. Une scène inconnue se cherche par son indice.');
  }
  const defilant = (e) => { for (; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) return e; } return null; };

  /* ---------------------------------------------------------------- la carte : des ronds, des traits, glisser et pincer. Rien d'autre. */
  let cartes = 0;
  MENU.planCarte = function (hote, L, o) {
    const NS = 'http://www.w3.org/2000/svg', C = 380, COL = 6;
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'mn-pl-svg'); hote.appendChild(s);
    const monde = document.createElementNS(NS, 'g'); s.appendChild(monde);
    const n = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || monde).appendChild(e); return e; };
    const couper = (t, max) => { const lignes = ['']; for (const mot of t.split(' ')) { const d = lignes[lignes.length - 1]; if (!d) lignes[lignes.length - 1] = mot; else if ((d + ' ' + mot).length <= max) lignes[lignes.length - 1] = d + ' ' + mot; else lignes.push(mot); } return lignes; };
    /* les familles en bandes, dans un ordre fixe : la carte ne bouge pas d'un module à l'autre */
    const familles = []; for (const M of Object.keys(PLANS)) if (!familles.includes(PLANS[M].famille)) familles.push(PLANS[M].famille);
    /* les captures en rond : un découpage et un voile gris communs ; elles ne se chargent qu'en entrant dans la vue */
    const defs = n('defs', {}, s), suite = ++cartes, ROND = 'mn-pl-rond-' + suite, GRIS = 'mn-pl-gris-' + suite, attente = [];
    n('circle', { cx: 0.5, cy: 0.5, r: 0.5 }, n('clipPath', { id: ROND, clipPathUnits: 'objectBoundingBox' }, defs));
    const filtre = n('filter', { id: GRIS, 'color-interpolation-filters': 'sRGB' }, defs);
    n('feColorMatrix', { type: 'saturate', values: 0 }, filtre);
    const pente = n('feComponentTransfer', {}, filtre);
    for (const c of ['feFuncR', 'feFuncG', 'feFuncB']) n(c, { type: 'linear', slope: 0.38, intercept: 0.07 }, pente);
    let y = 0, centre = null; const places = [];
    for (const f of familles.sort((a, b) => a.localeCompare(b, 'fr'))) {
      const ms = L.filter((M) => M.famille === f).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      n('text', { x: -C / 2 + 20, y: y - C / 2 + 34, class: 'mn-pl-c-famille' }).textContent = f;
      ms.forEach((M, i) => places.push([M, (i % COL) * C, y + Math.floor(i / COL) * C]));
      y += Math.ceil(ms.length / COL) * C + 70;
    }
    for (const [M, x, yy] of places) {
      if (M.ici) centre = [x, yy];
      const N = M.scenes.length, r = N > 26 ? 13 : N > 18 ? 16 : 19, R = Math.min(172, Math.max(100, (N * (2 * r + 2)) / (2 * Math.PI)));   // assez grand pour que les petits ronds ne se touchent pas
      const g2 = n('g', { transform: 'translate(' + x + ' ' + yy + ')', class: 'mn-pl-c-module' + (M.ici ? ' mn-pl-c-la' : '') + (M.possible ? '' : ' mn-pl-ailleurs') });
      g2.style.setProperty('--mn-teinte', M.teinte);
      M.scenes.forEach((sc, i) => {
        const a = (i / N) * Math.PI * 2 - Math.PI / 2 + 0.11, px = Math.cos(a) * R, py = Math.sin(a) * R;
        n('line', { x1: 0, y1: 0, x2: px, y2: py, class: 'mn-pl-c-trait' }, g2);
        const p = n('g', { class: 'mn-pl-c-scene mn-pl-' + sc.etat + (sc.complet ? ' mn-pl-complet' : '') + (sc.ferme ? ' mn-pl-ferme' : ''), 'data-mn': 'plan:' + M.id + '/' + sc.id }, g2);
        n('circle', { cx: px, cy: py, r, class: 'mn-pl-c-fond' }, p);
        if (sc.image) {
          const im = n('image', { x: px - r, y: py - r, width: 2 * r, height: 2 * r, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#' + ROND + ')' }, p);
          if (sc.etat === 'inconnu') im.setAttribute('filter', 'url(#' + GRIS + ')');
          im.addEventListener('error', () => im.remove());
          attente.push([im, x + px, yy + py, sc.image]);
        }
        n('circle', { cx: px, cy: py, r, class: 'mn-pl-c-anneau' }, p);
        if (sc.etat === 'inconnu') n('text', { x: px, y: py + 4.500, class: 'mn-pl-c-q' }, p).textContent = '?';
        const droite = Math.cos(a) >= 0, t = n('text', { class: 'mn-pl-c-nom', 'text-anchor': droite ? 'start' : 'end', transform: 'translate(' + px + ' ' + py + ') rotate(' + ((a * 180) / Math.PI + (droite ? 0 : 180)) + ') translate(' + (droite ? r + 5 : -r - 5) + ' 4)' }, p);
        const mot = sc.etat === 'inconnu' ? sc.indice : sc.nom; t.textContent = mot.length > 17 ? mot.slice(0, 16) + '…' : mot;
        p.__aller = M.possible && !sc.ferme ? () => o.choisir(M.id, sc.id) : null;
      });
      n('circle', { r: 56, class: 'mn-pl-c-rond' + (M.ici ? ' mn-pl-c-ici' : '') }, g2);
      const l = couper(M.nom, 12);
      l.forEach((t, i) => { n('text', { x: 0, y: 5 + (i - (l.length - 1) / 2) * 16, class: 'mn-pl-c-titre' }, g2).textContent = t; });
    }
    /* la vue : un décalage et une échelle */
    let k = 1, tx = 0, ty = 0;
    const charger = () => {
      if (k < 0.45 || !attente.length) return;                    // de très loin, des ronds suffisent
      const W = s.clientWidth || s.getBoundingClientRect().width, H = s.clientHeight || s.getBoundingClientRect().height;
      for (let i = attente.length - 1; i >= 0; i--) {
        const [im, x, yy, src] = attente[i], ex = tx + x * k, ey = ty + yy * k;
        if (ex > -150 && ex < W + 150 && ey > -150 && ey < H + 150) { im.setAttribute('href', src); attente.splice(i, 1); }
      }
    };
    const poser = () => { monde.setAttribute('transform', 'translate(' + tx + ' ' + ty + ') scale(' + k + ')'); s.classList.toggle('mn-pl-loin', k < 0.550); charger(); };
    const centrer = () => { const r = s.getBoundingClientRect(); if (!r.width) return requestAnimationFrame(centrer); k = Math.max(0.450, Math.min(1.300, r.height / 370)); const c = centre || (places[0] ? [places[0][1], places[0][2]] : [0, 0]); tx = r.width / 2 - c[0] * k; ty = r.height / 2 - c[1] * k; poser(); };
    requestAnimationFrame(centrer);
    const doigts = new Map(); let parti = null, bouge = false, ecart = 0;
    const zoom = (f, x, yy) => { const nk = Math.max(0.200, Math.min(2.200, k * f)); tx = x - ((x - tx) * nk) / k; ty = yy - ((yy - ty) * nk) / k; k = nk; };
    const local = (e) => { const r = s.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    s.addEventListener('pointerdown', (e) => {
      doigts.set(e.pointerId, local(e)); try { s.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      if (doigts.size === 1) { bouge = false; parti = { p: local(e), cible: e.target.closest('.mn-pl-c-scene') }; } else { bouge = true; const [a, b] = [...doigts.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    s.addEventListener('pointermove', (e) => {
      const p = doigts.get(e.pointerId); if (!p) return; const q = local(e); doigts.set(e.pointerId, q);
      if (parti && Math.hypot(q[0] - parti.p[0], q[1] - parti.p[1]) > 9) bouge = true;
      if (doigts.size === 1) { if (bouge) { tx += q[0] - p[0]; ty += q[1] - p[1]; poser(); } return; }
      const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      tx += (q[0] - p[0]) / 2; ty += (q[1] - p[1]) / 2; if (ecart > 0) zoom(d / ecart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ecart = d; poser();
    });
    const lache = (e) => {
      if (!doigts.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && !doigts.size && !bouge && parti && parti.cible && parti.cible.__aller) { const f = parti.cible.__aller; setTimeout(f, 30); }
    };
    s.addEventListener('pointerup', lache); s.addEventListener('pointercancel', lache);
    s.addEventListener('wheel', (e) => { e.preventDefault(); const [x, yy] = local(e); zoom(Math.exp(-e.deltaY / 500), x, yy); poser(); }, { passive: false });
    return { zoom(f) { const r = s.getBoundingClientRect(); zoom(f, r.width / 2, r.height / 2); poser(); }, centrer };
  };

  /* ---------------------------------------------------------------- la feuille */
  let vue = 'liste';
  function contenu() {
    const racine = el('div', 'mn-pl');
    const barre = el('div', 'mn-pl-barre', racine);
    const cherche = el('label', 'mn-pl-cherche', barre, svg(LOUPE));
    const champ = el('input', '', cherche); champ.type = 'search'; champ.placeholder = 'Chercher'; champ.setAttribute('aria-label', 'Chercher une scène ou un module'); champ.autocomplete = 'off';
    const vues = el('div', 'mn-pl-vues', barre);
    const bl = el('button', '', vues, svg('<path d="M9 6h11M9 12h11M9 18h11M4.500 6h0M4.500 12h0M4.500 18h0"/>') + '<span>Liste</span>');
    const bc = el('button', '', vues, svg('<circle cx="12" cy="12" r="3.500"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="7" r="2"/><circle cx="17" cy="19" r="2"/><path d="m6.500 7.500 3 2.500M17.500 8.500 15 10M16 17l-2-2.500"/>') + '<span>Carte</span>');
    bl.type = bc.type = 'button'; bl.dataset.mn = 'plan-liste'; bc.dataset.mn = 'plan-carte';
    const corps = el('div', 'mn-pl-corps', racine);
    const ouverts = new Set();
    let L = modules();
    function peindre() {
      bl.setAttribute('aria-pressed', String(vue === 'liste')); bc.setAttribute('aria-pressed', String(vue === 'carte'));
      cherche.style.visibility = vue === 'liste' ? '' : 'hidden';
      racine.classList.toggle('mn-pl-encarte', vue === 'carte');
      corps.textContent = '';
      if (vue === 'liste') liste(el('div', 'mn-pl-liste', corps), L, champ.value, ouverts);
      else MENU.planCarte(el('div', 'mn-pl-carte', corps), L, { choisir: aller });
    }
    champ.addEventListener('input', () => liste(corps.firstChild, L, champ.value, ouverts));
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') champ.blur(); e.stopPropagation(); });
    bl.addEventListener('click', () => { vue = 'liste'; peindre(); });
    bc.addEventListener('click', () => { vue = 'carte'; peindre(); });
    peindre();
    amorce().then(() => { if (!racine.isConnected) return; const neuf = modules(), marque = (l) => l.map((M) => M.scenes.map((s) => s.etat + s.complet)).join(); if (marque(neuf) !== marque(L)) { L = neuf; peindre(); } });
    return racine;
  }
  MENU.ouvrirPlan = function (N) {
    noyau = N || noyau;
    if (!noyau || !noyau.feuille) return;
    const f = noyau.feuille({ titre: 'Le plan', large: true, contenu: (hote) => { const c = contenu(); if (hote && hote.appendChild) { hote.classList.add('mn-pl-hote'); hote.appendChild(c); } return c; } });
    /* en paysage, la recherche et les deux vues tiennent dans la ligne du titre : le téléphone garde la place pour les scènes */
    const tete = f && f.el && f.el.querySelector('.mn-tete'), barre = f && f.el && f.el.querySelector('.mn-pl-barre');
    if (tete && barre && f.el.clientWidth >= 560) { const h = document.createElement('div'); h.className = 'mn-pl mn-pl-entete'; h.appendChild(barre); tete.insertBefore(h, tete.lastElementChild); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
