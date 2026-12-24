/* Le refuge vivant — rf-interface.js (chargé en dernier)
   Ouverture : une seule créature (Nouk) dans le coin intime, sans bouton ni texte ; le toucher (rf-toucher.js) a un effet
   immédiat, et un appui immobile de deux secondes sur la créature ouvre un menu radial (Désert, Forêt ou Refuge, Carnet,
   Sa famille, Pelage, Réglages). Dans les villages : vues Village / Famille / Suivre, bauge, bouton « Regarde ! » et mode
   réalisateur, fiche d'une créature, cadran du jour et vitesse du temps.
   Boucle : pas fixe de 1/60 s pour la simulation (mouvement, esprit, société, culture), une image du moteur par trame.
   Aucune traduction de la langue nulle part : on écoute et on regarde.
   Modules voisins : rf-toucher.js (gestes, anneau d'appui, menu), rf-jouet.js (le fruit), rf-atelier.js (atelier de pelage).
*/
(function () {
  'use strict';
  const RF = window.RF;
  const { clamp } = RF.M;

  // ---------------------------------------------------------------- pictogrammes (trait 1,7 sur 24 × 24, dessin maison)
  const PICTOS = {
    maison: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
    soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    lune: '<path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/>',
    son: '<path d="M4 10v4h4l4 4V6l-4 4ZM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
    muet: '<path d="M4 10v4h4l4 4V6l-4 4Zm12 0 5 5m0-5-5 5"/>',
    pause: '<path d="M9 6v12m6-12v12"/>',
    lecture: '<path d="m9 6 9 6-9 6Z"/>',
    fermer: '<path d="m6 6 12 12m0-12L6 18"/>',
    plein: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    retour: '<path d="M19 12H5m5-5-5 5 5 5"/>',
    oeil: '<path d="M2 12Q12-2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    village: '<path d="M2 19h20M3 19c2-6 5-9 9-9s7 3 9 9"/><path d="M7.5 17a1.6 1.6 0 0 1 3.2 0ZM13.3 15a1.6 1.6 0 0 1 3.2 0Z"/>',
    dedans: '<path d="M3 5h18v15H3ZM3 8.5h4m10 0h4"/><path d="M6 16a3.2 2.6 0 0 1 6.4 0ZM13.5 12a2.6 2.2 0 0 1 5.2 0Z"/><circle cx="9.2" cy="15" r=".9"/><circle cx="16.1" cy="11" r=".8"/>',
    bauge: '<path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8Z"/><circle cx="8" cy="9.5" r="2"/><circle cx="12.5" cy="8.5" r="2.2"/><circle cx="16.5" cy="10" r="1.8"/>',
    carnet: '<path d="M12 6v14m0-14c-3-3-8-3-9-2v14c3-1 6-1 9 2 3-3 6-3 9-2V4c-1-1-6-1-9 2Z"/>',
    cle: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9m-3 0v3m-3-3v2"/>',
    tortue: '<path d="M3.5 16c0-4.5 3.8-8 8.5-8s8.5 3.5 8.5 8ZM7 16v2.5M17 16v2.5M20.5 14.5c1.2 0 2-.6 2-1.6M9 12l3 2 3-2"/>',
    boule: '<path d="M5 17c0-5.5 3-9.5 7-9.5s7 4 7 9.5c0 1.6-3 2.5-7 2.5s-7-.9-7-2.5Z"/><path d="M9 7.6 8 5.5m4 1.8V5m3 2.6 1-2.1"/>',
    lievre: '<path d="M8 17c0-5 2.6-8.5 6-8.5s6 3.5 6 8.5c0 1.5-2.6 2.3-6 2.3s-6-.8-6-2.3Z"/><path d="M2 10h4M1 14h5M2 18h4"/>',
    suivre: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    main: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v6m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v7c0 4-3 7-6.5 7S5 18 4 15l-1-3a1.5 1.5 0 0 1 2.6-1.4L8 13"/>',
    famille: '<circle cx="7" cy="13" r="4.5"/><circle cx="16.5" cy="10" r="5"/><circle cx="15" cy="18" r="2.6"/>',
    ecoute: '<path d="M7 9a5 5 0 1 1 8.6 3.5c-1.1 1.1-2 2-2 3.8A3.2 3.2 0 0 1 8 18"/><path d="M10 10a2 2 0 1 1 3.6 1.2M19 6a7 7 0 0 1 1 7"/>',
    fruit: '<path d="M12 7.5C9 5.6 4 7.4 4 12.5S7 20.5 9 20.5c1 0 2-.5 3-.5s2 .5 3 .5c2 0 5-3 5-8S15 5.6 12 7.5Z"/><path d="M12 7.5c0-2 1-3.5 3-4.5"/>',
    reveil: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 7v3M5 10.5l2 2m12-2-2 2"/>',
    plume: '<path d="M20 4C12 4 6 10 6 18l-2 2M6 18c6 0 12-4 14-14M9 15h5m-2.5-4h5"/>',
    chronique: '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5M9 9h7M9 13h7M9 17h4"/>',
    arbre: '<path d="M5 3c0 5 7 5 7 9M19 3c0 5-7 5-7 9M12 12c0 4-5 4-5 9M12 12c0 4 5 4 5 9"/><circle cx="12" cy="12" r="2.5"/>',
    coutume: '<circle cx="12" cy="5" r="1.8"/><circle cx="18" cy="9" r="1.8"/><circle cx="17" cy="16.5" r="1.8"/><circle cx="7" cy="16.5" r="1.8"/><circle cx="6" cy="9" r="1.8"/><path d="M12 10.5v3"/>',
    etoile: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/><path d="M19 3v3m-1.5-1.5h3"/>',
    fusion: '<circle cx="8.5" cy="12" r="5"/><circle cx="15.5" cy="12" r="5"/>',
    naissance: '<circle cx="10" cy="13.5" r="6.2"/><circle cx="18.8" cy="8.5" r="2.6"/>',
    festin: '<path d="M3 13h18c0 4.5-4 7-9 7s-9-2.5-9-7Z"/><path d="M7 9.5l.8-2M12 8V5m5 4.5-.8-2"/>',
    rite: '<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5Z"/>',
    farce: '<path d="M3 17l3-6 3 4 3-8 3 6 3-4 3 5"/>',
    amitie: '<circle cx="7.5" cy="14" r="4.5"/><circle cx="16.5" cy="14" r="4.5"/><path d="M8 6.5l1 2m7-2-1 2M12 5v2"/>',
    coeur: '<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z"/>',
    voyage: '<path d="M3 18c4 0 4-6 8-6s4-6 8-6M16 3l3 3-3 3"/>',
    pluie: '<path d="M7 15a4 4 0 1 1 1-7.9A5 5 0 0 1 17.5 8 3.5 3.5 0 0 1 17 15Z"/><path d="M8 18l-1 2m5-2-1 2m5-2-1 2"/>',
    vent: '<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7"/>',
    arcenciel: '<path d="M3 18a9 9 0 0 1 18 0M6 18a6 6 0 0 1 12 0M9 18a3 3 0 0 1 6 0"/>',
    regle: '<path d="M5 4h14v16H5ZM8 9l2 2 4-4M8 15h8"/>',
    badge: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6Z"/>',
    juvenile: '<circle cx="12" cy="15" r="4"/><path d="M4 20h16"/>',
    adulte: '<circle cx="12" cy="12.5" r="6.5"/><path d="M3 20h18"/>',
    ancien: '<circle cx="12" cy="12.5" r="6.5"/><path d="M3 20h18M5 8 3 6m16 2 2-2M12 4V1.5M8 5 7 3m9 2 1-2"/>',
    content: '<circle cx="12" cy="13" r="6"/><path d="M12 3v2M5 6l1.4 1.4M19 6l-1.4 1.4M3 13h2m14 0h2"/>',
    calme: '<path d="M3 11c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0"/>',
    dodo: '<path d="M18 15a7.5 7.5 0 0 1-9-9 7.5 7.5 0 1 0 9 9Z"/><path d="M15 3h4l-4 4h4"/>',
    joueur: '<path d="M3 20c2-9 4-9 6 0 1-5 3-5 4 0 1-2.5 2-2.5 3 0"/><circle cx="19" cy="7" r="3"/>',
    curieux: '<path d="M12 12a1 1 0 1 1 1 1 3 3 0 1 1-3-3 5 5 0 1 1 5 5 7 7 0 1 1-7-7"/>',
    affame: '<path d="M12 7.5C9 5.6 4 7.4 4 12.5S7 20.5 9 20.5c1 0 2-.5 3-.5s2 .5 3 .5c2 0 5-3 5-8S15 5.6 12 7.5Z" stroke-dasharray="2 2"/>',
    cueilleur: '<path d="M12 7.5C9 5.6 4 7.4 4 12.5S7 20.5 9 20.5c1 0 2-.5 3-.5s2 .5 3 .5c2 0 5-3 5-8S15 5.6 12 7.5Z"/><path d="M12 7.5c0-2 1-3.5 3-4.5"/>',
    guetteur: '<path d="M9 20V8a3 3 0 0 1 6 0v12ZM5 20h14M18 5l2-1M6 5 4 4"/>',
    creuseur: '<path d="M3 20h18M7 20a5 5 0 0 1 10 0M12 3v8m-3-3 3 3 3-3"/>',
    soigneur: '<path d="M12 20s-7-4-7-9a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 5-7 9-7 9Z"/><path d="M9.5 12.5h5M12 10v5"/>',
    conteur: '<path d="M4 11v2M8 8v8M12 5v14M16 8v8M20 11v2"/>',
    eclaireur: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5Z"/>',
    passeur: '<circle cx="7.5" cy="10" r="4.5"/><circle cx="17.5" cy="15.5" r="2.8"/><path d="M11.5 12l3 2"/>',
    danseur: '<path d="M4 18c4 0 2-12 8-12s4 12 8 12"/><path d="M9 21h6"/>',
    film: '<path d="M4 9h16v11H4ZM4 9l1.5-5H20l-1.5 5M9.5 4 8 9m6.5-5L13 9"/>',
    photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>',
    nid: '<path d="M3 14c0 4 4 6.5 9 6.5s9-2.5 9-6.5ZM3 14l3 2.2m15-2.2-3 2.2M9 17h6"/><path d="M8 14a4 4 0 0 1 8 0"/>',
    desert: '<path d="M2 18c4-3 7-3 10 0s6 3 10 0M5 14c3-4 6-4 9-1"/><circle cx="17" cy="6" r="2.2"/>',
    foret: '<path d="M12 21v-5M12 3l6 9h-3l4 4H5l4-4H6Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    moins: '<path d="M5 12h14"/>',
    ronde: '<circle cx="12" cy="12" r="7" stroke-dasharray="3 3"/><path d="M17 6.5l2-1.5-.4 2.5"/>',
    cercle: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/>',
    chant: '<path d="M4 12c2-3 4 3 6 0s4 3 6 0 3 2 4 0M6 7c1.5-2 3 2 4.5 0M12 18c1.5-2 3 2 4.5 0"/>',
    rebond: '<path d="M3 20c2-9 4-9 6 0 1-5 3-5 4 0 1-2.5 2-2.5 3 0"/><circle cx="19" cy="8" r="2.5"/>',
    galette: '<ellipse cx="12" cy="15" rx="8.5" ry="3.5"/><path d="M3 20h18"/>',
    colonne: '<path d="M9 20V7a3 3 0 0 1 6 0v13ZM5 20h14"/>',
    nuit: '<path d="M18 15a7.5 7.5 0 0 1-9-9 7.5 7.5 0 1 0 9 9Z"/><circle cx="18" cy="5" r=".6"/><circle cx="21" cy="9" r=".6"/>',
    salut: '<circle cx="8" cy="14" r="4"/><circle cx="16" cy="14" r="4"/><path d="M12 9V5m-2 1.5 2-2 2 2"/>',
    partage: '<circle cx="12" cy="8" r="3"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6M8 14l-3-3m11 3 3-3"/>',
    souvenir: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
    telecharger: '<path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/>',
    ouvrir: '<path d="M12 20V9m-4 4 4-4 4 4M5 4h14"/>',
    point: '<circle cx="12" cy="12" r="3"/>',
    curseurs: '<path d="M4 7h8m4 0h4M4 17h3m4 0h9M4 12h13m4 0h-1"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="17" r="2"/><circle cx="19" cy="12" r="2"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17v.1"/>',
  };
  function sprite() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'symboles'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = Object.entries(PICTOS).map(([n, d]) => `<symbol id="p-${n}" viewBox="0 0 24 24">${d}</symbol>`).join('');
    document.body.prepend(s);
  }

  // ---------------------------------------------------------------- petits outils DOM (partagés avec le carnet : RF.ui)
  const ui = (RF.ui = {});
  ui.picto = (nom, cls) => `<svg class="pi${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#p-${PICTOS[nom] ? nom : 'point'}"/></svg>`;
  ui.existe = (nom) => !!PICTOS[nom];
  ui.el = function (tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
      else if (k === 'class') e.className = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (html != null) e.innerHTML = html;
    return e;
  };
  ui.echapper = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Retrouve une créature, vivante ou fondue dans un fusionné (monde.anciens), pour son nom et sa robe.
  ui.trouver = function (id, monde) {
    monde = monde || RF.monde; if (!monde || !id) return null;
    const vivant = monde.creatures.find((c) => c.id === id) || (monde.anciens || []).find((a) => a.id === id);
    if (vivant) return vivant;
    const l = monde.lignee && monde.lignee[id]; // arbre tenu par rf-societe : { nom, couleurs: [root, mid, tip], devenu, ... }
    if (l) return { id, nom: l.nom, profil: { root: l.couleurs[0], mid: l.couleurs[1], tip: l.couleurs[2] }, fusion: l.fusion ? { membres: l.fusion } : null, stade: 'adulte' };
    return null;
  };
  ui.nom = (id, monde) => { const c = ui.trouver(id, monde); return c ? c.nom : (String(id).startsWith('ancetre') ? 'un ancêtre' : '…'); };
  ui.stylePastille = function (c) {
    const p = (c && c.profil) || {};
    return `--r:${p.root || '#6a4a30'};--m:${p.mid || '#b07a48'};--t:${p.tip || '#f1cf96'}`;
  };
  ui.pastille = function (c, cls, etiquette) {
    const fus = c && c.fusion ? ' fusion' : '';
    const petit = c && c.stade === 'juvenile' ? ' petit' : '';
    return `<span class="pastille${fus}${petit}${cls ? ' ' + cls : ''}" style="${ui.stylePastille(c)}"${etiquette ? ` title="${ui.echapper(etiquette)}"` : ''}></span>`;
  };

  // Retour sonore doux (si le module son n'en fournit pas) : une petite goutte sinusoïdale.
  let ctxAudio = null;
  ui.clic = function (genre) {
    if (!reglages().son) return;
    if (RF.son && !RF.son._bouchon && typeof RF.son.tic === 'function') {
      try { if (RF.son.actif && RF.son.actif()) { RF.son.tic({ ouvrir: 'ouvre', fermer: 'ferme', regarde: 'oui' }[genre] || 'tic'); return; } } catch (e) { /* rien */ }
    }
    try {
      ctxAudio = ctxAudio || new (window.AudioContext || window.webkitAudioContext)();
      const t = ctxAudio.currentTime, o = ctxAudio.createOscillator(), g = ctxAudio.createGain();
      const f = { ouvrir: 660, fermer: 440, regarde: 880 }[genre] || 560;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + .08);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
      o.connect(g).connect(ctxAudio.destination); o.start(t); o.stop(t + .18);
    } catch (e) { /* audio indisponible */ }
  };

  // ---------------------------------------------------------------- état de l'interface
  const S = {
    moteur: null, decor: null, vue: 'village', cible: null, selection: null, pause: false,
    moments: [], momentAffiche: null, realisateur: false, dernierChangement: 0,
    pointeurs: new Map(), caresse: null, acc: 0, derniereTrame: 0, erreurs: {}, ecoute: null,
    paroles: [], verrou: null,
  };
  RF.interface = S;
  const reglages = () => RF.etat.racine.reglages;
  const $ = (sel) => document.querySelector(sel);

  // ---------------------------------------------------------------- construction du DOM
  function construire() {
    sprite();
    const app = $('#rf-app');
    app.innerHTML = `
<canvas id="rf-scene" aria-label="Le refuge"></canvas>
<div id="rf-signes" class="ui"></div>
<div id="rf-repere" hidden></div>
<div id="rf-pause-voile" hidden>${ui.picto('pause')}</div>
<div id="rf-anneau" class="ui" hidden><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="fond" cx="32" cy="32" r="26"/><circle class="arc" cx="32" cy="32" r="26" stroke-dasharray="163.4" stroke-dashoffset="163.4"/></svg></div>
<div id="rf-menu" class="ui" hidden role="menu" aria-label="Menu de la créature"></div>

<button class="rond ui discret" id="rf-lune" aria-label="Passer à la nuit">${ui.picto('lune')}</button>

<div class="barre-haut ui" id="rf-haut" hidden>
  <button class="rond" id="rf-maison" aria-label="Retour au refuge">${ui.picto('maison')}</button>
  <button id="rf-cadran" aria-label="Le jour, et la vitesse du temps">
    <span class="astre"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="rgba(255,255,255,.08)"/><g id="rf-astre"></g></svg></span>
    <span id="rf-jour">1</span>
    <span class="vitesse" id="rf-vitesse">${ui.picto('boule')}</span>
  </button>
  <span class="espace"></span>
  <button class="rond" id="rf-plein" aria-label="Plein écran">${ui.picto('plein')}</button>
  <button class="rond" id="rf-son" aria-label="Le son">${ui.picto('son')}</button>
  <button class="rond" id="rf-pause" aria-label="Pause">${ui.picto('pause')}</button>
</div>

<div id="rf-suivi" class="ui" hidden><span class="pastille" id="rf-suivi-pastille"></span><span id="rf-suivi-nom"></span>
  <button class="rond" id="rf-suivi-fin" aria-label="Arrêter de suivre">${ui.picto('fermer')}</button></div>

<div id="rf-regarde" class="ui" hidden>
  <button id="rf-regarde-bouton" hidden aria-label="Regarde ce qui se passe"><span class="oeil">${ui.picto('oeil')}</span><span>Regarde !</span><span class="quoi" id="rf-regarde-quoi"></span></button>
  <button class="rond" id="rf-realisateur" aria-pressed="false" aria-label="La caméra se promène toute seule">${ui.picto('film')}</button>
</div>

<div id="rf-outils" class="ui" hidden>
  <button class="rond" id="rf-o-fruit" hidden aria-label="Déposer un fruit dans la bauge">${ui.picto('fruit')}</button>
  <button class="rond" id="rf-o-pluie" aria-label="Faire pleuvoir">${ui.picto('pluie')}</button>
  <button class="rond" id="rf-o-lucioles" hidden aria-label="Des lucioles">${ui.picto('etoile')}</button>
</div>
<div id="rf-fiche" class="ui" hidden role="dialog" aria-label="Une créature"></div>

<nav class="barre-bas ui" id="rf-bas" hidden>
  <button class="gros" id="rf-b-village" data-vue="village">${ui.picto('village')}<span class="etiquette">Village</span></button>
  <button class="gros" id="rf-b-bauge" data-vue="bauge"><svg id="rf-jarre" viewBox="0 0 24 24" aria-hidden="true">
     <defs><clipPath id="rf-jarre-creux"><path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8Z"/></clipPath></defs>
     <rect class="niveau" id="rf-jarre-niveau" x="2" y="8" width="20" height="13" fill="#c94f3d" clip-path="url(#rf-jarre-creux)" style="transform:scaleY(0)"/>
     <path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
     <g id="rf-jarre-fruits" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".0"><circle cx="8" cy="9.5" r="2"/><circle cx="12.5" cy="8.5" r="2.2"/><circle cx="16.5" cy="10" r="1.8"/></g>
   </svg><span class="etiquette">Bauge</span></button>
  <button class="gros" id="rf-b-carnet">${ui.picto('carnet')}<span class="etiquette">Carnet</span></button>
</nav>

<section id="rf-carnet" class="ui" hidden></section>
<section id="rf-reglages" class="ui" hidden></section>
<section id="rf-atelier" class="ui" hidden></section>
<div id="rf-voile" class="voile ui" hidden></div>
<div id="rf-attente" class="ui" hidden aria-label="Ça arrive…"><span class="attente-boule pastille"></span><span class="attente-ombre"></span></div>`;
    lierBoutons();
  }

  // ---------------------------------------------------------------- lieux : le refuge à l'ouverture, le désert et la forêt par le menu
  function allerA(v) {
    if (S.entree && !S.decor) return;
    if (RF.toucher) RF.toucher.annuler();
    fermerFiche(); fermerPanneaux();
    if (RF.monde) RF.etat.sauver();
    if (v === 'refuge') { entrer('refuge', 1); return; }
    choisirVillage(v);
  }
  function fermerPanneaux() {
    if (RF.carnet && RF.carnet.estOuvert()) RF.carnet.fermer();
    if (RF.atelier && RF.atelier.estOuvert()) RF.atelier.fermer();
    if (!$('#rf-reglages').hidden) fermerReglages();
    $('#rf-voile').hidden = true;
  }

  function choisirVillage(v) {
    const r = RF.etat.racine;
    if (r.mondes[v]) { entrer(v); return; }
    // nouveau village : combien d'habitants ? (24 au plus : le panorama se parcourt de côté)
    const amas = (n, k) => { let s = ''; const g = RF.PCG(n); for (let i = 0; i < k; i++) s += `<circle cx="${8 + g.suivant() * 48}" cy="${10 + g.suivant() * 28}" r="${3.2 + g.suivant() * 2}" fill="currentColor" opacity="${.55 + g.suivant() * .45}"/>`; return `<svg class="amas" viewBox="0 0 64 46" aria-hidden="true">${s}</svg>`; };
    avancer(v);
    const voile = $('#rf-voile');
    voile.innerHTML = `<div class="boite"><h2>${v === 'desert' ? 'Le désert' : 'La forêt'} : combien d'habitants ?</h2><div class="choix3">
<button class="gros" data-n="12">${amas(1, 5)}<span>12</span></button>
<button class="gros" data-n="18">${amas(2, 9)}<span>18</span></button>
<button class="gros" data-n="24">${amas(3, 13)}<span>24</span></button></div>
<p style="margin:14px 0 0"><button class="rond" id="rf-voile-fermer" aria-label="Retour">${ui.picto('retour')}</button></p></div>`;
    voile.hidden = false;
    voile.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { ui.clic('ouvrir'); voile.hidden = true; r.reglages.habitants = +b.dataset.n; entrer(v, +b.dataset.n); }));
    $('#rf-voile-fermer').addEventListener('click', () => { ui.clic('fermer'); voile.hidden = true; });
  }

  // ---------------------------------------------------------------- entrer dans un village
  function moteur(pretes) {
    if (S.moteur) return S.moteur;
    const canvas = $('#rf-scene');
    const opts = { canvas, THREE: window.THREE, qualite: reglages().qualite, mouvementReduit: reglages().mouvementReduit, pretes };
    try { S.moteur = RF.rendu.creer(opts); } catch (e) {
      console.error('[RF] moteur indisponible, maquette 2D :', e);
      const repli = canvas.cloneNode(); canvas.replaceWith(repli); opts.canvas = repli;
      S.moteur = RF.bouchons.rendu().creer(opts); RF.toucher.lier(repli);
    }
    return S.moteur;
  }

  // ---------------------------------------------------------------- entrer : tout se prépare par tranches, l'ancien lieu continue de vivre
  // Décors gardés : les trois lieux (10 Mo chacun au plus) ; revenir est immédiat. Un décor en route est dans `routes`.
  const gardes = {}, routes = {};
  const jeter = (d) => { try { if (RF.kit.oublierCartes) RF.kit.oublierCartes(d.racine); d.detruire && d.detruire(); } catch (e) { console.warn('[RF] décor quitté', e); } };
  function construireDecor(v, graine, o) {
    const repli = (e) => { console.error('[RF] décor « ' + v + ' » en erreur, décor de repli :', e); return RF.bouchons['decors.' + v]().creer(window.THREE, RF.kit, graine); };
    const fab = RF.decors[v] || RF.bouchons['decors.' + v]();
    let p; try { p = fab.creerG ? RF.parTranches(fab.creerG(window.THREE, RF.kit, graine), o) : Promise.resolve(fab.creer(window.THREE, RF.kit, graine)); } catch (e) { p = Promise.reject(e); }
    return p.catch(repli).then((d) => { if (d) d._graine = graine; return d; });
  }
  function garder(v, decor) {
    if (gardes[v] && gardes[v].decor !== decor) jeter(gardes[v].decor);
    gardes[v] = { graine: decor._graine, decor };
  }
  // Un village se prépare d'avance, au repos : son décor, ses programmes, ses maillages sur la carte. `presse` : on l'attend, tout de suite.
  const calme = () => !document.hidden && performance.now() - (S.dernierDoigt || 0) > 1500 && !S.entree;
  function route(v, graine, presse, vif) {
    let A = routes[v];
    if (A && graine != null && A.graine !== graine) { A.stop = true; if (A.fini) jeter(A.fini); A = null; }
    if (!A) {
      A = routes[v] = { v, neuf: graine == null, graine: graine != null ? graine : (Date.now() ^ (Math.random() * 1e9)) >>> 0, stop: false, presse: false, fini: null };
      const o = { vif, avance: (n) => { if (S.vers === v) noter(v, .6 * n / (n + (v === 'foret' ? 30000 : 8000))); }, reste: (k) => { if (S.vers === v) noter(v, .75 + .2 * (1 - k)); }, stop: () => A.stop, presse: () => A.presse, calme };
      A.decor = construireDecor(v, A.graine, o).then((d) => { A.fini = d; if (A.stop && d) { jeter(d); return undefined; } return d; });
      A.pret = A.decor.then((d) => (d && !vif && moteur().preparerDecor ? moteur().preparerDecor(d, null, false, o) : null));
    }
    if (presse) A.presse = true;
    return A;
  }
  // Pendant qu'on choisit le nombre d'habitants d'un village neuf, son décor avance déjà.
  const avancer = (v) => { const A = routes[v]; if (A && !A.neuf) { A.stop = true; if (A.fini) jeter(A.fini); delete routes[v]; } route(v, null, true); };
  // Au repos, les villages qu'on n'a pas encore vus, l'un après l'autre.
  let auRepos = null;
  // l'avancement vrai de ce qu'on attend, de 0 à 1 (window.VOYAGES_PREPARE = { scene, fait, total })
  const noter = (scene, fait) => { const P = window.VOYAGES_PREPARE; window.VOYAGES_PREPARE = { scene, fait: P && P.scene === scene ? Math.max(P.fait, fait) : fait, total: 1 }; };
  function preparerVoisins() {
    if (auRepos) return; const R = RF.etat.racine, v = ['desert', 'foret'].find((x) => !routes[x] && !gardes[x]);
    if (!v || !calme()) { if (v) setTimeout(preparerVoisins, 1500); return; }
    auRepos = route(v, R.mondes[v] ? R.mondes[v].graine : null).pret.catch((e) => console.warn('[RF] au repos', e)).then(() => { auRepos = null; setTimeout(preparerVoisins, 500); });
  }

  function entrer(v, habitants) {
    // une autre demande pendant l'attente remplace la première (la même : rien ; le lieu où l'on est : on y reste)
    if (S.entree) { if (S.decor && v !== S.vers) { S.suite = { v, habitants }; S.vers = v; attente(v, false); } return; }
    S.entree = RF.enEntree = true; S.vers = v; S.suite = null; window.VOYAGES_PREPARE = null; noter(v, 0);
    const att = $('#rf-attente'), premier = !S.decor;
    attente(v, premier);
    requestAnimationFrame(() => setTimeout(async () => {
      try { while (!(await preparerEntree(v, habitants, premier)) && S.suite) { ({ v, habitants } = S.suite); S.suite = null; noter(v, 0); if (RF.monde && v === RF.monde.village) break; } } catch (e) { console.error('[RF] entrée', e); }
      S.entree = RF.enEntree = false; S.vers = null; S.suite = null; for (const k in routes) routes[k].presse = false;
      requestAnimationFrame(() => { att.classList.add('part'); setTimeout(() => { if (!S.entree) att.hidden = true; }, 320); });
      if (premier) setTimeout(preparerVoisins, 4000);
    }, premier ? 30 : 0));
  }
  function attente(v, premier) {
    const att = $('#rf-attente'); att.hidden = false; att.classList.toggle('discrete', !premier); att.classList.remove('part');
    att.querySelector('.attente-boule').setAttribute('style', ui.stylePastille({ profil: v === 'desert' ? { root: '#6b3a1c', mid: '#c9844a', tip: '#f6d29a' } : v === 'foret' ? { root: '#3b2a1c', mid: '#7d5a3a', tip: '#c9a77c' } : { root: '#67331e', mid: '#b96734', tip: '#f7bf77' } }));
  }
  // rend vrai si l'on est entré, faux si une autre demande a pris la place
  async function preparerEntree(v, habitants, premier) {
    const R = RF.etat.racine;
    if (premier) {
      RF.etat.ouvrir(v, habitants);
      let pretes; if (RF.fourrure && RF.fourrure.preparer) { pretes = await RF.fourrure.preparer(); }
      const m = moteur(pretes); if (m.compiler) { RF.kit.init(window.THREE); m.compiler(RF.kit.modelesLP()); m.compilerPoil(0); }
    }
    for (const k in routes) routes[k].presse = k === v;
    const m = moteur(), A = routes[v] && routes[v].neuf && !R.mondes[v] ? routes[v] : null;
    const monde = R.mondes[v] || (R.mondes[v] = RF.etat.nouveauMonde(v, habitants || R.reglages.habitants, A ? A.graine : undefined));
    if (RF.langue && !RF.langue._bouchon) appeler(RF.langue, 'initialiser', monde);
    const g = gardes[v] && gardes[v].graine === monde.graine ? gardes[v] : null, r = g ? null : route(v, monde.graine, true, premier);
    const decor = g ? g.decor : await r.decor;
    if (S.suite || !decor) return false;
    noter(v, .6);
    RF.etat.placer(monde, decor);
    // un village neuf s'ouvre déjà vivant : quelques jours simulés d'avance (sans son ni évènement)
    if (v !== 'refuge' && !monde.chaudFait && RF.societe && !RF.societe._bouchon && typeof RF.societe.chaudG === 'function') {
      monde.chaudFait = true; const T = monde.temps, h = decor.heureDoree != null ? decor.heureDoree : RF.HEURE_DOREE; T.jour = Math.floor(T.jour) + h; T.heure = h; T.fige = null;
      try { await RF.parTranches(RF.societe.chaudG(monde, decor, 1), { vif: premier, presse: () => true }); } catch (e) { console.error('[RF] societe.chaud', e); }
    }
    Object.defineProperty(monde, '_calme', { value: calme, enumerable: false, configurable: true });
    if (m.preparerDecor) { noter(v, .75); if (r && !premier) await r.pret; if (S.suite) return false; if (premier || monde.creatures.some((c) => c && c.fusion)) await m.preparerDecor(decor, monde, premier); }
    if (S.suite) return false;
    delete routes[v];
    entrerVraiment(v, monde, decor); noter(v, 1);
    if (premier && m.compiler) setTimeout(() => { m.compiler(m.ondesACompiler(), null, true); m.compilerPoil(1, calme); m.compilerPoil(2, calme); }, 1500);   // la suite, au calme
    return true;
  }
  // Le changement de lieu lui-même : une seule image.
  function entrerVraiment(v, monde, decor) {
    if (RF.jouet) RF.jouet.arreter();
    RF.etat.ouvrir(v);
    // « jour doré » à l'ouverture, toujours ; dans le refuge l'heure ne bouge plus (la nuit se demande au bouton lune)
    monde.temps.vitesse = reglages().vitesse || 1;
    const m = moteur();
    S.decor = decor; S.acc = 0;
    RF.decor = S.decor;
    { const T = monde.temps, h = S.decor.heureDoree != null ? S.decor.heureDoree : RF.HEURE_DOREE; S.heureDoree = h; S.heureNuit = S.decor.heureNuit != null ? S.decor.heureNuit : .95;
      T.jour = Math.floor(T.jour) + h; T.heure = h; T.fige = v === 'refuge' ? h : null; }
    try { m.chargerDecor && m.chargerDecor(S.decor, monde); } catch (e) { console.error('[RF] chargerDecor', e); }
    garder(v, decor);
    if (v === 'refuge' && decor.remettreJouet) decor.remettreJouet();
    document.body.dataset.village = v;
    const refuge = v === 'refuge';
    // le refuge s'ouvre nu : une créature, aucun bouton (sauf la lune, discrète) ; les villages ont leurs barres
    $('#rf-haut').hidden = $('#rf-bas').hidden = $('#rf-regarde').hidden = refuge;
    $('#rf-lune').hidden = false; majLune();
    S.moments = []; majRegarde();
    S.selection = null; S.cible = null;
    changerVue(refuge ? 'refuge' : 'village');
    if (!refuge) recadrerSiVide();
    if (refuge && RF.jouet) RF.jouet.demarrer(S.decor, monde);
    ambiance();
    RF.etat.sauver();
    RF.emit('interface:entree', { village: v });
  }

  // ---------------------------------------------------------------- vues
  // Juste après l'entrée, les habitants se mettent en route : si la vue d'ensemble s'est vidée (et que personne ne l'a
  // encore touchée), on la recentre une fois sur eux.
  function recadrerSiVide() {
    const t0 = performance.now(), village = document.body.dataset.village;
    let change = t0 + 500;
    const voir = () => {
      // on ne touche à rien si le doigt, un bouton ou « Regarde ! » a pris la main depuis
      if (S.vue !== 'village' || document.body.dataset.village !== village || (S.dernierDoigt || 0) > t0 || S.dernierChangement > change) return;
      const m = RF.monde; if (!m || !S.moteur) return;
      if (visibles() < Math.min(2, m.creatures.length)) { changerVue('village'); change = performance.now() + 100; }
    };
    for (const t of [1500, 4000, 7000]) setTimeout(voir, t);
  }
  // Plus tard aussi (le soir, tout le monde rentre ; un festin les attire ailleurs) : quand la vue d'ensemble est vide depuis cinq secondes et que
  // personne n'a touché l'écran depuis vingt, la caméra glisse vers la partie habitée.
  function visibles() {
    const cv = $('#rf-scene'), m = RF.monde; if (!m || !S.moteur) return 0;
    return m.creatures.filter((c) => { if (c._absent) return false; const e = appeler(S.moteur, 'versEcran', { x: c.x, y: c.y + .2, z: c.z }); return e && e.visible && e.x > 0 && e.x < cv.clientWidth && e.y > 70 && e.y < cv.clientHeight - 90; }).length;
  }
  function veillerVue(t) {
    if (t - (S.veilleT || 0) < 1000) return; S.veilleT = t;
    // plus personne à suivre (partie en voyage) : quelques secondes sur place, puis le village
    if ((S.vue === 'suivre' || S.vue === 'famille') && S.cible && RF.monde && RF.monde.village !== 'refuge') { const c = RF.etat.creature(S.cible); if (c && !c._absent) S.perdue = 0; else if ((S.perdue = (S.perdue || 0) + 1) >= 5) { S.perdue = 0; changerVue('village'); return; } }
    if (S.vue !== 'village' || S.pause || S.realisateur || t - (S.dernierDoigt || 0) < 20000 || t - S.dernierChangement < 9000 || !$('#rf-reglages').hidden || visibles() >= 2) { S.vide = 0; return; }
    if ((S.vide = (S.vide || 0) + 1) >= 5) { S.vide = 0; changerVue('village'); }
  }
  S.veiller = veillerVue;   // essais en temps accéléré
  // Vue d'ensemble d'un village : si le cadrage composé par le décor montre peu de monde, on vise la partie habitée (le
  // groupe le plus fourni, logis compris), dans les bornes du panorama. La cible du décor reste le repli.
  function cadreHabite() {
    const m = RF.monde, cd = S.decor && S.decor.cameras && S.decor.cameras.village;
    if (!m || m.village === 'refuge' || !cd || !cd.cible) return null;
    const cv = $('#rf-scene'), aspect = cv && cv.clientHeight ? cv.clientWidth / cv.clientHeight : 1;
    const h = aspect < 1 ? cd.hauteur || 9 : cd.hauteurPaysage || cd.hauteur || 7;
    const angle = cd.angle || .52, cos = Math.cos(angle), sin = Math.sin(angle), z = cd.cible.z || 0;
    const gens = m.creatures.filter((c) => !c._absent).map((c) => ({ x: c.x, v: (c.y + .3) * cos - c.z * sin }));
    if (!gens.length) return null;
    const vu = (x, v) => gens.filter((g) => Math.abs(g.x - x) < h * aspect * .4 && Math.abs(g.v - v) < h * .32);
    const vCible = (cd.cible.y || 0) * cos - z * sin;
    let best = null, score = -1;
    for (const g of gens) {
      const groupe = vu(g.x, g.v);
      const s = groupe.length - Math.hypot(g.x - cd.cible.x, g.v - vCible) * .01;   // à égalité, au plus près du décor
      if (s > score) { score = s; best = groupe; }
    }
    if (vu(cd.cible.x, vCible).length >= Math.max(2, Math.ceil(best.length * .7))) return null;
    let x = best.reduce((a, g) => a + g.x, 0) / best.length, v = best.reduce((a, g) => a + g.v, 0) / best.length;
    const pan = cd.panorama || (S.decor.cameras && S.decor.cameras.panorama) || S.decor.bornes;
    if (pan && Number.isFinite(pan.x0)) x = clamp(x, pan.x0, pan.x1);
    const y = clamp((v + z * sin) / cos, .5, Math.max(cd.cible.y || 0, (pan && pan.v1) || 9));
    return { x, y, z };
  }
  function changerVue(nom, o) {
    o = o || {};
    if (nom === 'village' && !o.position) { const p = cadreHabite(); if (p) o = Object.assign({}, o, { position: p }); }
    S.vue = nom; S.cible = o.cible || null;
    try { S.moteur && S.moteur.vue && S.moteur.vue(nom, o); } catch (e) { console.error('[RF] vue', e); }
    for (const b of document.querySelectorAll('.barre-bas [data-vue]')) b.classList.toggle('actif', b.dataset.vue === nom);
    const suivi = (nom === 'suivre' || nom === 'famille') && S.cible ? RF.etat.creature(S.cible) : null;
    $('#rf-suivi').hidden = !suivi;
    if (suivi) { $('#rf-suivi-nom').textContent = suivi.nom; $('#rf-suivi-pastille').setAttribute('style', ui.stylePastille(suivi)); $('#rf-suivi-pastille').className = 'pastille' + (suivi.fusion ? ' fusion' : ''); }
    if (nom !== 'suivre' && S.ecoute) { S.ecoute = null; appeler(RF.voix, 'ecouter', null); }
    if (nom === 'suivre' && S.ecoute && S.ecoute !== S.cible) S.ecoute = null;
    S.dernierChangement = performance.now();
    ambiance();
  }
  // Le son du lieu (rf-son) : ambiance environ dix fois par seconde, et l'oreille posée là où regarde la caméra.
  const RAYONS = { village: 16, coupe: 9, famille: 3, suivre: 3, bauge: 5, refuge: 4 };
  function nuitDe(h) { return clamp(Math.max((.24 - h) / .06, (h - .8) / .08, 0)) * (h > .5 ? 1 : 1); }
  function ambiance() {
    const m = RF.monde; if (!m || !RF.son || RF.son._bouchon) return;
    const met = m.meteo, pluie = met && met.type === 'pluie' && m.temps.t >= (met.debut || 0) ? 1 : 0;
    const vent = met && met.type === 'vent' && m.temps.t >= (met.debut || 0) ? 1 : (m.village === 'desert' ? .55 : .35);
    const dedans = S.vue === 'famille' ? 1 : S.vue === 'coupe' ? .5 : 0;
    appeler(RF.son, 'ambiance', { village: m.village, nuit: nuitDe(m.temps.heure), vent, pluie, dedans, ruisseau: m.village === 'foret' ? 1 : 0 });
    let e = S.moteur && S.moteur.ecoute ? appeler(S.moteur, 'ecoute') : null;
    if (!e) {
      const c = S.cible && RF.etat.creature(S.cible);
      const p = c || (S.vue === 'bauge' && S.decor && S.decor.bauge && S.decor.bauge.centre) || { x: 0, z: 0 };
      e = { x: p.x, z: p.z, rayon: S.ecoute ? 1.6 : RAYONS[S.vue] || 10 };
    }
    e.mode = S.vue === 'bauge' ? 'village' : S.vue;
    appeler(RF.son, 'ecouteur', e);
  }
  const estNuit = (m) => m.temps.heure > .86 || m.temps.heure < .22;
  function appeler(mod, fn, ...args) { if (mod && typeof mod[fn] === 'function') { try { return mod[fn](...args); } catch (e) { console.error('[RF] ' + fn, e); } } return undefined; }

  // ---------------------------------------------------------------- boutons
  function lierBoutons() {
    $('#rf-maison').addEventListener('click', () => { ui.clic('fermer'); allerA('refuge'); });
    $('#rf-lune').addEventListener('click', () => { ui.clic(); basculerNuit(); });
    $('#rf-cadran').addEventListener('click', () => {
      ui.clic(); const r = reglages(); const suite = { 1: 3, 3: .5, .5: 1 };
      r.vitesse = suite[r.vitesse] || 1; if (RF.monde) RF.monde.temps.vitesse = r.vitesse; majCadran(true);
    });
    $('#rf-son').addEventListener('click', () => {
      const r = reglages(); r.son = !r.son;
      if (RF.son && typeof RF.son.activer === 'function') { audioDemarre = r.son; try { RF.son.activer(r.son); } catch (e) { /* rien */ } }
      majSon(); RF.etat.sauver();
    });
    $('#rf-pause').addEventListener('click', () => { ui.clic(); basculerPause(); });
    $('#rf-b-village').addEventListener('click', () => { ui.clic(); fermerFiche(); changerVue('village'); });
    $('#rf-b-bauge').addEventListener('click', () => { ui.clic(); fermerFiche(); changerVue('bauge', { position: S.decor && S.decor.bauge && S.decor.bauge.centre }); });
    $('#rf-b-carnet').addEventListener('click', () => { ui.clic('ouvrir'); fermerFiche(); if (RF.carnet) RF.carnet.ouvrir(); });
    $('#rf-suivi').addEventListener('click', (e) => { if (e.target.closest('#rf-suivi-fin')) return; if (S.cible) { ui.clic(); selectionner(S.cible); } });
    $('#rf-suivi-fin').addEventListener('click', () => { ui.clic('fermer'); changerVue(RF.monde && RF.monde.village === 'refuge' ? 'refuge' : 'village'); });
    $('#rf-regarde-bouton').addEventListener('click', () => { ui.clic('regarde'); const mo = S.momentAffiche; if (mo) allerVoir(mo); });
    const outil = (id, type, picto) => $(id).addEventListener('click', (e) => {
      ui.clic(); demarrerAudio();
      const b = e.currentTarget; if (b.disabled) return;
      appeler(RF.societe, 'action', RF.monde, S.decor, type, {});
      RF.emit('enfant:' + type, {});
      const r = b.getBoundingClientRect(); onde(r.left + r.width / 2, r.top + r.height / 2);
      if (type !== 'fruit-bauge') { b.disabled = true; b.style.opacity = '.4'; setTimeout(() => { b.disabled = false; b.style.opacity = ''; }, type === 'pluie' ? 60000 : 15000); }
    });
    outil('#rf-o-fruit', 'fruit-bauge'); outil('#rf-o-pluie', 'pluie'); outil('#rf-o-lucioles', 'lucioles');
    $('#rf-realisateur').addEventListener('click', () => { ui.clic(); basculerRealisateur(!S.realisateur); });
    RF.toucher.lier($('#rf-scene'));
    for (const n of ['pointerdown', 'pointermove', 'pointerup']) $('#rf-scene').addEventListener(n, (e) => { if (n !== 'pointermove' || e.buttons) S.dernierDoigt = performance.now(); }, { passive: true });
    window.addEventListener('resize', () => appeler(S.moteur, 'redimensionner'));
    window.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'p' || e.key === 'P') photo();
      else if (e.key === ' ' && RF.monde) { e.preventDefault(); basculerPause(); }
      else if (e.key === 'Escape') { if (RF.toucher.fermerMenu()) return; if (!$('#rf-reglages').hidden) fermerReglages(); else if (RF.carnet && RF.carnet.estOuvert()) RF.carnet.fermer(); else fermerFiche(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) RF.etat.sauver(); });
    window.addEventListener('pagehide', () => RF.etat.sauver());
    brancherSocle();
  }
  // Socle commun : écran gardé allumé, plein écran, interface qui s'efface, retour d'Android.
  function brancherSocle() {
    const SO = window.SOCLE; if (!SO) return;
    majVeille();
    SO.plein.bouton($('#rf-plein'));
    SO.effacer({ cible: document.body, classe: 'repos', delai: 25, garder: () => !!(RF.monde && S.pause) || !$('#rf-reglages').hidden || !$('#rf-atelier').hidden || !$('#rf-fiche').hidden || RF.toucher.menuOuvert() || (RF.carnet && RF.carnet.estOuvert()) });
    SO.retour.ajouter(() => {
      if (RF.toucher.fermerMenu()) return true;
      if (!$('#rf-voile').hidden) { $('#rf-voile').hidden = true; return true; }
      if (RF.atelier && RF.atelier.estOuvert()) { RF.atelier.fermer(); return true; }
      if (!$('#rf-reglages').hidden) { fermerReglages(); return true; }
      if (RF.carnet && RF.carnet.estOuvert()) { RF.carnet.fermer(); return true; }
      if (!$('#rf-fiche').hidden) { fermerFiche(); return true; }
      if (RF.monde && RF.monde.village !== 'refuge') { allerA('refuge'); return true; }
      return false;   // dans le refuge : on quitte
    });
  }
  function basculerPause(v) {
    S.pause = v === undefined ? !S.pause : v;
    $('#rf-pause').innerHTML = ui.picto(S.pause ? 'lecture' : 'pause');
    $('#rf-pause').setAttribute('aria-label', S.pause ? 'Reprendre' : 'Pause');
    $('#rf-pause-voile').hidden = !S.pause;
    appeler(RF.son, 'pause', S.pause);
    RF.emit('interface:pause', { pause: S.pause });
  }
  function majSon() { const on = reglages().son; $('#rf-son').innerHTML = ui.picto(on ? 'son' : 'muet'); $('#rf-son').setAttribute('aria-label', on ? 'Couper le son' : 'Remettre le son'); }
  let audioDemarre = false;
  function demarrerAudio() {
    if (audioDemarre || !reglages().son) return;
    audioDemarre = true;
    if (RF.son && typeof RF.son.activer === 'function') { try { RF.son.activer(true); } catch (e) { /* rien */ } }
    else appeler(RF.son, 'demarrer');
  }

  // ---------------------------------------------------------------- toucher la scène : voir rf-toucher.js
  function onde(x, y) { const o = ui.el('div', { class: 'onde', style: `left:${x}px;top:${y}px` }); $('#rf-signes').appendChild(o); setTimeout(() => o.remove(), 900); }
  function vibrer(ms) { if (reglages().mouvementReduit) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* ignoré */ } }
  // La lune : le refuge passe à la nuit (et revient au jour doré) ; dans un village, le temps saute à la nuit ou au matin.
  function majLune() {
    const m = RF.monde, b = $('#rf-lune'); if (!b) return;
    const nuit = !!m && estNuit(m);
    b.innerHTML = ui.picto(nuit ? 'soleil' : 'lune');
    b.setAttribute('aria-label', nuit ? 'Revenir au jour' : 'Passer à la nuit');
    b.hidden = !m || m.village !== 'refuge';
  }
  function basculerNuit() {
    const m = RF.monde; if (!m) return;
    const T = m.temps, nuit = estNuit(m), h = nuit ? (S.heureDoree != null ? S.heureDoree : RF.HEURE_DOREE) : (S.heureNuit != null ? S.heureNuit : .95);
    const j = Math.floor(T.jour);
    T.jour = (nuit && T.heure > .5 ? j + 1 : j) + h; T.heure = h;
    if (m.village === 'refuge') T.fige = h;
    RF.emit(nuit ? 'temps:aube' : 'temps:nuit', { jour: Math.floor(T.jour) });
    majLune(); majCadran(true); ambiance();
  }
  function majVeille() {
    const SO = window.SOCLE; if (!SO || !SO.veille) return;
    if (reglages().ecranAllume !== false) SO.veille.garder(); else SO.veille.liberer();
  }
  RF.ui.onde = onde; RF.ui.vibrer = vibrer; RF.ui.audio = () => demarrerAudio();
  RF.ui.basculerNuit = basculerNuit;

  // ---------------------------------------------------------------- gestes envers une créature
  function geste(c, nom) {
    appeler(RF.esprit, 'toucher', c, nom, {});
    RF.emit('enfant:' + nom, { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z } });
    const e = S.moteur && appeler(S.moteur, 'versEcran', { x: c.x, y: c.y + .4 * c.taille, z: c.z });
    if (e && e.visible) onde(e.x, e.y);
  }
  function donnerFruit(c, depuis) {
    const e = S.moteur && appeler(S.moteur, 'versEcran', { x: c.x, y: c.y + .3 * c.taille, z: c.z });
    if (depuis && e && e.visible && !reglages().mouvementReduit) {
      const r = depuis.getBoundingClientRect();
      const f = ui.el('div', { class: 'ui', style: `position:absolute;left:${r.left + r.width / 2 - 18}px;top:${r.top + r.height / 2 - 18}px;width:36px;height:36px;color:#e2574a;z-index:15;transition:transform .6s cubic-bezier(.3,.7,.4,1),opacity .6s;pointer-events:none` }, ui.picto('fruit'));
      document.body.appendChild(f);
      requestAnimationFrame(() => { f.style.transform = `translate(${e.x - r.left - r.width / 2}px,${e.y - r.top - r.height / 2}px) scale(.6)`; f.style.opacity = '.2'; });
      setTimeout(() => { f.remove(); geste(c, 'fruit'); }, 620);
    } else geste(c, 'fruit');
  }

  // ---------------------------------------------------------------- fiche d'une créature
  const SPECIALITES = { cueilleur: 'Cueilleur', guetteur: 'Guetteur', creuseur: 'Creuseur', soigneur: 'Soigneur', conteur: 'Conteur', eclaireur: 'Éclaireur', passeur: 'Passeur', danseur: 'Danseur' };
  function humeurDe(c) {
    if (c.dort) return ['dodo', 'Endormi'];
    const h = c.humeur || {}, b = c.besoins || {};
    if ((b.nourriture || 1) < .25) return ['affame', 'Affamé'];
    if (h.plaisir > .7 && h.eveil > .6) return ['joueur', 'Enjoué'];
    if (h.plaisir > .6) return ['content', 'Satisfait'];
    if (h.eveil < .3) return ['calme', 'Paisible'];
    return ['curieux', 'Attentif'];
  }
  function stadeDe(c) {
    if (c.stade === 'juvenile') return ['juvenile', 'Jeune'];
    if (c.stade === 'ancien') return ['ancien', 'Ancien'];
    return ['adulte', 'Adulte'];
  }
  function liensDe(c) {
    const m = RF.monde, l = [];
    if (c.parent) { const p = ui.trouver(c.parent); if (p) l.push([p, 'naissance', 'parent']); }
    if (c.fusion) for (const id of c.fusion.membres) { const a = ui.trouver(id); if (a) l.push([a, 'fusion', 'avant']); }
    for (const x of m.creatures) if (x.parent === c.id) l.push([x, 'juvenile', 'petit']);
    if (c.parent) for (const x of m.creatures) if (x.parent === c.parent && x.id !== c.id) l.push([x, 'famille', 'frere']);
    const soc = RF.societe && !RF.societe._bouchon && typeof RF.societe.relations === 'function' ? appeler(RF.societe, 'relations', m, c) : null;
    if (Array.isArray(soc)) {
      const MARQUE = { amour: 'coeur', ami: 'amitie', 'copain-de-jeu': 'joueur', maitre: 'passeur', eleve: 'passeur', 'frere-soeur': 'famille', parent: 'naissance', petit: 'juvenile', 'rival-de-jeu': 'rebond' };
      for (const r of soc.slice().sort((a, b) => (b.force || 0) - (a.force || 0))) {
        if (l.some(([y]) => y.id === r.id)) continue;
        const x = RF.etat.creature(r.id); if (!x) continue;
        const e = (r.etiquettes || []).find((k) => MARQUE[k]); if (!e) continue;
        l.push([x, MARQUE[e], e]);
        if (l.length > 10) break;
      }
      return l;
    }
    const rel = c.relations || {};
    const autres = Object.entries(rel).map(([id, r]) => [id, typeof r === 'number' ? { amitie: r } : (r || {})])
      .filter(([id]) => !l.some(([y]) => y.id === id))
      .sort((a, b) => ((b[1].amour || 0) * 2 + (b[1].amitie || 0)) - ((a[1].amour || 0) * 2 + (a[1].amitie || 0)));
    for (const [id, r] of autres) {
      const x = RF.etat.creature(id); if (!x) continue;
      if ((r.amour || 0) > .5) l.push([x, 'coeur', 'amour']);
      else if ((r.amitie || 0) > .45) l.push([x, 'amitie', 'ami']);
      if (l.length > 10) break;
    }
    return l;
  }
  function selectionner(id) {
    S.selection = id;
    if (RF.monde) RF.monde.selection = id;
    appeler(S.moteur, 'selectionner', id);
    const c = RF.etat.creature(id); if (!c) return fermerFiche();
    const f = $('#rf-fiche');
    const [ps, ls] = stadeDe(c), [ph, lh] = humeurDe(c);
    const sp = c.specialite && SPECIALITES[c.specialite] ? [c.specialite, SPECIALITES[c.specialite]] : ['badge', '…'];
    const liens = liensDe(c);
    f.innerHTML = `<div class="fiche-tete">${ui.pastille(c)}<h2>${ui.echapper(c.nom)}</h2>
  <button class="rond" id="rf-fiche-fermer" aria-label="Fermer">${ui.picto('fermer')}</button></div>
${(() => { const it = RF.esprit && !RF.esprit._bouchon ? appeler(RF.esprit, 'intention', c) : null; return it && it.libelle ? `<p class="fiche-pense">${ui.echapper(it.libelle)}</p>` : ''; })()}
<div class="fiche-signes"><span class="signe">${ui.picto(ps)}${ls}</span><span class="signe" id="rf-fiche-humeur">${ui.picto(ph)}${lh}</span><span class="signe">${ui.picto(sp[0])}${sp[1]}</span></div>
${liens.length ? `<div class="fiche-liens">${liens.map(([x, marque]) => `<button class="lien" data-id="${x.id}" aria-label="${ui.echapper(x.nom)}">${ui.pastille(x)}<span class="marque">${ui.picto(marque)}</span>${ui.echapper(x.nom)}</button>`).join('')}</div>` : ''}
<div class="fiche-actions">
  <button class="gros" data-a="fruit">${ui.picto('fruit')}<span class="etiquette">Offrir un fruit</span></button>
  <button class="gros" data-a="${c.dort ? 'reveil' : 'chatouille'}" id="rf-fiche-reveil">${ui.picto(c.dort ? 'reveil' : 'plume')}<span class="etiquette">${c.dort ? 'Réveiller' : 'Chatouiller'}</span></button>
  <button class="gros" data-a="ecoute">${ui.picto('ecoute')}<span class="etiquette">Écouter</span></button>
  <button class="gros" data-a="famille">${ui.picto('famille')}<span class="etiquette">Sa famille</span></button>
  <button class="gros" data-a="pelage">${ui.picto('plume')}<span class="etiquette">Pelage</span></button>
</div>`;
    f.hidden = false;
    $('#rf-fiche-fermer').addEventListener('click', () => { ui.clic('fermer'); fermerFiche(); });
    f.querySelectorAll('.lien').forEach((b) => b.addEventListener('click', () => {
      ui.clic(); const x = RF.etat.creature(b.dataset.id);
      if (x) { selectionner(x.id); if (S.vue === 'suivre') changerVue('suivre', { cible: x.id }); }
    }));
    f.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => action(b.dataset.a, b)));
    f._dort = c.dort;
  }
  function action(a, bouton) {
    const c = RF.etat.creature(S.selection); if (!c) return fermerFiche();
    ui.clic();
    if (a === 'pelage') { replierFiche(); if (RF.atelier) RF.atelier.ouvrir(c); }
    else if (a === 'fruit') donnerFruit(c, bouton);
    else if (a === 'reveil' || a === 'chatouille') { geste(c, a); if (a === 'reveil') { c.dort = false; setTimeout(() => S.selection === c.id && selectionner(c.id), 300); } }
    else if (a === 'ecoute') { S.ecoute = c.id; changerVue('suivre', { cible: c.id, pres: true }); S.ecoute = c.id; appeler(RF.voix, 'ecouter', c.id); replierFiche(); }
    else if (a === 'famille') { famille(c.id); replierFiche(); }
  }
  function famille(id) {
    const c = RF.etat.creature(id); if (!c) return;
    const fam = RF.monde.familles.find((f) => f.id === c.famille);
    const cel = fam && S.decor && S.decor.cellules ? S.decor.cellules[fam.cellule % Math.max(1, S.decor.cellules.length)] : null;
    changerVue(RF.monde.village === 'refuge' ? 'refuge' : 'famille', { cible: c.id, cellule: cel ? cel.id : null, position: cel ? (cel.centre || cel.entree) : null });
  }
  function suivre(id) { fermerFiche(); changerVue('suivre', { cible: id, pres: true }); }
  // La fiche se replie quand on suit : il reste la pastille du haut (toucher = rouvrir la fiche).
  function replierFiche() { const f = $('#rf-fiche'); if (f) f.hidden = true; }
  function fermerFiche() { S.selection = null; if (RF.monde) RF.monde.selection = null; if (S.moteur && S.moteur.selectionner) appeler(S.moteur, 'selectionner', null); const f = $('#rf-fiche'); if (f) f.hidden = true; const r = $('#rf-repere'); if (r) r.hidden = true; }

  // ---------------------------------------------------------------- « Regarde ! » et réalisateur
  const MOMENTS = { 'bauge:pleine': 'festin', 'festin:debut': 'festin', 'fusion:debut': 'fusion', fusion: 'fusion', naissance: 'naissance', rite: 'rite', decouverte: 'etoile', farce: 'farce', 'voyage:arrivee': 'voyage', 'voyage:depart': 'voyage', amour: 'coeur', 'coutume:change': 'coutume', meteo: 'pluie', reconciliation: 'amitie' };
  function surEvenement(e) {
    // la créature suivie vient de fusionner : la caméra continue avec celle qu'elle est devenue
    if (e.type === 'fusion' && e.resultat && (S.vue === 'suivre' || S.vue === 'famille') && (e.acteurs || []).includes(S.cible)) changerVue(S.vue, { cible: e.resultat });
    if (e.type === 'parole') { paroles(e); return; }
    if (!(e.type in MOMENTS) && !e.fort) return;
    if (!RF.monde || RF.monde.village === 'refuge' && !e.fort) return;
    const picto = e.type === 'meteo' ? ({ vent: 'vent', arcenciel: 'arcenciel', soleil: 'soleil' }[e.genre] || 'pluie') : (MOMENTS[e.type] || 'oeil');
    const mo = { type: e.type, picto, lieu: e.lieu || null, acteurs: e.acteurs || [], petits: e.petits || [], resultat: e.resultat, quand: performance.now() };
    S.moments = S.moments.filter((x) => mo.quand - x.quand < 30000).slice(-5);
    S.moments.push(mo);
    majRegarde();
    if (S.realisateur && performance.now() - S.dernierChangement > 6000) allerVoir(mo);
  }
  function majRegarde() {
    const t = performance.now();
    S.moments = S.moments.filter((x) => t - x.quand < 25000);
    const mo = S.moments[S.moments.length - 1] || null;
    S.momentAffiche = mo;
    const b = $('#rf-regarde-bouton');
    if (!b) return;
    if (!mo) { b.hidden = true; return; }
    b.hidden = false;
    $('#rf-regarde-quoi').innerHTML = ui.picto(mo.picto);
  }
  function allerVoir(mo) {
    S.moments = S.moments.filter((x) => x !== mo); majRegarde();
    fermerFiche();
    const id = (mo.type === 'naissance' && mo.petits[0]) || mo.resultat || mo.acteurs.find((i) => RF.etat.creature(i));
    if (/festin|bauge/.test(mo.type)) changerVue('bauge', { position: S.decor && S.decor.bauge && S.decor.bauge.centre });
    else if (id && RF.etat.creature(id)) changerVue(mo.type === 'naissance' ? 'famille' : 'suivre', { cible: id, position: mo.lieu });
    else if (mo.lieu) changerVue('suivre', { position: mo.lieu });
    else changerVue('village');
  }
  function basculerRealisateur(v) {
    S.realisateur = v; reglages().realisateur = v;
    $('#rf-realisateur').setAttribute('aria-pressed', v ? 'true' : 'false');
    if (v) { S.dernierChangement = 0; try { navigator.wakeLock && navigator.wakeLock.request('screen').then((l) => (S.verrou = l)).catch(() => {}); } catch (e) { /* rien */ } }
    else if (S.verrou) { try { S.verrou.release(); } catch (e) { /* rien */ } S.verrou = null; }
  }
  function realisateur() {
    if (!S.realisateur || !RF.monde || S.pointeurs.size) return;
    const t = performance.now();
    if (S.momentAffiche && t - S.dernierChangement > 8000) { allerVoir(S.momentAffiche); return; }
    if (t - S.dernierChangement < 22000) return;
    const m = RF.monde, g = Math.random();
    const eveilles = m.creatures.filter((c) => !c.dort && !c._absent);
    if (m.village === 'refuge') { changerVue(g < .5 ? 'refuge' : 'suivre', { cible: (eveilles[0] || m.creatures[0] || {}).id }); return; }
    if (g < .55 && eveilles.length) changerVue('suivre', { cible: eveilles[Math.floor(Math.random() * eveilles.length)].id });
    else if (g < .8) changerVue('coupe');
    else changerVue('village');
  }

  // Petits points « il parle » au-dessus de celui qui parle (aucun mot, aucune traduction).
  function paroles(e) {
    const id = e.acteurs && e.acteurs[0]; if (!id) return;
    const el = ui.el('div', { class: 'parle' }, '<i></i><i></i><i></i>');
    $('#rf-signes').appendChild(el);
    const dur = 600 + Math.min(2400, ((e.enonce && e.enonce.sons && e.enonce.sons.length) || 2) * 380);
    S.paroles.push({ id, el, fin: performance.now() + dur });
  }
  function majParoles() {
    const t = performance.now();
    S.paroles = S.paroles.filter((p) => {
      const c = RF.etat.creature(p.id);
      if (t > p.fin || !c || !S.moteur) { p.el.remove(); return false; }
      const e = appeler(S.moteur, 'versEcran', { x: c.x, y: c.y + .65 * c.taille, z: c.z });
      if (!e || !e.visible) { p.el.style.display = 'none'; return true; }
      p.el.style.display = ''; p.el.style.left = e.x + 'px'; p.el.style.top = e.y + 'px';
      return true;
    });
  }

  // ---------------------------------------------------------------- cadran, bauge, repère
  let cadranDernier = '';
  function majCadran(force) {
    const m = RF.monde; if (!m) return;
    const h = m.temps.heure, nuit = estNuit(m);
    const cle = Math.floor(m.temps.jour) + ':' + Math.round(h * 48) + ':' + reglages().vitesse;
    if (!force && cle === cadranDernier) return;
    cadranDernier = cle;
    $('#rf-jour').textContent = Math.floor(m.temps.jour);
    const a = (h - .25) * Math.PI * 2; // midi en haut
    const x = 20 + Math.cos(a - Math.PI / 2 - Math.PI / 2) * 11, y = 20 + Math.sin(a - Math.PI / 2 - Math.PI / 2) * 11;
    $('#rf-astre').innerHTML = nuit
      ? `<circle cx="${40 - x}" cy="${40 - y}" r="6.5" fill="#f4f0dc"/><circle cx="${40 - x + 2.6}" cy="${40 - y - 1.6}" r="5.6" fill="rgba(25,30,50,.95)"/>`
      : `<circle cx="${x}" cy="${y}" r="7" fill="#ffd36a"/><circle cx="${x}" cy="${y}" r="10" fill="none" stroke="#ffd36a" stroke-opacity=".35" stroke-width="2"/>`;
    $('#rf-vitesse').innerHTML = ui.picto({ .5: 'tortue', 1: 'boule', 3: 'lievre' }[reglages().vitesse] || 'boule');
  }
  let outilsDernier = '';
  function majOutils() {
    const m = RF.monde; if (!m) return;
    const village = m.village !== 'refuge', fiche = !$('#rf-fiche').hidden;
    const cle = [village, fiche, S.vue, estNuit(m)].join();
    if (cle === outilsDernier) return; outilsDernier = cle;
    $('#rf-outils').hidden = !village || fiche;
    $('#rf-o-fruit').hidden = S.vue !== 'bauge';
    $('#rf-o-lucioles').hidden = !estNuit(m);
  }
  let baugeDernier = -1;
  function majBauge() {
    const m = RF.monde; if (!m || m.village === 'refuge') return;
    const k = clamp(m.bauge.fruits / Math.max(1, m.bauge.capacite));
    const q = Math.round(k * 40);
    if (q === baugeDernier) return; baugeDernier = q;
    $('#rf-jarre-niveau').style.transform = `scaleY(${(.15 + .85 * k) * (k > 0 ? 1 : 0)})`;
    $('#rf-jarre-fruits').setAttribute('opacity', k >= 1 ? '1' : '0');
    $('#rf-b-bauge').setAttribute('aria-label', 'La bauge');
  }
  function majRepere() {
    const r = $('#rf-repere');
    const c = S.selection && RF.etat.creature(S.selection);
    if (!c || !S.moteur || S.vue === 'suivre') { r.hidden = true; return; }
    const e = appeler(S.moteur, 'versEcran', { x: c.x, y: c.y + .25 * c.taille, z: c.z });
    if (!e || !e.visible) { r.hidden = true; return; }
    r.hidden = false; r.style.left = e.x + 'px'; r.style.top = e.y + 'px';
    const fiche = $('#rf-fiche');
    if (!fiche.hidden && fiche._dort !== c.dort) selectionner(c.id);
  }

  // ---------------------------------------------------------------- photo
  function photo() {
    document.body.classList.add('photo');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      let url = null;
      const hd = !!reglages().photoHD; try { url = S.moteur && S.moteur.photo ? S.moteur.photo(hd ? { hd: true } : undefined) : $('#rf-scene').toDataURL('image/png'); } catch (e) { url = null; }
      document.body.classList.remove('photo');
      if (!url) return;
      if (window.SOCLE && SOCLE.exporter) { SOCLE.exporter(url, 'refuge-vivant-' + Date.now() + (hd ? '.jpg' : '.png'), hd ? 'image/jpeg' : 'image/png'); return; }
      const a = ui.el('a', { href: url, download: 'refuge-vivant-' + Date.now() + (hd ? '.jpg' : '.png') }); document.body.appendChild(a); a.click(); a.remove();
    }));
  }
  ui.photo = photo;

  // ---------------------------------------------------------------- boucle
  const PAS = 1 / 60;
  let compteurSauvegarde = 0;
  function pasSimulation(m, dt) {
    const T = m.temps;
    const avant = T.heure;
    // convention commune avec rf-societe : jour fractionnaire (1,5 = midi du premier jour), heure = partie décimale
    const jAvant = Math.floor(T.jour);
    T.t += dt;
    if (T.fige != null) T.heure = T.fige;       // le refuge reste au jour doré (ou à la nuit demandée au bouton lune)
    else {
      T.jour += dt / RF.JOUR_SECONDES;
      T.heure = ((T.jour % 1) + 1) % 1;
      if (Math.floor(T.jour) > jAvant) RF.emit('temps:jour', { jour: Math.floor(T.jour) });
      for (const [seuil, nom] of [[.25, 'temps:aube'], [.78, 'temps:soir'], [.88, 'temps:nuit']]) if (avant < seuil && T.heure >= seuil) { RF.emit(nom, { jour: Math.floor(T.jour) }); ambiance(); }
    }
    if (RF.langue && typeof RF.langue.pas === 'function' && !RF.langue._bouchon) { try { RF.langue.pas(m, dt); } catch (e) { if (!S.erreurs.langue) console.error('[RF] langue.pas', e); S.erreurs.langue = 1; } }
    for (const nom of ['mouvement', 'esprit', 'societe', 'culture']) {
      const mod = RF[nom];
      if (!mod || typeof mod.pas !== 'function' || S.erreurs[nom] > 20) continue;
      try { mod.pas(dt, m, S.decor); } catch (e) {
        S.erreurs[nom] = (S.erreurs[nom] || 0) + 1;
        if (S.erreurs[nom] === 1 || S.erreurs[nom] === 21) console.error('[RF] ' + nom + '.pas' + (S.erreurs[nom] > 20 ? ' (arrêté)' : ''), e);
      }
    }
  }
  // L'ouverture : Nouk seule dans le refuge ; Lumi arrive après de longues caresses (≈ 20 s au total) ou quelques minutes.
  function ouverture(m, dt) {
    const o = m.village === 'refuge' && m.ouverture; if (!o) return;
    let arrive = null;
    if (!o.lumi) { o.t += dt; if (o.caresses >= 20 || o.t >= 240) arrive = RF.etat.faireArriverLumi(m, S.decor); }
    else if (o.reserve && o.reserve.length) { o.t2 = (o.t2 || 0) + dt; if (o.t2 >= 240) arrive = RF.etat.faireArriverLumi(m, S.decor); }
    if (arrive) { appeler(RF.esprit, 'invalider', m); ui.clic('regarde'); }
  }
  function boucle(ts) {
    requestAnimationFrame(boucle);
    // le village vit en temps réel jusqu'à 350 ms par image ; les pas en retard sont rattrapés dans un budget de calcul (mesuré, pas déduit de dt)
    // un autre lieu se prépare : 30 images par seconde, jamais deux en file sur la carte ; le reste du temps est à lui
    if (S.entree && S.decor && (ts - (S.derniereTrame || 0) < 30 || (S.moteur && S.moteur.libre && !S.moteur.libre()))) return;
    const dt = Math.min(.35, Math.max(0, (ts - (S.derniereTrame || ts)) / 1000));
    S.derniereTrame = ts;
    const m = RF.monde;
    if (!m || !S.decor) return;   // pendant une entrée, le lieu qu'on quitte continue de vivre
    if (!S.pause && !(RF.carnet && RF.carnet.estOuvert() && false)) {
      S.acc += dt * (m.temps.vitesse || 1);
      const c0 = performance.now(), budget = dt > .06 ? 60 : 24; let n = 0;
      while (S.acc >= PAS && n < 70 && (n < 4 || performance.now() - c0 < budget)) { pasSimulation(m, PAS); S.acc -= PAS; n++; }
      if (S.acc > PAS * 6) S.acc = PAS * 6;
    }
    if (!S.pause) { ouverture(m, dt); if (RF.jouet) { try { RF.jouet.pas(dt * (m.temps.vitesse || 1)); } catch (e) { if (!S.erreurs.jouet) console.error('[RF] jouet', e); S.erreurs.jouet = 1; } } }
    if (S.moteur) { try { S.moteur.image(S.pause ? 0 : dt, m); } catch (e) { if (!S.erreurs.image) console.error('[RF] image', e); S.erreurs.image = (S.erreurs.image || 0) + 1; } }
    if (RF.voix && typeof RF.voix.pas === 'function' && !RF.voix._bouchon) { try { RF.voix.pas(m.creatures); } catch (e) { if (!S.erreurs.voix) console.error('[RF] voix.pas', e); S.erreurs.voix = 1; } }
    if ((S.minuterieSon = (S.minuterieSon || 0) + dt) > .1) { S.minuterieSon = 0; ambiance(); }
    majCadran(); majBauge(); majRepere(); majParoles(); realisateur(); majOutils(); veillerVue(ts);
    if ((compteurSauvegarde += dt) > 15) { compteurSauvegarde = 0; RF.etat.sauver(); majRegarde(); }
  }

  // ---------------------------------------------------------------- réglages (entrée « Réglages » du menu radial)
  const QUALITES = [['auto', 'Auto'], ['fine', 'Fine'], ['equilibree', 'Équilibrée'], ['legere', 'Légère'], ['reduite', 'Réduite']];
  let confirmer = null;
  function reglagesPanneau() { return $('#rf-reglages'); }
  function ouvrirReglages() {
    const g = reglagesPanneau();
    g.innerHTML = `<div class="carnet-tete"><h2>Réglages</h2><button class="rond" id="rf-reglages-fermer" aria-label="Fermer">${ui.picto('fermer')}</button></div><div class="carnet-corps"></div>`;
    g.hidden = false;
    $('#rf-reglages-fermer').addEventListener('click', () => { ui.clic('fermer'); fermerReglages(); });
    remplirReglages();
  }
  function fermerReglages() {
    reglagesPanneau().hidden = true; confirmer = null;
    appeler(S.moteur, 'qualite', reglages().qualite);
  }
  function puces(nom, liste, valeur) { return `<div class="rangee">${liste.map(([v, l]) => `<button class="puce" data-${nom}="${v}" aria-pressed="${String(v) === String(valeur)}">${l}</button>`).join('')}</div>`; }
  function remplirReglages() {
    const r = RF.etat.racine, re = r.reglages, m = RF.monde;
    const corps = $('#rf-reglages .carnet-corps');
    const villages = RF.VILLAGES.filter((v) => r.mondes[v] && v !== 'refuge');
    const SO = window.SOCLE;
    corps.innerHTML = `
<div class="section"><h3>Image</h3>${puces('qualite', QUALITES, re.qualite)}
  <p>« Auto » s'adapte à l'appareil.${S.moteur && S.moteur.mesures ? ' <span id="rf-mesure"></span>' : ''}</p>
  <div class="rangee"><button class="puce" id="rf-photo-hd" aria-pressed="${!!re.photoHD}">Photo en haute définition</button>
  <button class="puce" id="rf-photo">Prendre une photo</button></div></div>
<div class="section"><h3>Écran et son</h3><div class="rangee">
  <button class="puce" id="rf-ecran" aria-pressed="${re.ecranAllume !== false}">Garder l'écran allumé</button>
  <button class="puce" id="rf-son-r" aria-pressed="${!!re.son}">Son</button>
  ${SO && SO.plein && SO.plein.disponible() ? '<button class="puce" id="rf-plein-r">Plein écran</button>' : ''}</div></div>
<div class="section"><h3>Temps</h3>${puces('vitesse', [[.5, 'Lente'], [1, 'Normale'], [3, 'Rapide']], re.vitesse)}
  <p>Dans les villages, à vitesse normale, une journée dure une minute et demie. Le refuge reste au jour doré.</p>
  <div class="rangee"><button class="puce" id="rf-nuit">${m && estNuit(m) ? 'Revenir au jour' : 'Passer à la nuit'}</button></div></div>
<div class="section"><h3>Villages</h3>
  <div class="reglage"><span>Habitants d'un nouveau village</span><b id="rf-hab-val">${re.habitants}</b><input type="range" id="rf-hab" min="10" max="24" step="1" value="${Math.min(24, re.habitants)}"></div>
  ${villages.map((v) => `<div class="rangee" style="margin-top:8px"><span style="flex:1">${v === 'desert' ? 'Le désert' : 'La forêt'} : ${r.mondes[v].creatures.length} habitants, jour ${Math.floor(r.mondes[v].temps.jour)}</span><button class="puce danger" data-oublier="${v}">Recommencer</button></div>`).join('')}</div>
<div class="section"><h3>Confort</h3><div class="rangee">
  <button class="puce" id="rf-reduit" aria-pressed="${!!re.mouvementReduit}">Mouvements doux</button></div></div>
<div class="section"><h3>Sauvegarde</h3><p>Tout est gardé sur cet appareil, automatiquement.${r.migre ? ' Les créatures de l\'ancien refuge ont été retrouvées.' : ''}</p>
  <div class="rangee"><button class="puce" id="rf-exporter">Enregistrer un fichier</button><button class="puce" id="rf-importer">Ouvrir un fichier</button>
  <input type="file" id="rf-fichier" accept=".json,application/json" hidden></div><p id="rf-sauv-etat"></p></div>
<div class="section"><h3>À propos</h3>
  <p>Le refuge vivant : des petites boules de poils qui vivent en familles, inventent leurs coutumes et se parlent dans leur propre langue. Écoute-les : il n'y a pas de traduction, c'est en regardant et en écoutant longtemps qu'on finit par les comprendre.</p>
  <p>Crédits : three.js (licence MIT, © les auteurs de three.js). Tout le reste (créatures, décors, sons, pictogrammes) est fait maison.</p>
  <p style="opacity:.6">Moteur : ${ui.echapper((S.moteur && S.moteur.nom) || '—')}${RF.manquants.length ? ' · en attente : ' + RF.manquants.join(', ') : ''}</p></div>`;
    corps.querySelectorAll('[data-qualite]').forEach((b) => b.addEventListener('click', () => { re.qualite = b.dataset.qualite; appeler(S.moteur, 'qualite', re.qualite); RF.etat.sauver(); remplirReglages(); }));
    corps.querySelectorAll('[data-vitesse]').forEach((b) => b.addEventListener('click', () => { re.vitesse = +b.dataset.vitesse; if (m) m.temps.vitesse = re.vitesse; RF.etat.sauver(); remplirReglages(); }));
    const hab = $('#rf-hab'); hab.addEventListener('input', () => { re.habitants = +hab.value; $('#rf-hab-val').textContent = hab.value; });
    hab.addEventListener('change', () => RF.etat.sauver());
    corps.querySelectorAll('[data-oublier]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.oublier;
      if (confirmer !== v) { confirmer = v; b.textContent = 'Vraiment ? Touche encore'; return; }
      confirmer = null; RF.etat.oublier(v); if (document.body.dataset.village === v) { fermerReglages(); allerA('refuge'); } else remplirReglages();
    }));
    $('#rf-reduit').addEventListener('click', () => { re.mouvementReduit = !re.mouvementReduit; document.body.classList.toggle('reduit', re.mouvementReduit); appeler(S.moteur, 'reglages', { mouvementReduit: re.mouvementReduit }); RF.etat.sauver(); remplirReglages(); });
    $('#rf-photo-hd').addEventListener('click', () => { re.photoHD = !re.photoHD; RF.etat.sauver(); remplirReglages(); });
    $('#rf-ecran').addEventListener('click', () => { re.ecranAllume = re.ecranAllume === false; majVeille(); RF.etat.sauver(); remplirReglages(); });
    $('#rf-son-r').addEventListener('click', () => {
      re.son = !re.son;
      if (RF.son && typeof RF.son.activer === 'function') { audioDemarre = re.son; try { RF.son.activer(re.son); } catch (e) { /* rien */ } }
      majSon(); RF.etat.sauver(); remplirReglages();
    });
    const pl = $('#rf-plein-r'); if (pl) pl.addEventListener('click', () => SO.plein.basculer());
    $('#rf-nuit').addEventListener('click', () => { basculerNuit(); remplirReglages(); });
    $('#rf-photo').addEventListener('click', () => { fermerReglages(); setTimeout(photo, 100); });
    $('#rf-exporter').addEventListener('click', () => {
      RF.etat.sauver();
      if (window.SOCLE && SOCLE.exporter) { SOCLE.exporter(RF.etat.exporter(), 'refuge-vivant.json', 'application/json'); return; }
      const url = URL.createObjectURL(new Blob([RF.etat.exporter()], { type: 'application/json' }));
      const a = ui.el('a', { href: url, download: 'refuge-vivant.json' }); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
    $('#rf-importer').addEventListener('click', () => $('#rf-fichier').click());
    $('#rf-fichier').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      f.text().then((t) => { RF.etat.importer(t); $('#rf-sauv-etat').textContent = 'Fichier ouvert.'; fermerReglages(); allerA('refuge'); })
        .catch(() => { $('#rf-sauv-etat').textContent = 'Ce fichier ne contient pas de refuge.'; });
    });
    if (S.moteur && S.moteur.mesures) { const me = appeler(S.moteur, 'mesures'); if (me && $('#rf-mesure')) $('#rf-mesure').textContent = `(${Math.round(me.ips || 0)} images/s, ${me.qualite || ''})`; }
  }

  // ---------------------------------------------------------------- démarrage
  function demarrer() {
    RF.completer();
    construire();
    const r = RF.etat.restaurer();
    const re = reglages();
    if (r === null && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) re.mouvementReduit = true;
    document.body.classList.toggle('reduit', !!re.mouvementReduit);
    majSon();
    RF.on('*', surEvenement);
    if (re.realisateur) basculerRealisateur(true);
    requestAnimationFrame(boucle);
    // Crochet d'essai : #essai → window.refugeTest
    if (/essai/.test(location.hash)) window.refugeTest = { RF, S, entrer, changerVue, selectionner, allerVoir, allerA, ouvrirReglages, remplirReglages, basculerNuit, famille, suivre };
    // Ouverture : pas d'accueil, le refuge et sa créature seule
    entrer('refuge', 1);
    RF.emit('interface:prete', {});
  }
  RF.ui.entrer = (v, n) => entrer(v, n);
  RF.ui.allerA = (v) => allerA(v);
  RF.ui.selectionner = (id) => selectionner(id);
  RF.ui.changerVue = (n, o) => changerVue(n, o);
  RF.ui.famille = (id) => famille(id);
  RF.ui.suivre = (id) => suivre(id);
  RF.ui.reglages = () => ouvrirReglages();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
