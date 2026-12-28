/* La Note qu'on peut ramasser — la coquille. La matière occupe tout l'écran ; en bas, une molette de note et les
   instruments ; le reste dans un tiroir ; tout s'efface après quelques secondes. Elle ne connaît des bancs que le
   contrat (CONTRAT.md) : un banc absent ou en panne est remplacé par un bouchon. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const noyau = CY.noyau, el = CY.el, borne = CY.borne;
  const doc = document, q = new URLSearchParams(location.search);
  const F_MIN = CY.F_MIN, F_MAX = CY.F_MAX, OCTAVES = Math.log2(F_MAX / F_MIN);
  const REPOS = 6000;

  // ───── les instruments ─────
  const INSTRUMENTS = [
    { id: 'plaque', nom: 'Plaque', titre: 'La plaque', phrase: 'Le sable dessine la note.',
      icone: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 12c4-4 12 4 16 0M12 4c-4 4 4 12 0 16"/>' },
    { id: 'cuve', nom: 'Cuve', titre: 'La cuve', phrase: 'L’eau se plisse et fait des mandalas.',
      icone: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.6"/>' },
    { id: 'verre', nom: 'Verres', titre: 'Les verres', phrase: 'Frotte le bord : le cristal chante.',
      icone: '<path d="M6 3h12c0 6-2 10-6 10S6 9 6 3zM12 13v7M8 21h8M7 7c2 1.4 3-1.4 5 0s3-1.4 5 0"/>' },
    { id: 'flammes', nom: 'Flammes', titre: 'Les flammes', phrase: 'Le feu dessine la vague cachée.',
      icone: '<path d="M3 19h18M6 19c-2-3 0-4 0-7 2 3 2 4 0 7zM12 19c-3-4 0-8 0-14 3 6 3 10 0 14zM18 19c-2-3 0-4 0-7 2 3 2 4 0 7z"/>' },
    { id: 'concert', nom: 'Concert', titre: 'Le concert', phrase: 'La même note, quatre réponses.',
      icone: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>' },
  ];
  const svg = (chemin, classe) => '<svg class="' + (classe || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + chemin + '</svg>';
  const ICONES = {
    pause: '<path d="M9 6v12M15 6v12"/>', jouer: '<path d="M8 5.5l11 6.5-11 6.5z"/>',
    son: '<path d="M4 9.5h3.5L13 5v14l-5.5-4.5H4zM16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11"/>',
    muet: '<path d="M4 9.5h3.5L13 5v14l-5.5-4.5H4zM16.5 9.5l5 5M21.5 9.5l-5 5"/>',
    avant: '<path d="M14.5 6l-6 6 6 6"/>', apres: '<path d="M9.5 6l6 6-6 6"/>',
    reglages: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>',
    fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  };

  function bouchon(info) {
    return {
      id: info.id, nom: info.titre, phrase: info.phrase, bouchon: true,
      creer(hote) {
        const d = el('div', 'cy-bouchon');
        d.innerHTML = svg(info.icone) + '<strong></strong><p>Cet instrument est encore sur l’établi.</p>';
        d.querySelector('strong').textContent = info.titre;
        hote.appendChild(d);
        return {
          taille() {}, image() {}, reglages: () => [], regler() {}, prereglages: () => [], appliquer() {},
          etat: () => ({ v: 1 }), restaurer() {}, actif() {}, photo: () => Promise.resolve(null), detruire() { d.remove(); },
        };
      },
    };
  }

  // ───── construction de la page ─────
  const app = doc.getElementById('cy-app');
  app.innerHTML = `
    <div class="cy-scene"></div>
    <div class="cy-bandeau cy-ui"><h1></h1><p></p></div>
    <button type="button" class="cy-rond cy-plus cy-ui" aria-label="Réglages et préréglages">${svg(ICONES.reglages)}</button>
    <section class="cy-pupitre cy-ui" aria-label="Pupitre">
      <div class="cy-direct"></div>
      <div class="cy-lecture">
        <button type="button" class="cy-rond cy-petit cy-avant" aria-label="Résonance plus grave">${svg(ICONES.avant)}</button>
        <div class="cy-afficheur" aria-live="off"><div><strong class="cy-hz">440</strong><span class="cy-unite">Hz</span><span class="cy-nom">la</span></div><small class="cy-mention"></small></div>
        <button type="button" class="cy-rond cy-petit cy-apres" aria-label="Résonance plus aiguë">${svg(ICONES.apres)}</button>
      </div>
      <div class="cy-molette"><canvas role="slider" tabindex="0" aria-label="Molette de la note" aria-valuemin="${F_MIN}" aria-valuemax="${F_MAX}"></canvas></div>
      <nav class="cy-instruments">
        <button type="button" class="cy-rond cy-marche"></button>
        <div class="cy-onglets" role="tablist" aria-label="Instruments"></div>
        <button type="button" class="cy-rond cy-bouton-son"></button>
      </nav>
    </section>
    <aside class="cy-tiroir" hidden role="dialog" aria-label="Réglages">
      <header><div><h2></h2><p></p></div><button type="button" class="cy-rond cy-fermer" aria-label="Fermer">${svg(ICONES.fermer)}</button></header>
      <div class="cy-contenu"><div class="cy-du-banc"></div><div class="cy-communs"></div></div>
    </aside>
    <div class="cy-bulle" role="status"></div>`;
  const $ = (s) => app.querySelector(s);
  const scene = $('.cy-scene'), pupitre = $('.cy-pupitre'), tiroir = $('.cy-tiroir'), bulle = $('.cy-bulle');
  const hzE = $('.cy-hz'), nomE = $('.cy-nom'), mentionE = $('.cy-mention'), direct = $('.cy-direct');
  const marche = $('.cy-marche'), boutonSon = $('.cy-bouton-son'), onglets = $('.cy-onglets');

  const marges = { haut: 40, bas: 200, gauche: 0, droite: 0 };
  const instances = {};
  let courant = null, moletteTouchee = false, premier = true, ouverture = null, tempsBulle = 0, carnet = null, ecoute = null, pupitreSuites = null;
  let accueil = null, glissade = null, mainA = -1e9;
  const choisie = {};                      // la note que la personne a réglée elle-même, instrument par instrument

  function dire(texte, duree = 2400) {
    bulle.textContent = texte; bulle.classList.add('on');
    clearTimeout(tempsBulle); tempsBulle = setTimeout(() => bulle.classList.remove('on'), duree);
  }

  function mesurerMarges() {
    const h = app.clientHeight;
    // pendant le spectacle le pupitre n'est pas là : seule la barre du voyage occupe le bas
    marges.bas = pupitre.offsetHeight ? Math.max(80, h - pupitre.offsetTop) : 92;
    marges.haut = pupitre.offsetHeight ? Math.min(64, Math.round(h * 0.07)) : 24;
  }
  const plage = () => courant && courant.inst.plage;

  // la note d'ouverture vient du premier instrument affiché ; il peut l'affiner quand ses modes sont prêts
  function poserNoteOuverture() {
    noyau.poser({ freq: courant.inst.noteInitiale() }); ouverture.freq = noyau.molette.freq; molette.recoller();
  }
  // ce que le concert demande à la coquille : la scène, et qu'on lui prête les instruments
  const apiSalle = { scene, marges, ouvrir: (id) => choisir(id), dire: (t, d) => dire(t, d), noteChoisie: () => { moletteTouchee = true; molette.recoller(); },
    glisser: (f, m, apres) => glisser(f, m, apres), choisie: (id) => choisie[id], noteCuve: (i) => noteCuve(i), reamorcer: (i) => reamorcer(i), noteLibre: () => noteLibre(), instanceDe: (id) => instances[id] || creerBanc(INSTRUMENTS.find((i) => i.id === id)) };
  // ───── les réglages repris d'une visite à l'autre (pas la note : on rouvre sur une figure qui se forme) ─────
  const MEMOIRE = 'voyages-cymatique:reglages';
  const PASSAGERS = ['outil', 'loupe', 'onduler', 'auto', 'comparer', 'onde'];
  let memoire = { v: 1, bancs: {} }, ecrit = '';
  try { const m = JSON.parse(localStorage.getItem(MEMOIRE)); if (m && m.v === 1 && m.bancs) memoire = m; } catch (e) { /* mémoire fermée */ }
  function reglagesDe(inst) {
    const o = {};
    try { for (const r of inst.reglages()) if (r.type !== 'action' && !PASSAGERS.includes(r.cle)) o[r.cle] = r.valeur; } catch (e) { console.error(e); }
    return o;
  }
  function reprendre(id, inst) {
    const voulu = memoire.bancs[id];
    if (!voulu) return;
    for (const cle of Object.keys(voulu)) {
      try {
        const actuel = reglagesDe(inst);
        // une plaque dessinée ne se reprend pas ici : elle vit dans le carnet
        if (cle in actuel && actuel[cle] !== voulu[cle] && voulu[cle] !== 'dessin') inst.regler(cle, voulu[cle]);
      } catch (e) { console.error(e); }
    }
  }
  function retenir() {
    for (const id in instances) if (!instances[id].def.bouchon && id !== 'concert') memoire.bancs[id] = reglagesDe(instances[id].inst);
    memoire.muet = CY.son.muet; if (volume != null) memoire.volume = volume;
    const t = JSON.stringify(memoire);
    if (t === ecrit) return;
    try { localStorage.setItem(MEMOIRE, t); ecrit = t; } catch (e) { /* mémoire pleine ou fermée */ }
  }
  function oublier() {
    try { localStorage.removeItem(MEMOIRE); } catch (e) { /* */ }
    removeEventListener('pagehide', retenir); memoire = { v: 1, bancs: {} }; oublie = true;
    location.reload();
  }
  let volume = memoire.volume != null ? memoire.volume : null, oublie = false, depuisRetenue = 0;

  // ───── l'accueil d'un instrument : si la note en cours n'y fait presque rien, elle glisse vers la sienne ─────
  // « suffit » : la réponse de l’instrument suffit à montrer quelque chose dès l’arrivée
  const SEUILS = { plaque: 0.55, verre: 0.45, flammes: 0.5 };
  const reglesCuve = (inst) => { try { return inst.etat().regles || {}; } catch (e) { return {}; } };
  const FREQ_REGIME = { rosace: 44, libre: 44, etoile: 33, soleil: 30, corolle: 27, damier: 30, ecailles: 35, dentelle: 52, tissage: 40, mercure: 24, seuil: 33 };
  const noteCuve = (inst) => 8 * (FREQ_REGIME[reglesCuve(inst).regime] || 44);                // la figure amorcée, sur la molette
  function suffit(id, inst, f) {
    const ici = f * Math.pow(2, CY.octaves(f, inst.plage));
    if (id === 'cuve') return Math.abs(Math.log2((ici * 8) / noteCuve(inst))) < 0.04;
    if (!inst.reponse) return true;
    try { return inst.reponse(ici) >= (SEUILS[id] || 0.45); } catch (e) { console.error(e); return true; }
  }
  // on réamorce la figure de la cuve sans toucher aux réglages de la personne
  function reamorcer(inst) {
    if (!inst || !inst.appliquer) return;
    const avant = reglesCuve(inst), amplitude = noyau.molette.amplitude;
    try {
      inst.appliquer(avant.regime === 'libre' ? 'rosace' : avant.regime || 'rosace');
      for (const cle of ['forme', 'liquide', 'profondeur', 'diametre', 'vue']) if (avant[cle] !== undefined && reglesCuve(inst)[cle] !== avant[cle]) inst.regler(cle, avant[cle]);
    } catch (e) { console.error(e); }
    noyau.regler({ amplitude });
  }
  function glisser(vers, mention, apres) {
    const de = noyau.molette.freq;
    if (mention) dire(mention, 2600);
    if (Math.abs(Math.log2(vers / de)) < 0.004) { glissade = null; if (apres) apres(); return; }
    glissade = { de, vers, t: 0, pose: de, apres };
  }
  function avancerGlissade(dt) {
    const g = glissade;
    if (!g) return;
    if (Math.abs(noyau.molette.freq - g.pose) > 0.5) { glissade = null; return; }      // quelqu'un a repris la note
    g.t += dt;
    const k = Math.min(1, g.t / 1), e = k * k * (3 - 2 * k);
    g.pose = g.de * Math.pow(g.vers / g.de, e);
    noyau.regler({ freq: g.pose, active: true }); molette.recoller();
    if (k >= 1) { glissade = null; if (g.apres) g.apres(); }
  }
  const noteLibre = () => noyau.molette.active && !(pupitreSuites && pupitreSuites.voyage) && !(ecoute && ecoute.source)
    && !noyau.note.composantes.some((c) => c.id !== 'molette' && c.amplitude > 0.1);
  function accueillir(a) {
    if (!courant || courant.info.id !== a.id || courant.def.bouchon || !noteLibre()) return;
    const inst = courant.inst, id = a.id;
    if (inst.resonances && !inst.resonances().length && a.essais < 10 && id !== 'cuve') { accueil = { id, t: 0.2, essais: a.essais + 1 }; return; }
    const apres = id === 'cuve' ? () => reamorcer(inst) : null;
    if (choisie[id] != null) { glisser(choisie[id], Math.abs(Math.log2(choisie[id] / noyau.molette.freq)) > 0.02 ? 'Ta note dans cet instrument' : ''); return; }
    if (suffit(id, inst, noyau.molette.freq)) return;
    const cible = id === 'cuve' ? noteCuve(inst) : inst.noteInitiale ? inst.noteInitiale() : null;
    if (cible) glisser(cible, 'Accordé à cet instrument', apres);
  }
  // la personne a la main sur la note
  function laMain() { mainA = performance.now(); glissade = null; accueil = null; }

  // ───── les programmes d'un instrument se compilent avant qu'on le monte : l'ancien reste affiché et vivant ─────
  const preps = {}; let voulu = null;
  const calme = () => performance.now() - dernierGeste > 3000 && !voulu;
  function preparation(id, urgent) {
    const def = CY.bancs[id];
    if (instances[id] || !def || !def.programmes || !(window.VGL && window.VGL.preparer) || !window.TIRAGE) return null;
    let p = preps[id];
    if (p) { if (urgent) p.w.presser(); return p; }
    const toile = document.createElement('canvas');
    const gl = toile.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: def.profondeur, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      const liste = [], faux = { gl: { createVertexArray: () => null }, programme: (...a) => { liste.push(a); return null; }, texture: () => null, liberer() {} };
      def.programmes(faux); window.TIRAGE.creer(faux, { niveaux: 6 });
      return (preps[id] = { toile, gl, w: window.VGL.preparer(gl, liste, { urgent, calme }) });
    } catch (e) { console.warn(e); return null; }
  }
  // l'image tout de suite, pour qu'aucune toile neuve ne reste vide le temps d'une trame
  function peindre() { try { courant.inst.image(t, 1 / 60); } catch (e) { console.error(e); } }
  // un choix fait du doigt : on ne bascule que quand le nouvel instrument est prêt
  function choisir(id) {
    if (manuel) return ouvrir(id);
    const liste = (id === 'concert' ? INSTRUMENTS.map((i) => i.id) : [id]).map((i) => preparation(i, true)).filter(Boolean);
    for (const b of onglets.children) b.setAttribute('aria-busy', String(liste.length > 0 && b.dataset.banc === id));
    voulu = null;
    if (!liste.length) return ouvrir(id);
    const jeton = (voulu = { id });
    Promise.all(liste.map((p) => p.w.promesse.then(() => window.VGL.apres(p.gl, 1500)))).then(() => { if (voulu === jeton) { ouvrir(id); peindre(); } });
    if (courant) dire('L’instrument se prépare…', 1800);
  }
  function creerBanc(info) {
    let def = CY.bancs[info.id] || bouchon(info);
    const hote = el('div', 'cy-hote'); hote.dataset.banc = info.id; scene.appendChild(hote);
    const ctx = { noyau, son: CY.son, qualite: CY.qualite, reduit: CY.reduit(), compact: false, marges, toile: preps[info.id] && preps[info.id].toile };
    delete preps[info.id];
    if (info.id === 'concert') ctx.app = apiSalle;
    let inst;
    try { inst = def.creer(hote, ctx); }
    catch (e) { console.error(e); hote.textContent = ''; def = bouchon(info); inst = def.creer(hote, ctx); }
    if (!def.bouchon && info.id !== 'concert') reprendre(info.id, inst);
    return (instances[info.id] = { info, def, hote, ctx, inst });
  }
  function tailler() {
    if (!courant) return;
    mesurerMarges();
    try { courant.inst.taille(Math.max(160, app.clientWidth), Math.max(160, app.clientHeight), CY.dpr()); } catch (e) { console.error(e); }
  }
  function ouvrir(id) {
    const info = INSTRUMENTS.find((i) => i.id === id) || INSTRUMENTS[0];
    voulu = null; for (const b of onglets.children) b.removeAttribute('aria-busy');
    if (courant && courant.info.id === info.id) return;
    if (courant) { courant.inst.actif(false); courant.hote.classList.remove('on'); noyau.toutRetirer(0.6); }
    jugerBanc(info.id);                                   // avant de créer : le banc lit la finesse à la naissance
    courant = instances[info.id] || creerBanc(info);
    courant.hote.classList.add('on');
    $('.cy-bandeau h1').textContent = info.titre; $('.cy-bandeau p').textContent = info.phrase;
    for (const b of onglets.children) b.setAttribute('aria-selected', String(b.dataset.banc === info.id));
    refaireDirect();
    if (premier && !moletteTouchee && courant.inst.noteInitiale) { ouverture = { id: info.id, freq: 0 }; poserNoteOuverture(); }
    glissade = null;
    accueil = !premier && info.id !== 'concert' ? { id: info.id, t: 0.3, essais: 0 } : null;
    premier = false;
    tailler();
    courant.inst.actif(true);
    if (info.id === 'concert') tailler();                 // le concert déplace « Ramasser » : les marges ont changé
    molette.resonances();
    if (!tiroir.hidden) remplirTiroir();
    reveiller();
  }

  for (const info of INSTRUMENTS) {
    const b = el('button', 'cy-onglet'); b.type = 'button'; b.dataset.banc = info.id; b.setAttribute('role', 'tab');
    b.innerHTML = svg(info.icone) + '<span></span>'; b.querySelector('span').textContent = info.nom;
    b.onclick = () => choisir(info.id);
    onglets.appendChild(b);
  }

  // les commandes « à portée » du banc ; le reste est dans le tiroir
  $('.cy-plus').onclick = () => ouvrirTiroir(tiroir.hidden);
  function refaireDirect() {
    direct.textContent = '';
    queueMicrotask(() => molette.ajuster());
    let liste = [];
    try { liste = courant.inst.reglages().filter((r) => r.acces === 'direct').slice(0, 4); } catch (e) { console.error(e); }
    for (const r of liste) direct.appendChild(CY.outils.commande(courant.inst, r, () => { if (!tiroir.hidden) remplirTiroir(); }));
    if (carnet && !courant.inst.bouchon && !(courant.def && courant.def.bouchon)) direct.appendChild(carnet.commande());
  }

  // ───── le tiroir ─────
  function ouvrirTiroir(oui) {
    if (!courant) return;
    tiroir.hidden = !oui;
    app.classList.toggle('cy-avec-tiroir', oui);      // rien ne doit se lire à travers le panneau
    if (oui) remplirTiroir();
    reveiller();
  }
  function remplirTiroir() {
    const defile = $('.cy-contenu').scrollTop;
    $('.cy-tiroir h2').textContent = courant.info.titre; $('.cy-tiroir header p').textContent = courant.info.phrase;
    CY.outils.panneau($('.cy-du-banc'), courant.inst, (r) => {
      refaireDirect(); if (r && r.prereglage) { moletteTouchee = true; laMain(); molette.recoller(); } molette.resonances();
      if (r && r.cle === 'dessiner') ouvrirTiroir(false);              // la main doit être libre pour tracer
    });
    $('.cy-contenu').scrollTop = defile;
  }
  function communs() {
    const c = $('.cy-communs'); c.textContent = '';
    if (pupitreSuites || ecoute) {
      const j = el('div', 'cy-groupe'); j.appendChild(el('h3', null, 'Écouter et composer'));
      const bouton = (nom, fn) => { const b = el('button', 'cy-bouton', nom); b.type = 'button'; b.onclick = () => { ouvrirTiroir(false); fn(); }; j.appendChild(b); };
      if (pupitreSuites) { bouton('Le spectacle', () => pupitreSuites.spectacle(1)); bouton('Console des résonances', () => pupitreSuites.ouvrir()); }
      if (ecoute) { bouton('Écouter le micro', () => ecoute.micro()); bouton('Jouer une musique de l’appareil', () => ecoute.choisir()); }
      c.appendChild(j);
      if (ecoute && ecoute.NATURE) {
        const n = el('div', 'cy-groupe'); n.appendChild(el('h3', null, 'Laisser chanter la nature'));
        for (const id in ecoute.NATURE) { const b = el('button', 'cy-bouton', ecoute.NATURE[id]); b.type = 'button'; b.onclick = () => { ouvrirTiroir(false); ecoute.nature(id); }; n.appendChild(b); }
        c.appendChild(n);
      }
    }
    const g = el('div', 'cy-groupe'); g.appendChild(el('h3', null, 'Pour tous les instruments'));
    const faux = {
      regler(cle, v) {
        if (cle === 'volume') { CY.son.regler({ volume: v / 100 }); volume = v; }
        if (cle === 'oublier') oublier();
        if (cle === 'qualite' && juge) { finesse = v; juge.mode(v); appliquerQualite(); }
        if (cle === 'photo') photographier();
        if (cle === 'plein' && window.SOCLE && SOCLE.plein) SOCLE.plein.basculer();
        if (cle === 'voix') { molette.voix = v; }
      },
    };
    const liste = [
      { cle: 'photo', nom: 'Photographier la matière', type: 'action' },
      { cle: 'plein', nom: 'Plein écran', type: 'action' },
      { cle: 'volume', nom: 'Volume (la vibration ne change pas)', type: 'curseur', min: 0, max: 100, pas: 1, valeur: volume != null ? volume : 60, unite: '%' },
      { cle: 'qualite', nom: 'Finesse de l’image', type: 'choix', valeur: 'auto', options: [{ id: 'auto', nom: 'Auto' }, { id: 'beau', nom: 'Beau' }, { id: 'normal', nom: 'Normal' }, { id: 'eco', nom: 'Éco' }] },
    ];
    for (const r of liste) g.appendChild(CY.outils.commande(faux, r));
    g.appendChild(CY.outils.commande(faux, { cle: 'oublier', nom: 'Revenir aux réglages d’origine', type: 'action' }));
    c.appendChild(g);
    const aide = el('div', 'cy-aide');
    aide.innerHTML = '<h3>Comment jouer</h3><p>Fais glisser la molette pour changer de note. Les points de laiton marquent les résonances de l’instrument : la molette s’y arrête toute seule.</p>'
      + '<p>Chaque instrument a ses limites. Quand la note en sort, il l’entend une ou plusieurs octaves plus haut ou plus bas, et c’est écrit sous la fréquence.</p>';
    c.appendChild(aide);
  }
  $('.cy-fermer').onclick = () => ouvrirTiroir(false);
  if (window.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => { if (tiroir.hidden) return false; ouvrirTiroir(false); return true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tiroir.hidden) ouvrirTiroir(false); });

  async function photographier() {
    try {
      const c = await courant.inst.photo(2400);
      if (!c) return dire('Rien à photographier ici pour le moment.');
      if (window.SOCLE && SOCLE.exporter) await SOCLE.exporter(c, 'note-' + courant.info.id + '-' + Math.round(noyau.note.freq) + 'Hz.png', 'image/png');
    } catch (e) { console.error(e); dire('La photo n’a pas pu être faite.'); }
  }

  // ───── la molette ─────
  const molette = (function () {
    const canvas = $('.cy-molette canvas'), g = canvas.getContext('2d');
    let l = 300, h = 60, k = 1, ppo = 150;
    let u = Math.log2(440 / F_MIN), cible = null, vitesse = 0, tenu = null, sale = true;
    let res = [], courbe = new Map(), sig = '';
    const bornerU = (x) => borne(x, 0, OCTAVES);
    const hzDe = (x) => F_MIN * Math.pow(2, x);

    function resonances() {
      res = []; courbe = new Map(); sale = true;
      const inst = courant && courant.inst;
      if (!inst || !inst.resonances) return;
      let liste = [];
      try { liste = inst.resonances() || []; } catch (e) { console.error(e); }
      for (const r of liste) for (let o = -6; o <= 6; o++) {
        const f = r.freq * Math.pow(2, -o);
        if (f >= F_MIN && f <= F_MAX && CY.octaves(f, inst.plage) === o) res.push({ freq: f, force: r.force == null ? 0.6 : r.force });
      }
      // un instrument peut en avoir des dizaines : on garde les plus fortes, espacées d'au moins un quart de ton
      res.sort((a, b) => b.force - a.force);
      const gardees = [];
      for (const r of res) if (gardees.every((x) => Math.abs(Math.log2(x.freq / r.freq)) > 0.075)) gardees.push(r);
      res = gardees.sort((a, b) => a.freq - b.freq);
    }
    // les crans doux : tout près d'une résonance, la molette s'y pose
    function coller(f) {
      let meilleur = null, d = 1;
      for (const r of res) { const x = Math.abs(Math.log2(f / r.freq)); if (x < d && r.force > 0.04) { d = x; meilleur = r; } }
      if (!meilleur) return f;
      const t = borne((d - 0.007) / 0.017, 0, 1), w = 1 - t * t * (3 - 2 * t);
      return f * Math.pow(meilleur.freq / f, w);
    }
    function jouer() {
      moletteTouchee = true; laMain();
      noyau.regler({ freq: coller(hzDe(u)), active: true });
      noyau.geste(); sale = true;
    }
    function aller(f) { laMain(); cible = bornerU(Math.log2(f / F_MIN)); vitesse = 0; moletteTouchee = true; noyau.geste(); }
    function voisine(sens) {
      const f = noyau.note.freq;
      const liste = res.filter((r) => r.force > 0.04 && (sens > 0 ? r.freq > f * 1.004 : r.freq < f / 1.004));
      const r = sens > 0 ? liste[0] : liste[liste.length - 1];
      aller(r ? r.freq : f * Math.pow(2, sens / 12));
    }
    canvas.addEventListener('pointerdown', (e) => {
      tenu = { id: e.pointerId, x: e.clientX, x0: e.clientX, bouge: 0, t: e.timeStamp };
      vitesse = 0; cible = null; u = Math.log2(noyau.note.freq / F_MIN);
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      noyau.geste();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!tenu || e.pointerId !== tenu.id) return;
      const dx = e.clientX - tenu.x, t = e.timeStamp;
      tenu.bouge += Math.abs(dx); tenu.x = e.clientX;
      const du = -dx / ppo;
      vitesse = vitesse * 0.6 + (du / Math.max(0.008, (t - tenu.t) / 1000)) * 0.4; tenu.t = t;
      u = bornerU(u + du);
      if (tenu.bouge > 4) jouer();
    });
    const lacher = (e) => {
      if (!tenu || e.pointerId !== tenu.id) return;
      if (tenu.bouge <= 6 && e.type === 'pointerup') {           // un toucher : aller là
        const b = canvas.getBoundingClientRect();
        aller(coller(hzDe(bornerU(u + (e.clientX - b.left - l / 2) / ppo))));
      }
      if (e.timeStamp - tenu.t > 90) vitesse = 0;
      tenu = null;
    };
    canvas.addEventListener('pointerup', lacher); canvas.addEventListener('pointercancel', lacher);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); cible = null; u = bornerU(Math.log2(noyau.note.freq / F_MIN) + (e.deltaY || e.deltaX) * 0.0005); jouer(); }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { u = bornerU(Math.log2(noyau.note.freq / F_MIN) + (e.key === 'ArrowRight' ? 1 : -1) / 96); moletteTouchee = true; laMain(); noyau.regler({ freq: hzDe(u) }); noyau.geste(); e.preventDefault(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { voisine(e.key === 'ArrowUp' ? 1 : -1); e.preventDefault(); }
    });
    $('.cy-avant').onclick = () => voisine(-1);
    $('.cy-apres').onclick = () => voisine(1);

    const reponses = (f, budget) => {
      const inst = courant && courant.inst;
      if (!inst || !inst.reponse) return null;
      const cle = Math.round(Math.log2(f) * 192);
      let v = courbe.get(cle);
      if (v === undefined) {
        if (budget.n <= 0) { sale = true; return null; }
        budget.n--;
        const fq = Math.pow(2, cle / 192);
        try { v = inst.reponse(fq * Math.pow(2, CY.octaves(fq, inst.plage))); } catch (e) { v = null; }
        courbe.set(cle, v);
      }
      return v;
    };

    function dessiner() {
      sale = false;
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, l, h);
      const mi = l / 2, u0 = u - mi / ppo;
      const xDe = (f) => mi + (Math.log2(f / F_MIN) - u) * ppo;
      // la courbe de réponse de l'instrument
      const budget = { n: 90 };
      g.beginPath(); g.moveTo(0, h);
      let trace = false;
      for (let x = 0; x <= l + 2; x += 2) {
        const uu = u0 + x / ppo, v = uu < 0 || uu > OCTAVES ? 0 : reponses(hzDe(uu), budget);
        if (v != null) trace = true;
        g.lineTo(x, h - 3 - (v || 0) * h * 0.62);
      }
      if (trace) {
        g.lineTo(l + 2, h);
        const deg = g.createLinearGradient(0, h * 0.3, 0, h);
        deg.addColorStop(0, 'rgba(233,185,106,.42)'); deg.addColorStop(1, 'rgba(233,185,106,.04)');
        g.fillStyle = deg; g.fill();
        g.strokeStyle = 'rgba(247,213,150,.55)'; g.lineWidth = 1; g.stroke();
      }
      // graduations : les douze demi-tons de chaque octave
      const m0 = Math.ceil(12 * Math.log2(hzDe(Math.max(0, u0)) / 440)), m1 = Math.floor(12 * Math.log2(hzDe(Math.min(OCTAVES, u0 + l / ppo)) / 440));
      for (let m = m0; m <= m1; m++) {
        const x = xDe(440 * Math.pow(2, m / 12)), la = ((m % 12) + 12) % 12 === 0, dod = ((m % 12) + 12) % 12 === 3;
        g.fillStyle = la || dod ? 'rgba(242,230,207,.55)' : 'rgba(242,230,207,.2)';
        g.fillRect(x - 0.5, 14, 1, la || dod ? 11 : 6);
      }
      g.font = '11px ' + 'var(--v-sans)'; g.font = '11px "Voyages Sans", system-ui, sans-serif';
      g.textAlign = 'center'; g.fillStyle = 'rgba(242,230,207,.62)';
      let dernier = -99;
      for (const f of [30, 50, 70, 100, 150, 220, 300, 440, 600, 880, 1200, 1760]) {
        const x = xDe(f);
        if (x < -20 || x > l + 20 || x - dernier < 30) continue;
        g.fillText(String(f), x, 10); dernier = x;
      }
      // les résonances : des points de laiton
      for (const r of res) {
        const x = xDe(r.freq);
        if (x < -6 || x > l + 6 || r.force <= 0.04) continue;
        g.beginPath(); g.arc(x, 31, 1.6 + 2.4 * r.force, 0, Math.PI * 2);
        g.fillStyle = '#e9b96a'; g.fill();
      }
      // les bords s'effacent, l'aiguille reste
      g.globalCompositeOperation = 'destination-in';
      const bord = g.createLinearGradient(0, 0, l, 0);
      bord.addColorStop(0, 'rgba(0,0,0,0)'); bord.addColorStop(0.16, '#000'); bord.addColorStop(0.84, '#000'); bord.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = bord; g.fillRect(0, 0, l, h);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(255,214,140,.16)'; g.fillRect(mi - 4, 12, 8, h - 12);
      g.fillStyle = '#ffe3ad'; g.fillRect(mi - 1, 12, 2, h - 12);
    }

    return {
      resonances, aller, voisine, coller,
      ajuster() { const c = canvas.clientWidth; if (c && Math.abs(c - l) > 1) { this.taille(); dessiner(); } },
      recoller() { u = bornerU(Math.log2(noyau.molette.freq / F_MIN)); cible = null; vitesse = 0; sale = true; },
      get tenue() { return !!tenu; },
      taille() {
        l = canvas.clientWidth || 300; h = canvas.clientHeight || 60; k = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.round(l * k); canvas.height = Math.round(h * k);
        ppo = borne(l / 2.5, 130, 250); sale = true;
      },
      image(dt) {
        if (!tenu) {
          if (cible != null) {
            u += (cible - u) * (1 - Math.exp(-dt / 0.09));
            if (Math.abs(cible - u) < 0.001) { u = cible; cible = null; }
            noyau.regler({ freq: hzDe(u), active: true }); sale = true;
          } else if (Math.abs(vitesse) > 0.04) {
            u = bornerU(u + vitesse * dt); vitesse *= Math.exp(-dt / 0.28);
            if (Math.abs(vitesse) <= 0.04) u = Math.log2(coller(hzDe(u)) / F_MIN);
            noyau.regler({ freq: coller(hzDe(u)), active: true }); noyau.geste(); sale = true; mainA = performance.now();
          } else {
            // la note a changé ailleurs (verre frotté, balayage, préréglage) : la molette suit
            const v = bornerU(Math.log2(noyau.note.freq / F_MIN));
            if (Math.abs(v - u) > 0.0004) { u = v; sale = true; }
          }
        }
        if (sale) dessiner();
      },
    };
  })();

  // ───── lecture de la note, boutons ─────
  let vuTexte = '', vuePlage = '';
  function afficher() {
    const n = noyau.note, f = n.freq, o = CY.octaves(f, plage()), nom = CY.nomNote(f);
    const cle = f.toFixed(1) + '|' + o + '|' + noyau.molette.active;
    if (cle === vuTexte) return;
    vuTexte = cle;
    hzE.textContent = f < 100 ? f.toFixed(1).replace('.', ',') : String(Math.round(f));
    nomE.textContent = nom.nom;
    mentionE.textContent = o ? 'ici ' + CY.mention(o) + ' : ' + Math.round(f * Math.pow(2, o)) + ' Hz' : '';
    const c = $('.cy-molette canvas');
    c.setAttribute('aria-valuenow', String(Math.round(f))); c.setAttribute('aria-valuetext', Math.round(f) + ' hertz, ' + nom.nom);
  }
  function majBoutons() {
    marche.innerHTML = svg(noyau.molette.active ? ICONES.pause : ICONES.jouer);
    marche.setAttribute('aria-label', noyau.molette.active ? 'Arrêter la note' : 'Faire vibrer');
    marche.setAttribute('aria-pressed', String(noyau.molette.active));
    boutonSon.innerHTML = svg(CY.son.muet ? ICONES.muet : ICONES.son);
    boutonSon.setAttribute('aria-label', CY.son.muet ? 'Remettre le son' : 'Couper le son');
    boutonSon.setAttribute('aria-pressed', String(!CY.son.muet));
    vuTexte = '';
  }
  marche.onclick = () => { noyau.regler({ active: !noyau.molette.active }); noyau.geste(); moletteTouchee = true; majBoutons(); };
  boutonSon.onclick = () => { CY.son.regler({ muet: !CY.son.muet }); if (!CY.son.muet) noyau.geste(); majBoutons(); dire(CY.son.muet ? 'Son coupé : la vibration continue.' : 'Le son revient au premier geste.', 1600); };

  // ───── l'interface s'efface ─────
  let dernierGeste = performance.now(), doigtMatiere = null;
  function reveiller() { dernierGeste = performance.now(); app.classList.remove('cy-repos'); }
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;                                   // un geste rejoué ne réveille pas l'interface
    CY.son.reveiller();
    const surMatiere = scene.contains(e.target);
    if (surMatiere) { noyau.geste(); doigtMatiere = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (!tiroir.hidden) ouvrirTiroir(false); }
    reveiller();
  }, true);
  addEventListener('pointermove', (e) => {
    if (doigtMatiere && e.pointerId === doigtMatiere.id) {
      noyau.geste(); dernierGeste = performance.now();
      if (Math.hypot(e.clientX - doigtMatiere.x, e.clientY - doigtMatiere.y) > 14) app.classList.add('cy-geste');   // on s'écarte pendant qu'on joue
    } else if (!scene.contains(e.target)) { if (e.buttons) noyau.geste(); reveiller(); }
    else if (e.pointerType === 'mouse') reveiller();
  }, true);
  const fin = (e) => { if (doigtMatiere && e.pointerId === doigtMatiere.id) { doigtMatiere = null; app.classList.remove('cy-geste'); reveiller(); } };
  addEventListener('pointerup', fin, true); addEventListener('pointercancel', fin, true);
  addEventListener('keydown', reveiller, true);

  // ───── qualité ─────
  /* un juge par instrument : les flammes ou le concert, plus lourds, ne font plus baisser la finesse des verres et de la plaque */
  let juge = null, finesse = 'auto';
  const juges = {};
  function poserQualite() { CY.qualite.niveau = juge.niveau; CY.qualite.index = ['eco', 'normal', 'beau'].indexOf(juge.niveau); CY.qualite.echelle = juge.echelle; }
  function appliquerQualite() {
    if (!juge) return;
    poserQualite();
    tailler();
  }
  function jugerBanc(id) {
    if (!window.QUALITE || manuel) return;
    if (!juges[id]) {
      /* plancher : sous 0,72 de définition l'image est floue sur la tablette (le concert, aux quatre contextes, garde le sien) */
      const j = window.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-cymatique-' + id, mode: finesse, echelleMin: id === 'concert' ? 0.6 : 0.72, surChange: () => { if (juge === j) appliquerQualite(); } });
      juges[id] = j;
    }
    juge = juges[id];
    if (juge.mode() !== finesse) juge.mode(finesse);
    poserQualite();
  }
  const manuel = q.has('manuel');

  // ───── événements du noyau ─────
  noyau.sur('message', (m) => dire(m.texte));
  noyau.sur('reglages', (d) => { if (courant && d.banc === courant.info.id) { refaireDirect(); if (!tiroir.hidden) remplirTiroir(); mesurerMarges(); } });
  noyau.sur('resonances', (d) => {
    if (!courant || d.banc !== courant.info.id) return;
    if (ouverture && ouverture.id === d.banc && !moletteTouchee && !noyau.touche && noyau.molette.freq === ouverture.freq) poserNoteOuverture();
    molette.resonances();
  });

  // ───── la boucle unique ─────
  let t = 0, dernier = null, raf = 0, indice = false;
  function pas(dt) {
    t += dt;
    noyau.avancer(dt);
    // la note ramassée : ce qu'un verre a chanté reste sur la molette
    const d = noyau.note.composantes[0];
    // (pas pendant le spectacle : un cristal qui s'éteint écraserait la note de l'étape suivante)
    if (d && d.id.indexOf('verre') === 0 && !(pupitreSuites && pupitreSuites.voyage)) { noyau.regler({ freq: d.freq }); moletteTouchee = true; laMain(); if (courant) choisie[courant.info.id] = d.freq; }
    CY.son.image(dt);
    if (accueil) { accueil.t -= dt; if (accueil.t <= 0) { const a = accueil; accueil = null; accueillir(a); } }
    avancerGlissade(dt);
    if (courant && !glissade && performance.now() - mainA < 1500) choisie[courant.info.id] = noyau.molette.freq;
    // la plage d'un instrument peut changer (registre de l'eau) : on relit ses crans et sa courbe
    const pl = plage(), clePlage = pl ? pl.min + ':' + pl.max : '';
    if (clePlage !== vuePlage) { vuePlage = clePlage; molette.resonances(); vuTexte = ''; }
    if (ecoute) ecoute.image(dt);
    depuisRetenue += dt;
    if (depuisRetenue > 2 && !oublie && !(pupitreSuites && pupitreSuites.voyage)) { depuisRetenue = 0; retenir(); }
    if (pupitreSuites) pupitreSuites.image(dt);
    molette.image(dt);
    afficher();
    if (courant && !(carnet && carnet.ouvert) && !(pupitreSuites && pupitreSuites.ouvert)) try { courant.inst.image(t, dt); }
    catch (e) { if (!courant.enPanne) { courant.enPanne = true; console.error(e); } }
    const libre = tiroir.hidden && !molette.tenue && !doigtMatiere;
    if (carnet && carnet.nombre === 0 && !indice && t > 24 && !manuel) { indice = true; dire('Appuie longuement sur la matière pour ramasser son empreinte.', 5000); }
    if (libre && performance.now() - dernierGeste > REPOS && !manuel) app.classList.add('cy-repos');
  }
  function boucle(ms) {
    raf = requestAnimationFrame(boucle);
    const dt = dernier == null ? 1 / 60 : Math.min(0.5, (ms - dernier) / 1000);
    dernier = ms;
    pas(dt);
    if (juge && !(window.VGL && window.VGL.enTravail && window.VGL.enTravail())) juge.image();
  }

  // le pupitre change de hauteur (commandes qui passent à la ligne, grille élargie) : la molette et le sujet suivent
  if (window.ResizeObserver && !manuel) {
    let hVu = 0, lVu = 0;
    new ResizeObserver(() => {
      const c = $('.cy-molette canvas');
      if (c.clientWidth && Math.abs(c.clientWidth - lVu) > 1) { lVu = c.clientWidth; molette.taille(); }
      if (pupitre.offsetHeight && Math.abs(pupitre.offsetHeight - hVu) > 6) { hVu = pupitre.offsetHeight; tailler(); if (courant) peindre(); }
    }).observe(pupitre);
    new ResizeObserver(() => molette.taille()).observe($('.cy-molette canvas'));
  }
  let tempsTaille = 0;
  function redimensionner() { molette.taille(); tailler(); if (courant) peindre(); }
  addEventListener('resize', () => { redimensionner(); clearTimeout(tempsTaille); tempsTaille = setTimeout(redimensionner, 250); });
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { cancelAnimationFrame(raf); if (courant) courant.inst.actif(false); CY.son.actif(false); }
    else { if (courant) courant.inst.actif(true); CY.son.actif(true); dernier = null; if (!manuel) raf = requestAnimationFrame(boucle); }
  });
  if (window.SOCLE && SOCLE.veille) SOCLE.veille.garder();

  // ───── ouverture ─────
  if (volume != null) CY.son.regler({ volume: volume / 100 });
  if (memoire.muet) CY.son.regler({ muet: true });
  addEventListener('pagehide', retenir);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden && !oublie) retenir(); });
  if (q.get('f')) { moletteTouchee = true; noyau.regler({ freq: +q.get('f') }); }
  majBoutons();
  molette.taille();
  // on ouvre sur la plaque ; tant qu'elle n'est pas là, sur le premier instrument présent
  const depart = q.get('banc') || (INSTRUMENTS.find((i) => CY.bancs[i.id] && i.id === 'plaque') || INSTRUMENTS.find((i) => CY.bancs[i.id]) || INSTRUMENTS[0]).id;
  noyau.poser({});
  // le carnet, l'écoute et la console se branchent avant l'ouverture : des commandes en dépendent
  const api = {
    racine: app, scene, marges, dire, tiroir: ouvrirTiroir, ouvrir, instanceDe: apiSalle.instanceDe,
    nom: (id) => (INSTRUMENTS.find((i) => i.id === id) || {}).titre || id,
    retailler: () => tailler(),
    // une planche rouverte : sa note est celle de la personne, rien ne doit la déplacer
    noteDeLaPersonne(id, f) { choisie[id] = f; accueil = null; glissade = null; moletteTouchee = true; },
    noteChoisie() { moletteTouchee = true; molette.recoller(); molette.resonances(); majBoutons(); if (courant) refaireDirect(); },
    get instance() { return courant && courant.inst; },
    get courant() { return courant && courant.info.id; },
  };
  if (CY.carnet) carnet = CY.carnet(api);
  if (CY.ecoute) ecoute = CY.ecoute(api);
  if (CY.console) pupitreSuites = CY.console(api);
  communs();
  // à la première ouverture aussi : la page reste vivante pendant que la carte travaille ; puis les voisins, au repos
  const premiere = () => { ouvrir(depart); molette.recoller(); if (!manuel) setTimeout(() => { for (const i of INSTRUMENTS) preparation(i.id, false); }, 2500); };
  const pA = manuel ? null : preparation(depart, true);
  if (pA) pA.w.promesse.then(() => window.VGL.apres(pA.gl, 1500)).then(() => { if (!courant) { premiere(); peindre(); } });
  else premiere();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(redimensionner);
  if (!manuel) raf = requestAnimationFrame(boucle);

  CY.app = {
    ouvrir, tiroir: ouvrirTiroir, dire, molette,
    get carnet() { return carnet; },
    get ecoute() { return ecoute; },
    get console() { return pupitreSuites; },
    get courant() { return courant && courant.info.id; },
    get instance() { return courant && courant.inst; },
    instances, marges,
  };
  window.__cy = {
    noyau, app: CY.app,
    get instance() { return courant && courant.inst; },
    avancer(s, h = 1 / 60) { const n = Math.max(1, Math.round(s / h)); for (let i = 0; i < n; i++) pas(h); },
    figer() { cancelAnimationFrame(raf); },
  };
})();
