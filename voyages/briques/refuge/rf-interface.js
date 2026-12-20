/* Le refuge vivant — rf-interface.js (chargé en dernier)
   Interface pour enfants : accueil (désert, forêt, refuge), nombre d'habitants, vues Village / Dedans (coupe) / Famille / Suivre,
   bouton « Regarde ! » et mode réalisateur, fiche d'une créature et ses gestes (caresser, donner un fruit, réveiller,
   chatouiller, écouter), cadran du jour et vitesse du temps, coin des grands (porte : garder le doigt 2 s sur la clé).
   Boucle : pas fixe de 1/60 s pour la simulation (mouvement, esprit, société, culture), une image du moteur par trame.
   Aucune traduction de la langue nulle part : on écoute et on regarde.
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
<canvas id="rf-scene" aria-label="Le village"></canvas>
<div id="rf-signes" class="ui"></div>
<div id="rf-repere" hidden></div>
<div id="rf-pause-voile" hidden>${ui.picto('pause')}</div>

<div class="barre-haut ui" id="rf-haut" hidden>
  <button class="rond" id="rf-maison" aria-label="Retour à l'accueil">${ui.picto('maison')}</button>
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

<div id="rf-regarde" class="ui">
  <button id="rf-regarde-bouton" hidden aria-label="Regarde ce qui se passe"><span class="oeil">${ui.picto('oeil')}</span><span>Regarde !</span><span class="quoi" id="rf-regarde-quoi"></span></button>
  <button class="rond" id="rf-realisateur" aria-pressed="false" aria-label="La caméra se promène toute seule">${ui.picto('film')}</button>
</div>

<div id="rf-outils" class="ui" hidden>
  <button class="rond" id="rf-o-fruit" hidden aria-label="Mets un fruit dans la bauge">${ui.picto('fruit')}</button>
  <button class="rond" id="rf-o-pluie" aria-label="Fais pleuvoir">${ui.picto('pluie')}</button>
  <button class="rond" id="rf-o-lucioles" hidden aria-label="Des lucioles">${ui.picto('etoile')}</button>
</div>
<div id="rf-fiche" class="ui" hidden role="dialog" aria-label="Une créature"></div>

<nav class="barre-bas ui" id="rf-bas" hidden>
  <button class="gros" id="rf-b-village" data-vue="village">${ui.picto('village')}<span class="etiquette">Village</span></button>
  <button class="gros" id="rf-b-dedans" data-vue="coupe" aria-pressed="false">${ui.picto('dedans')}<span class="etiquette">Dedans</span></button>
  <button class="gros" id="rf-b-bauge" data-vue="bauge"><svg id="rf-jarre" viewBox="0 0 24 24" aria-hidden="true">
     <defs><clipPath id="rf-jarre-creux"><path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8Z"/></clipPath></defs>
     <rect class="niveau" id="rf-jarre-niveau" x="2" y="8" width="20" height="13" fill="#c94f3d" clip-path="url(#rf-jarre-creux)" style="transform:scaleY(0)"/>
     <path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
     <g id="rf-jarre-fruits" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".0"><circle cx="8" cy="9.5" r="2"/><circle cx="12.5" cy="8.5" r="2.2"/><circle cx="16.5" cy="10" r="1.8"/></g>
   </svg><span class="etiquette">Bauge</span></button>
  <button class="gros" id="rf-b-nid" data-vue="refuge" hidden>${ui.picto('nid')}<span class="etiquette">Le nid</span></button>
  <button class="gros" id="rf-b-carnet">${ui.picto('carnet')}<span class="etiquette">Carnet</span></button>
</nav>

<section id="rf-accueil" class="ui"></section>
<section id="rf-carnet" class="ui" hidden></section>
<section id="rf-grands" class="ui" hidden></section>
<div id="rf-voile" class="voile ui" hidden></div>
<div id="rf-attente" class="ui" hidden aria-label="Ça arrive…"><span class="attente-boule pastille"></span><span class="attente-ombre"></span></div>`;
    lierBoutons();
  }

  // ---------------------------------------------------------------- illustrations de l'accueil : vignettes tirées du rendu du module
  // (images/rf-vignette-<lieu>.webp, fabriquées par vignettes.mjs) ; repli : ces dessins SVG si une vignette manque
  function boules(liste) {
    return liste.map(([x, y, r, c1, c2, c3], i) => `<defs><radialGradient id="g${x}${y}${i}" cx=".35" cy=".3"><stop offset="0" stop-color="${c3}"/><stop offset=".55" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></radialGradient></defs><ellipse cx="${x}" cy="${y + r * .55}" rx="${r * 1.05}" ry="${r * .28}" fill="rgba(0,0,0,.22)"/><ellipse cx="${x}" cy="${y}" rx="${r * 1.04}" ry="${r * .92}" fill="url(#g${x}${y}${i})"/>`).join('');
  }
  const ILLU = {
    desert: () => `<svg class="illu" viewBox="0 0 320 164" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="cd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b46e"/><stop offset="1" stop-color="#fde3b8"/></linearGradient>
<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c06a38"/><stop offset="1" stop-color="#8e4422"/></linearGradient></defs>
<rect width="320" height="164" fill="url(#cd)"/><circle cx="250" cy="40" r="18" fill="#fff4d6" opacity=".9"/>
<path d="M0 120 Q60 100 120 116 T240 110 T320 118 V164 H0Z" fill="#e7b47a"/>
<path d="M20 140 V62 Q30 40 70 38 L190 34 Q230 36 238 60 L246 140Z" fill="url(#gd)"/>
<path d="M24 70 Q120 58 240 66M22 90 Q130 80 243 88M22 112 Q130 104 245 110" stroke="#e39a63" stroke-width="3" fill="none" opacity=".55"/>
<g fill="#4a2312"><ellipse cx="62" cy="80" rx="18" ry="11"/><ellipse cx="120" cy="74" rx="16" ry="10"/><ellipse cx="185" cy="78" rx="19" ry="11"/><ellipse cx="92" cy="106" rx="17" ry="10"/><ellipse cx="160" cy="104" rx="18" ry="11"/><ellipse cx="214" cy="104" rx="14" ry="9"/></g>
${boules([[56, 84, 6, '#6b3a1c', '#c9844a', '#f6d29a'], [67, 85, 4.5, '#7a4b2a', '#d6a15e', '#fbe3b4'], [186, 82, 6, '#5e3324', '#b8673f', '#f2b989'], [160, 108, 5.5, '#80604a', '#cdb08a', '#fff1d2'], [97, 110, 4, '#4d2c1c', '#a35a2e', '#e9a866']])}
<path d="M0 140 Q160 128 320 142 V164 H0Z" fill="#f0c48e"/>
<ellipse cx="270" cy="146" rx="30" ry="8" fill="#8a5a36"/><g fill="#c94f3d"><circle cx="262" cy="143" r="3.5"/><circle cx="272" cy="142" r="3.5"/><circle cx="280" cy="144" r="3"/></g>
${boules([[240, 150, 6, '#6b3a1c', '#c9844a', '#f6d29a'], [296, 152, 5, '#8a6a54', '#e0c39c', '#fff8e6']])}</svg>`,
    foret: () => `<svg class="illu" viewBox="0 0 320 164" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ccbe4"/><stop offset="1" stop-color="#e8f2df"/></linearGradient>
<linearGradient id="tf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5a3c"/><stop offset="1" stop-color="#4b3423"/></linearGradient></defs>
<rect width="320" height="164" fill="url(#cf)"/>
<g fill="#3f6a34"><circle cx="40" cy="44" r="30"/><circle cx="80" cy="30" r="28"/><circle cx="250" cy="36" r="32"/><circle cx="296" cy="50" r="26"/></g>
<g fill="#5b8a40"><circle cx="60" cy="52" r="22"/><circle cx="272" cy="50" r="22"/></g>
<rect x="70" y="60" width="8" height="40" fill="#5a3b26"/><rect x="262" y="62" width="9" height="40" fill="#5a3b26"/>
<path d="M0 72 Q80 58 160 66 T320 70 V164 H0Z" fill="#78a14a"/>
<path d="M0 86 Q80 76 160 82 T320 86 V164 H0Z" fill="url(#tf)"/>
<path d="M0 100 Q160 94 320 102M0 118 Q160 112 320 120" stroke="#8e6a48" stroke-width="2.5" fill="none" opacity=".6"/>
<g fill="#2a1a10"><ellipse cx="60" cy="108" rx="20" ry="11"/><ellipse cx="130" cy="98" rx="18" ry="10"/><ellipse cx="200" cy="110" rx="21" ry="11"/><ellipse cx="262" cy="98" rx="16" ry="9"/></g>
<path d="M48 97 q4 8 0 14M140 88 q-3 8 2 13M210 99 q3 8-1 14" stroke="#c9a77c" stroke-width="1.5" fill="none"/>
${boules([[54, 112, 6, '#3b2a1c', '#7d5a3a', '#c9a77c'], [66, 113, 4.5, '#2f3a25', '#6d7d4d', '#c9c58e'], [200, 114, 6.5, '#4a2f27', '#8f5d4c', '#e2b49a'], [130, 102, 5, '#26303a', '#56708a', '#b4c6d2']])}
<path d="M0 134 Q160 126 320 136 V164 H0Z" fill="#86ad55"/>
<ellipse cx="160" cy="146" rx="32" ry="8" fill="#4e3a26"/><g fill="#b3324a"><circle cx="150" cy="143" r="3.5"/><circle cx="160" cy="141" r="3.5"/><circle cx="170" cy="143" r="3"/></g>
${boules([[118, 150, 6, '#3a3226', '#857256', '#e6d5b3'], [206, 150, 5, '#40262f', '#86566a', '#d9a6b8']])}</svg>`,
    refuge: () => `<svg class="illu" viewBox="0 0 320 164" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><radialGradient id="lr" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#8a6448"/><stop offset="1" stop-color="#2a1c16"/></radialGradient></defs>
<rect width="320" height="164" fill="url(#lr)"/>
<ellipse cx="160" cy="128" rx="110" ry="26" fill="#5c4030"/>
<path d="M58 124 Q160 150 262 124" stroke="#a07850" stroke-width="5" fill="none"/><path d="M66 130 Q160 156 254 130" stroke="#7e5a3a" stroke-width="4" fill="none"/>
${boules([[132, 110, 22, '#67331e', '#b96734', '#f7bf77'], [184, 112, 20, '#816b5a', '#c6aa87', '#fff0cd']])}
<g fill="#fff3d6" opacity=".7"><circle cx="60" cy="30" r="1.5"/><circle cx="250" cy="24" r="1.5"/><circle cx="280" cy="60" r="1.2"/><circle cx="30" cy="70" r="1.2"/></g></svg>`,
  };

  // ---------------------------------------------------------------- accueil
  function accueil() {
    const r = RF.etat.racine;
    const carte = (v, titre) => {
      const m = r.mondes[v];
      const pop = m ? `<span class="pastille-pop">${ui.picto('famille')}${m.creatures.length}</span>` : '';
      const vig = RF.images && RF.images['rf-vignette-' + v];
      const illu = vig ? `<img class="illu" src="${vig}" alt="" draggable="false">` : ILLU[v]();
      return `<button class="carte${vig ? ' photo' : ''}" data-village="${v}" aria-label="${titre}">${illu}<span class="nom">${ui.picto(v === 'refuge' ? 'nid' : v)}${titre}${pop}</span></button>`;
    };
    const a = $('#rf-accueil');
    a.innerHTML = `<h1>Le refuge vivant<small>Nouk &amp; Lumi</small></h1>
<div class="cartes">${carte('desert', 'Le désert')}${carte('foret', 'La forêt')}${carte('refuge', 'Le refuge')}</div>
<div class="accueil-bas"><button class="rond" id="rf-ouvrir-grands" aria-label="Le coin des grands">${ui.picto('cle')}</button></div>`;
    a.querySelectorAll('.carte').forEach((b) => b.addEventListener('click', () => { ui.clic('ouvrir'); demarrerAudio(); choisirVillage(b.dataset.village); }));
    $('#rf-ouvrir-grands').addEventListener('click', () => { ui.clic('ouvrir'); ouvrirGrands(); });
    a.hidden = false;
    $('#rf-haut').hidden = $('#rf-bas').hidden = true;
    $('#rf-regarde').hidden = true;
    fermerFiche();
    document.body.dataset.village = '';
  }

  function choisirVillage(v) {
    const r = RF.etat.racine;
    if (r.mondes[v]) { entrer(v); return; }
    if (v === 'refuge') { entrer('refuge', 2); return; } // Nouk et Lumi
    // nouveau village : combien d'habitants ?
    const amas = (n, k) => { let s = ''; const g = RF.PCG(n); for (let i = 0; i < k; i++) s += `<circle cx="${8 + g.suivant() * 48}" cy="${10 + g.suivant() * 28}" r="${3.2 + g.suivant() * 2}" fill="currentColor" opacity="${.55 + g.suivant() * .45}"/>`; return `<svg class="amas" viewBox="0 0 64 46" aria-hidden="true">${s}</svg>`; };
    const voile = $('#rf-voile');
    voile.innerHTML = `<div class="boite"><h2>Combien d'habitants ?</h2><div class="choix3">
<button class="gros" data-n="12">${amas(1, 5)}<span>Un peu</span></button>
<button class="gros" data-n="30">${amas(2, 11)}<span>Beaucoup</span></button>
<button class="gros" data-n="60">${amas(3, 22)}<span>Plein !</span></button></div>
<p style="margin:14px 0 0"><button class="rond" id="rf-voile-fermer" aria-label="Retour">${ui.picto('retour')}</button></p></div>`;
    voile.hidden = false;
    voile.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { ui.clic('ouvrir'); voile.hidden = true; r.reglages.habitants = +b.dataset.n; entrer(v, +b.dataset.n); }));
    $('#rf-voile-fermer').addEventListener('click', () => { ui.clic('fermer'); voile.hidden = true; });
  }

  // ---------------------------------------------------------------- entrer dans un village
  function moteur() {
    if (S.moteur) return S.moteur;
    const canvas = $('#rf-scene');
    const opts = { canvas, THREE: window.THREE, qualite: reglages().qualite, mouvementReduit: reglages().mouvementReduit };
    try { S.moteur = RF.rendu.creer(opts); } catch (e) {
      console.error('[RF] moteur indisponible, maquette 2D :', e);
      const repli = canvas.cloneNode(); canvas.replaceWith(repli); opts.canvas = repli;
      S.moteur = RF.bouchons.rendu().creer(opts); lierToucher(repli);
    }
    return S.moteur;
  }

  function construireDecor(v, monde) {
    const fab = RF.decors[v] || RF.bouchons['decors.' + v]();
    try { return fab.creer(window.THREE, RF.kit, monde.graine); } catch (e) {
      console.error('[RF] décor « ' + v + ' » en erreur, décor de repli :', e);
      return RF.bouchons['decors.' + v]().creer(window.THREE, RF.kit, monde.graine);
    }
  }

  // Entrer : on montre d'abord l'écran d'attente (une boule qui rebondit), puis on construit le décor au tour suivant.
  function entrer(v, habitants) {
    if (S.entree) return;
    S.entree = true;
    const att = $('#rf-attente'); att.hidden = false;
    att.querySelector('.attente-boule').setAttribute('style', ui.stylePastille({ profil: v === 'desert' ? { root: '#6b3a1c', mid: '#c9844a', tip: '#f6d29a' } : v === 'foret' ? { root: '#3b2a1c', mid: '#7d5a3a', tip: '#c9a77c' } : { root: '#67331e', mid: '#b96734', tip: '#f7bf77' } }));
    requestAnimationFrame(() => setTimeout(() => { try { entrerVraiment(v, habitants); } finally { S.entree = false; att.hidden = true; } }, 30));
  }
  function entrerVraiment(v, habitants) {
    const monde = RF.etat.ouvrir(v, habitants);
    if (RF.langue && !RF.langue._bouchon) appeler(RF.langue, 'initialiser', monde);
    monde.temps.vitesse = reglages().vitesse || 1;
    const m = moteur();
    S.decor = construireDecor(v, monde);
    RF.decor = S.decor;
    RF.etat.placer(monde, S.decor);
    try { m.chargerDecor && m.chargerDecor(S.decor, monde); } catch (e) { console.error('[RF] chargerDecor', e); }
    // un village neuf s'ouvre déjà vivant : quelques jours simulés d'un coup (sans son ni évènement)
    if (v !== 'refuge' && !monde.chaudFait && RF.societe && !RF.societe._bouchon && typeof RF.societe.chaud === 'function') {
      monde.chaudFait = true;
      try { RF.societe.chaud(monde, S.decor, 1); } catch (e) { console.error('[RF] societe.chaud', e); }
    }
    document.body.dataset.village = v;
    $('#rf-accueil').hidden = true;
    $('#rf-haut').hidden = $('#rf-bas').hidden = false;
    $('#rf-regarde').hidden = false;
    const refuge = v === 'refuge';
    $('#rf-b-village').hidden = $('#rf-b-dedans').hidden = $('#rf-b-bauge').hidden = refuge;
    $('#rf-b-nid').hidden = !refuge;
    S.moments = []; majRegarde();
    S.selection = null; S.cible = null;
    changerVue(refuge ? 'refuge' : 'village');
    ambiance();
    RF.etat.sauver();
    RF.emit('interface:entree', { village: v });
  }

  // ---------------------------------------------------------------- vues
  function changerVue(nom, o) {
    o = o || {};
    S.vue = nom; S.cible = o.cible || null;
    try { S.moteur && S.moteur.vue && S.moteur.vue(nom, o); } catch (e) { console.error('[RF] vue', e); }
    $('#rf-b-dedans').setAttribute('aria-pressed', nom === 'coupe' || nom === 'famille' ? 'true' : 'false');
    for (const b of document.querySelectorAll('.barre-bas [data-vue]')) b.classList.toggle('actif', b.dataset.vue === nom || (nom === 'famille' && b.dataset.vue === 'coupe'));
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
    $('#rf-maison').addEventListener('click', () => { ui.clic('fermer'); RF.etat.sauver(); accueil(); });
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
    $('#rf-b-dedans').addEventListener('click', () => { ui.clic(); fermerFiche(); changerVue(S.vue === 'coupe' || S.vue === 'famille' ? 'village' : 'coupe'); });
    $('#rf-b-bauge').addEventListener('click', () => { ui.clic(); fermerFiche(); changerVue('bauge', { position: S.decor && S.decor.bauge && S.decor.bauge.centre }); });
    $('#rf-b-nid').addEventListener('click', () => { ui.clic(); fermerFiche(); changerVue('refuge'); });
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
    lierToucher($('#rf-scene'));
    window.addEventListener('resize', () => appeler(S.moteur, 'redimensionner'));
    window.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'p' || e.key === 'P') photo();
      else if (e.key === ' ' && RF.monde && $('#rf-accueil').hidden) { e.preventDefault(); basculerPause(); }
      else if (e.key === 'Escape') { if (!$('#rf-grands').hidden) fermerGrands(); else if (RF.carnet && RF.carnet.estOuvert()) RF.carnet.fermer(); else fermerFiche(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) RF.etat.sauver(); });
    window.addEventListener('pagehide', () => RF.etat.sauver());
    brancherSocle();
  }
  // Socle commun : écran gardé allumé, plein écran, interface qui s'efface, retour d'Android.
  function brancherSocle() {
    const SO = window.SOCLE; if (!SO) return;
    SO.veille.garder();
    SO.plein.bouton($('#rf-plein'));
    SO.effacer({ cible: document.body, classe: 'repos', delai: 25, garder: () => !!(RF.monde && S.pause) || !$('#rf-grands').hidden || !$('#rf-fiche').hidden || !$('#rf-accueil').hidden || (RF.carnet && RF.carnet.estOuvert()) });
    SO.retour.ajouter(() => {
      if (!$('#rf-voile').hidden) { $('#rf-voile').hidden = true; return true; }
      if (!$('#rf-grands').hidden) { fermerGrands(); return true; }
      if (RF.carnet && RF.carnet.estOuvert()) { RF.carnet.fermer(); return true; }
      if (!$('#rf-fiche').hidden) { fermerFiche(); return true; }
      if ($('#rf-accueil').hidden && RF.monde) { RF.etat.sauver(); accueil(); return true; }
      return false;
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

  // ---------------------------------------------------------------- toucher la scène : choisir, appeler, caresser, glisser, pincer
  function lierToucher(cv) {
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', (e) => {
      demarrerAudio();
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      const choix = S.moteur ? appeler(S.moteur, 'choisir', p.x, p.y) : null;
      S.pointeurs.set(e.pointerId, { x0: p.x, y0: p.y, x: p.x, y: p.y, t0: performance.now(), choix, bouge: false });
      if (S.pointeurs.size === 2) { const [a, b] = [...S.pointeurs.values()]; S.pince = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; finCaresse(); }
    });
    cv.addEventListener('pointermove', (e) => {
      const pt = S.pointeurs.get(e.pointerId); if (!pt) return;
      const p = pos(e); const dx = p.x - pt.x, dy = p.y - pt.y; pt.x = p.x; pt.y = p.y;
      if (Math.hypot(p.x - pt.x0, p.y - pt.y0) > 9) pt.bouge = true;
      if (S.pointeurs.size >= 2 && S.pince) {
        const [a, b] = [...S.pointeurs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (d > 10) appeler(S.moteur, 'zoomer', S.pince.d / d);
        appeler(S.moteur, 'deplacer', mx - S.pince.mx, my - S.pince.my);
        S.pince = { d, mx, my }; return;
      }
      if (!pt.bouge) return;
      const proche = S.vue === 'suivre' || S.vue === 'famille' || S.vue === 'refuge';
      if (proche && pt.choix && pt.choix.creature) caresser(e.pointerId, pt, p, dx, dy);
      else appeler(S.moteur, 'deplacer', dx, dy);
    });
    const fin = (e) => {
      const pt = S.pointeurs.get(e.pointerId); if (!pt) return;
      S.pointeurs.delete(e.pointerId);
      if (S.pointeurs.size < 2) S.pince = null;
      if (S.caresse && S.caresse.doigt === e.pointerId) finCaresse();
      if (e.type === 'pointercancel' || pt.bouge) return;
      if (performance.now() - pt.t0 > 650) return;
      toucher(pt);
    };
    cv.addEventListener('pointerup', fin);
    cv.addEventListener('pointercancel', fin);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); appeler(S.moteur, 'zoomer', Math.exp(e.deltaY * .0012)); }, { passive: false });
  }

  function toucher(pt) {
    const ch = pt.choix;
    if (ch && ch.creature) {
      const c = RF.etat.creature(ch.creature); if (!c) return;
      if (S.selection === c.id && (S.vue === 'suivre' || S.vue === 'refuge' || S.vue === 'famille')) geste(c, 'chatouille');
      else { ui.clic(); selectionner(c.id); }
      return;
    }
    if (ch && ch.sol) {
      fermerFiche();
      onde(pt.x, pt.y);
      RF.emit('enfant:appel', { lieu: ch.sol });
      const proches = RF.monde ? RF.monde.creatures : [];
      for (const c of proches) if (Math.hypot(c.x - ch.sol.x, c.z - ch.sol.z) < 4) appeler(RF.esprit, 'toucher', c, 'appel', { lieu: ch.sol });
      return;
    }
    if (ch && (ch.agres || ch.source)) {
      onde(pt.x, pt.y); ui.clic();
      if (ch.source) appeler(RF.societe, 'action', RF.monde, S.decor, 'secouer', { source: ch.source });
      RF.emit(ch.source ? 'enfant:secouer' : 'enfant:agres', { cible: ch.source || ch.agres });
    }
  }

  let derniereCaresse = 0;
  function caresser(doigt, pt, p, dx, dy) {
    const c = RF.etat.creature(pt.choix.creature); if (!c) return;
    const ch = appeler(S.moteur, 'choisir', p.x, p.y);
    const point = ch && ch.creature === c.id && ch.point ? ch.point : (pt.dernierPoint || pt.choix.point || { x: c.x, y: c.y + .3, z: c.z });
    const avant = pt.dernierPoint || point; pt.dernierPoint = point;
    const vit = { vx: (point.x - avant.x) * 60, vy: (point.y - avant.y) * 60, vz: (point.z - avant.z) * 60 };
    const force = clamp(1 - Math.hypot(dx, dy) / 60, .2, 1); // lent = doux
    const brosse = Object.assign({ id: doigt, x: point.x, y: point.y, z: point.z, force }, vit);
    const i = c.brosses.findIndex((b) => b.id === doigt);
    if (i >= 0) c.brosses[i] = brosse; else c.brosses.push(brosse);
    S.caresse = { doigt, id: c.id };
    const t = performance.now();
    if (t - derniereCaresse > 280) { derniereCaresse = t; appeler(RF.esprit, 'toucher', c, 'caresse', { force, brosses: c.brosses.length }); RF.emit('enfant:caresse', { acteurs: [c.id], force }); }
  }
  function finCaresse() {
    if (!S.caresse) return;
    const c = RF.etat.creature(S.caresse.id); if (c) c.brosses = c.brosses.filter((b) => b.id !== S.caresse.doigt);
    S.caresse = null;
  }
  function onde(x, y) { const o = ui.el('div', { class: 'onde', style: `left:${x}px;top:${y}px` }); $('#rf-signes').appendChild(o); setTimeout(() => o.remove(), 900); }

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
  const SPECIALITES = { cueilleur: 'Cueille', guetteur: 'Guette', creuseur: 'Creuse', soigneur: 'Soigne', conteur: 'Raconte', eclaireur: 'Explore', passeur: 'Apprend', danseur: 'Danse' };
  function humeurDe(c) {
    if (c.dort) return ['dodo', 'Dort'];
    const h = c.humeur || {}, b = c.besoins || {};
    if ((b.nourriture || 1) < .25) return ['affame', 'A faim'];
    if (h.plaisir > .7 && h.eveil > .6) return ['joueur', 'Joue'];
    if (h.plaisir > .6) return ['content', 'Content'];
    if (h.eveil < .3) return ['calme', 'Calme'];
    return ['curieux', 'Curieux'];
  }
  function stadeDe(c) {
    if (c.stade === 'juvenile') return ['juvenile', 'Petit'];
    if (c.stade === 'ancien') return ['ancien', 'Ancien'];
    return ['adulte', 'Grand'];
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
  <button class="gros" data-a="suivre">${ui.picto('suivre')}<span class="etiquette">Suivre</span></button>
  <button class="gros" data-a="caresser">${ui.picto('main')}<span class="etiquette">Caresser</span></button>
  <button class="gros" data-a="fruit">${ui.picto('fruit')}<span class="etiquette">Un fruit</span></button>
  <button class="gros" data-a="${c.dort ? 'reveil' : 'chatouille'}" id="rf-fiche-reveil">${ui.picto(c.dort ? 'reveil' : 'plume')}<span class="etiquette">${c.dort ? 'Réveiller' : 'Chatouiller'}</span></button>
  <button class="gros" data-a="ecoute">${ui.picto('ecoute')}<span class="etiquette">Écouter</span></button>
  <button class="gros" data-a="famille">${ui.picto('famille')}<span class="etiquette">Sa famille</span></button>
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
    if (a === 'suivre') { changerVue('suivre', { cible: c.id }); replierFiche(); }
    else if (a === 'caresser') { changerVue('suivre', { cible: c.id, pres: true }); replierFiche(); indiceCaresse(); }
    else if (a === 'fruit') donnerFruit(c, bouton);
    else if (a === 'reveil' || a === 'chatouille') { geste(c, a); if (a === 'reveil') { c.dort = false; setTimeout(() => S.selection === c.id && selectionner(c.id), 300); } }
    else if (a === 'ecoute') { S.ecoute = c.id; changerVue('suivre', { cible: c.id, pres: true }); S.ecoute = c.id; appeler(RF.voix, 'ecouter', c.id); replierFiche(); }
    else if (a === 'famille') {
      const fam = RF.monde.familles.find((f) => f.id === c.famille);
      const cel = fam && S.decor && S.decor.cellules ? S.decor.cellules[fam.cellule % Math.max(1, S.decor.cellules.length)] : null;
      changerVue(RF.monde.village === 'refuge' ? 'refuge' : 'famille', { cible: c.id, cellule: cel ? cel.id : null, position: cel ? (cel.centre || cel.entree) : null });
      replierFiche();
    }
  }
  function indiceCaresse() {
    const c = RF.etat.creature(S.selection); if (!c) return;
    const h = ui.el('div', { class: 'ui', style: 'position:absolute;left:50%;top:44%;width:84px;height:84px;margin:-42px 0 0 -42px;color:#fff8e6;z-index:8;pointer-events:none;transition:transform 1.6s ease-in-out,opacity .4s;filter:drop-shadow(0 4px 8px rgba(0,0,0,.4))' }, ui.picto('main'));
    h.querySelector('svg').style.cssText = 'width:84px;height:84px';
    document.body.appendChild(h);
    let k = 0; const it = setInterval(() => { h.style.transform = `translateX(${k++ % 2 ? -40 : 40}px)`; }, 800);
    setTimeout(() => { clearInterval(it); h.style.opacity = '0'; setTimeout(() => h.remove(), 400); }, 3400);
  }
  // La fiche se replie quand on suit : il reste la pastille du haut (toucher = rouvrir la fiche).
  function replierFiche() { const f = $('#rf-fiche'); if (f) f.hidden = true; }
  function fermerFiche() { S.selection = null; if (RF.monde) RF.monde.selection = null; if (S.moteur && S.moteur.selectionner) appeler(S.moteur, 'selectionner', null); const f = $('#rf-fiche'); if (f) f.hidden = true; const r = $('#rf-repere'); if (r) r.hidden = true; }

  // ---------------------------------------------------------------- « Regarde ! » et réalisateur
  const MOMENTS = { 'bauge:pleine': 'festin', 'festin:debut': 'festin', 'fusion:debut': 'fusion', fusion: 'fusion', naissance: 'naissance', rite: 'rite', decouverte: 'etoile', farce: 'farce', 'voyage:arrivee': 'voyage', 'voyage:depart': 'voyage', amour: 'coeur', 'coutume:change': 'coutume', meteo: 'pluie', reconciliation: 'amitie' };
  function surEvenement(e) {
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
      try { url = S.moteur && S.moteur.photo ? S.moteur.photo() : $('#rf-scene').toDataURL('image/png'); } catch (e) { url = null; }
      document.body.classList.remove('photo');
      if (!url) return;
      if (window.SOCLE && SOCLE.exporter) { SOCLE.exporter(url, 'refuge-vivant-' + Date.now() + '.png', 'image/png'); return; }
      const a = ui.el('a', { href: url, download: 'refuge-vivant-' + Date.now() + '.png' }); document.body.appendChild(a); a.click(); a.remove();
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
    T.jour += dt / RF.JOUR_SECONDES;
    T.heure = ((T.jour % 1) + 1) % 1;
    if (Math.floor(T.jour) > jAvant) RF.emit('temps:jour', { jour: Math.floor(T.jour) });
    for (const [seuil, nom] of [[.25, 'temps:aube'], [.78, 'temps:soir'], [.88, 'temps:nuit']]) if (avant < seuil && T.heure >= seuil) { RF.emit(nom, { jour: Math.floor(T.jour) }); ambiance(); }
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
  function boucle(ts) {
    requestAnimationFrame(boucle);
    const dt = Math.min(.1, Math.max(0, (ts - (S.derniereTrame || ts)) / 1000));
    S.derniereTrame = ts;
    const m = RF.monde;
    if (!m || $('#rf-accueil').hidden === false) return;
    if (!S.pause && !(RF.carnet && RF.carnet.estOuvert() && false)) {
      S.acc += dt * (m.temps.vitesse || 1);
      let n = 0;
      while (S.acc >= PAS && n < 10) { pasSimulation(m, PAS); S.acc -= PAS; n++; }
      if (n === 10) S.acc = 0;
    }
    if (S.moteur) { try { S.moteur.image(S.pause ? 0 : dt, m); } catch (e) { if (!S.erreurs.image) console.error('[RF] image', e); S.erreurs.image = (S.erreurs.image || 0) + 1; } }
    if (RF.voix && typeof RF.voix.pas === 'function' && !RF.voix._bouchon) { try { RF.voix.pas(m.creatures); } catch (e) { if (!S.erreurs.voix) console.error('[RF] voix.pas', e); S.erreurs.voix = 1; } }
    if ((S.minuterieSon = (S.minuterieSon || 0) + dt) > .1) { S.minuterieSon = 0; ambiance(); }
    majCadran(); majBauge(); majRepere(); majParoles(); realisateur(); majOutils();
    if ((compteurSauvegarde += dt) > 15) { compteurSauvegarde = 0; RF.etat.sauver(); majRegarde(); }
  }

  // ---------------------------------------------------------------- coin des grands
  const QUALITES = [['auto', 'Auto'], ['fine', 'Fine'], ['equilibree', 'Équilibrée'], ['legere', 'Légère'], ['reduite', 'Réduite']];
  const NOMS_POIL = ['Rase', 'Normale', 'Angora', 'Frisée', 'Cachemire', 'Ébouriffée', 'Soie', 'Laine bouclée'];
  const NOMS_MOTIF = ['Dégradé', 'Dos ombré', 'Marbré', 'Flancs nuagés', 'Brins mouchetés', 'Uni'];
  const NOMS_ROBE = ['Unie', 'Écharpe', 'Dos et ventre', 'Taches', 'Moitiés'];
  const APPARENCE = [['size', 'Taille', .72, 1.31], ['shape', 'Boule ou haricot', 0, 1], ['length', 'Longueur du poil', .24, 1.45], ['density', 'Densité', .36, 1], ['softness', 'Souplesse', 0, 1], ['wave', 'Ondulation', 0, 1], ['tuft', 'Touffes', 0, 1], ['gradient', 'Contraste du motif', 0, 1]];
  let pelageChoisi = null, confirmer = null;
  function ouvrirGrands() {
    const g = $('#rf-grands');
    g.innerHTML = `<div class="carnet-tete"><h2>Le coin des grands</h2><button class="rond" id="rf-grands-fermer" aria-label="Fermer">${ui.picto('fermer')}</button></div>
<div class="carnet-corps"><div class="porte"><p>Garde le doigt sur la clé.</p>
<button id="rf-cle" aria-label="Garder le doigt deux secondes pour ouvrir">${ui.picto('cle')}<svg class="anneau" viewBox="0 0 132 132"><circle cx="66" cy="66" r="62"/></svg></button></div></div>`;
    g.hidden = false;
    $('#rf-grands-fermer').addEventListener('click', () => { ui.clic('fermer'); fermerGrands(); });
    const cle = $('#rf-cle'), anneau = cle.querySelector('circle');
    let t0 = 0, raf = 0;
    const tourne = () => {
      const k = clamp((performance.now() - t0) / 2000);
      anneau.style.strokeDashoffset = String(390 * (1 - k));
      if (k >= 1) { ui.clic('ouvrir'); remplirGrands(); return; }
      raf = requestAnimationFrame(tourne);
    };
    const stop = () => { cancelAnimationFrame(raf); anneau.style.strokeDashoffset = '390'; };
    cle.addEventListener('pointerdown', (e) => { e.preventDefault(); t0 = performance.now(); raf = requestAnimationFrame(tourne); });
    cle.addEventListener('pointerup', stop); cle.addEventListener('pointerleave', stop); cle.addEventListener('pointercancel', stop);
    cle.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function fermerGrands() {
    $('#rf-grands').hidden = true; confirmer = null;
    appeler(S.moteur, 'qualite', reglages().qualite);
    if ($('#rf-accueil').hidden === false) accueil();
  }
  function puces(nom, liste, valeur) { return `<div class="rangee">${liste.map(([v, l]) => `<button class="puce" data-${nom}="${v}" aria-pressed="${String(v) === String(valeur)}">${l}</button>`).join('')}</div>`; }
  function remplirGrands() {
    const r = RF.etat.racine, re = r.reglages, m = RF.monde;
    const corps = $('#rf-grands .carnet-corps');
    const villages = RF.VILLAGES.filter((v) => r.mondes[v]);
    const refuge = r.mondes.refuge;
    corps.innerHTML = `
<div class="section"><h3>Qualité de l'image</h3>${puces('qualite', QUALITES, re.qualite)}
  <p>« Auto » s'adapte à l'appareil.${S.moteur && S.moteur.mesures ? ' <span id="rf-mesure"></span>' : ''}</p></div>
<div class="section"><h3>Vitesse du temps</h3>${puces('vitesse', [[.5, 'Lente'], [1, 'Normale'], [3, 'Rapide']], re.vitesse)}
  <p>À vitesse normale, une journée du village dure une minute et demie.</p></div>
<div class="section"><h3>Habitants d'un nouveau village</h3>
  <div class="reglage"><span>Au départ</span><b id="rf-hab-val">${re.habitants}</b><input type="range" id="rf-hab" min="10" max="80" step="1" value="${re.habitants}"></div>
  ${villages.filter((v) => v !== 'refuge').map((v) => `<div class="rangee" style="margin-top:8px"><span style="flex:1">${v === 'desert' ? 'Le désert' : 'La forêt'} : ${r.mondes[v].creatures.length} habitants, jour ${Math.floor(r.mondes[v].temps.jour)}</span><button class="puce danger" data-oublier="${v}">Recommencer</button></div>`).join('')}</div>
<div class="section"><h3>Confort</h3><div class="rangee">
  <button class="puce" id="rf-reduit" aria-pressed="${!!re.mouvementReduit}">Mouvements doux</button>
  <button class="puce" id="rf-photo">${'Photo (touche P)'}</button></div></div>
${refuge ? `<div class="section"><h3>Atelier des pelages (le refuge)</h3><div class="liste-pelage" id="rf-pelages">${refuge.creatures.map((c) => `<button data-pel="${c.id}" aria-pressed="${pelageChoisi === c.id}">${ui.pastille(c)}${ui.echapper(c.nom)}</button>`).join('')}</div><div id="rf-pelage"></div></div>` : ''}
<div class="section"><h3>Sauvegarde</h3><p>Tout est gardé sur cet appareil, automatiquement.${r.migre ? ' Les créatures de l\'ancien refuge ont été retrouvées.' : ''}</p>
  <div class="rangee"><button class="puce" id="rf-exporter">${'Enregistrer un fichier'}</button><button class="puce" id="rf-importer">${'Ouvrir un fichier'}</button>
  <input type="file" id="rf-fichier" accept=".json,application/json" hidden></div><p id="rf-sauv-etat"></p></div>
<div class="section"><h3>À propos</h3>
  <p>Le refuge vivant : des petites boules de poils qui vivent en familles, inventent leurs coutumes et se parlent dans leur propre langue. Écoute-les : il n'y a pas de traduction, c'est en regardant et en écoutant longtemps qu'on finit par les comprendre.</p>
  <p>Crédits : three.js 0.187.0 (licence MIT, © 2010-2026 three.js authors). Tout le reste (créatures, décors, sons, pictogrammes) est fait maison.</p>
  <p style="opacity:.6">Moteur : ${ui.echapper((S.moteur && S.moteur.nom) || '—')}${RF.manquants.length ? ' · en attente : ' + RF.manquants.join(', ') : ''}</p></div>`;
    corps.querySelectorAll('[data-qualite]').forEach((b) => b.addEventListener('click', () => { re.qualite = b.dataset.qualite; appeler(S.moteur, 'qualite', re.qualite); RF.etat.sauver(); remplirGrands(); }));
    corps.querySelectorAll('[data-vitesse]').forEach((b) => b.addEventListener('click', () => { re.vitesse = +b.dataset.vitesse; if (m) m.temps.vitesse = re.vitesse; RF.etat.sauver(); remplirGrands(); }));
    const hab = $('#rf-hab'); hab.addEventListener('input', () => { re.habitants = +hab.value; $('#rf-hab-val').textContent = hab.value; });
    hab.addEventListener('change', () => RF.etat.sauver());
    corps.querySelectorAll('[data-oublier]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.oublier;
      if (confirmer !== v) { confirmer = v; b.textContent = 'Vraiment ? Touche encore'; return; }
      confirmer = null; RF.etat.oublier(v); if (document.body.dataset.village === v) accueil(); remplirGrands();
    }));
    $('#rf-reduit').addEventListener('click', () => { re.mouvementReduit = !re.mouvementReduit; document.body.classList.toggle('reduit', re.mouvementReduit); appeler(S.moteur, 'reglages', { mouvementReduit: re.mouvementReduit }); RF.etat.sauver(); remplirGrands(); });
    $('#rf-photo').addEventListener('click', () => { fermerGrands(); setTimeout(photo, 100); });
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
      f.text().then((t) => { RF.etat.importer(t); $('#rf-sauv-etat').textContent = 'Fichier ouvert.'; fermerGrands(); accueil(); })
        .catch(() => { $('#rf-sauv-etat').textContent = 'Ce fichier ne contient pas de refuge.'; });
    });
    corps.querySelectorAll('[data-pel]').forEach((b) => b.addEventListener('click', () => { pelageChoisi = b.dataset.pel; remplirGrands(); }));
    if (refuge && pelageChoisi) atelier(refuge.creatures.find((c) => c.id === pelageChoisi));
    if (S.moteur && S.moteur.mesures) { const me = appeler(S.moteur, 'mesures'); if (me && $('#rf-mesure')) $('#rf-mesure').textContent = `(${Math.round(me.ips || 0)} images/s, ${me.qualite || ''})`; }
  }
  function atelier(c) {
    const box = $('#rf-pelage'); if (!c || !box) return;
    const p = c.profil;
    box.innerHTML = `${APPARENCE.map(([k, l, lo, hi]) => `<div class="reglage"><span>${l}</span><b></b><input type="range" data-k="${k}" min="${lo}" max="${hi}" step=".01" value="${p[k]}"></div>`).join('')}
<div class="rangee" style="margin:8px 0">Couleurs : <input type="color" data-c="root" value="${p.root}"><input type="color" data-c="mid" value="${p.mid}"><input type="color" data-c="tip" value="${p.tip}"> · seconde : <input type="color" data-c="otherColor" value="${p.otherColor || '#e9d8bd'}"></div>
<p>Poil</p>${puces('poil', NOMS_POIL.map((n, i) => [i, n]), p.furType)}
<p>Motif</p>${puces('motif', NOMS_MOTIF.map((n, i) => [i, n]), p.pattern)}
<p>Robe</p>${puces('robe', NOMS_ROBE.map((n, i) => [i, n]), p.marking)}`;
    const change = () => { c.taille = RF.etat.tailleDe(c); RF.emit('profil:change', { acteurs: [c.id] }); RF.etat.sauver(); };
    box.querySelectorAll('[data-k]').forEach((i) => i.addEventListener('input', () => { p[i.dataset.k] = +i.value; change(); }));
    box.querySelectorAll('[data-c]').forEach((i) => i.addEventListener('input', () => { p[i.dataset.c] = i.value; change(); }));
    for (const [att, cle] of [['poil', 'furType'], ['motif', 'pattern'], ['robe', 'marking']]) {
      box.querySelectorAll(`[data-${att}]`).forEach((b) => b.addEventListener('click', () => { p[cle] = +b.dataset[att]; change(); atelier(c); }));
    }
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
    accueil();
    if (re.realisateur) basculerRealisateur(true);
    requestAnimationFrame(boucle);
    // Crochet d'essai : #essai → window.refugeTest
    if (/essai/.test(location.hash)) window.refugeTest = { RF, S, entrer, changerVue, selectionner, allerVoir, accueil, ouvrirGrands, remplirGrands };
    RF.emit('interface:prete', {});
  }
  RF.ui.entrer = (v, n) => entrer(v, n);
  RF.ui.selectionner = (id) => selectionner(id);
  RF.ui.changerVue = (n, o) => changerVue(n, o);
  RF.ui.accueil = () => accueil();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
