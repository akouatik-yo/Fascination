/* Fourmilière — coquille et interface unique (dernier script chargé : il démarre tout).
   La navigation est celle des menus communs (fo-menu.js, chargé après). Ici : scènes, tiroirs (expérience en cours, écoute),
   légende vivante, journal du terrain, fiche « Ma fourmi », feuilles (atlas, journal, à propos), voyage automatique par la
   brique régie (ETATS.lireSuite), régie en direct, clavier, interface discrète. Le moteur (FOU.creer) dessine tout le monde.
   Points d'accroche pour les autres fichiers : FOU.IF = { panneau, ouvrirScene, sceneDisponible, toast, legende, … } (lu par fo-fiches.js).
   Rien n'est copié dans le stockage local hormis les réglages et, si tu le demandes, ta colonie (quelques octets, sous try). */
(function (FOU) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
  const G = {
    get REGIE() { try { return REGIE; } catch (e) { return null; } },
    get ETATS() { try { return ETATS; } catch (e) { return null; } },
    get IMAGES() { try { return IMAGES_FO; } catch (e) { return null; } },
  };

  const ICONES = {
    regarder: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    outils: 'M9 20v-9a2 2 0 0 1 4 0v3l5 1v5zM6 6l2 2M5 11h2M17 6l-2 2',
    experiences: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8',
    ecouter: 'M8 9a4 4 0 1 1 8 0c0 3-3 4-3 7a2.5 2.5 0 0 1-5 0M4.5 6.5a9 9 0 0 0 0 8M19.5 6.5a9 9 0 0 1 0 8',
    fiche: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 1 2-2h13M8 7h7M8 10h5',
    son: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
    muet: 'M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6',
    reglages: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
    plein: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    fermer: 'M6 6l12 12M18 6L6 18',
    lecture: 'M7 5l12 7-12 7z', pause: 'M8 5v14M16 5v14',
    voyage: 'M3 18c4-1 5-9 9-9s5 8 9 9M12 9V4M9 6l3-2 3 2',
    info: 'M12 8v.5M12 11v6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    regie: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    journal: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
    photo: 'M4 8h3l2-3h6l2 3h3v11H4zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
    fourmi: 'M12 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 18a3 3.5 0 1 0 0-7 3 3.5 0 0 0 0 7zM10 8L6 5M14 8l4-3M10 12l-5 1M14 12l5 1M10 15l-4 4M14 15l4 4',
    // outils
    sucre: 'M5 9l7-4 7 4v8l-7 4-7-4zM5 9l7 4 7-4M12 13v8',
    miel: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11zM9.5 14a2.5 2.5 0 0 0 2.5 2.5',
    graines: 'M8 4c-3 3-3 8 0 12 3-1 5-5 3-12zM16 9c-2.5 2.5-2 6.5 1 9 2-3 1.5-6.5-1-9z',
    proie: 'M12 8a3 4 0 1 0 0 8 3 4 0 0 0 0-8zM9 6l-3-2M15 6l3-2M9 11H4M15 11h5M9 15l-4 3M15 15l4 3',
    feuille: 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l9-9',
    brindille: 'M4 20L20 4M12 12l5 1M9 15l-1 5',
    caillou: 'M5 16l2-6 6-3 5 4 1 5-4 3H8z',
    bouchon: 'M6 8h12v10H6zM9 8V5h6v3',
    gomme: 'M4 15l7-9 7 7-5 5H8zM8 13l6 6',
    doigt: 'M9 20v-9a2 2 0 0 1 4 0v3l5 1v5z',
    pluie: 'M7 14a5 5 0 1 1 9-3 3.5 3.5 0 0 1 0 7H8M9 20l1-2M13 20l1-2M17 20l1-2',
    traceur: 'M12 3s5 5.5 5 9a5 5 0 0 1-10 0c0-3.5 5-9 5-9zM10 12h4M12 10v4',
  };
  const ic = (n) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONES[n] || '') + '"/></svg>';
  const NOMS_MODES = { regarder: 'Regarder', outils: 'Outils', experiences: 'Expériences', ecouter: 'Écouter', fiche: 'Fiche' };
  const OUTILS = {
    regarder: ['Regarder', 'Touche une fourmi pour savoir qui elle est. Glisse pour te déplacer, pince ou roule pour zoomer.'],
    sucre: ['Sucre', 'Touche le sol pour poser du sucre. Les éclaireuses finiront par le trouver.'],
    miel: ['Miel', 'Une flaque de miel, qui dure : tout le monde s’y retrouve.'],
    graines: ['Graines', 'Quelques graines à emporter, pour celles qui les récoltent.'],
    proie: ['Proie', 'Un petit insecte mort, trop lourd pour une seule fourmi.'],
    feuille: ['Feuille', 'Une feuille fraîche : les coupeuses viennent la découper.'],
    brindille: ['Brindille', 'Une brindille en travers d’un passage.'],
    caillou: ['Caillou', 'Un obstacle à contourner, un abri à découvrir.'],
    bouchon: ['Bouchon', 'Touche une entrée pour la boucher ; touche encore pour la rouvrir.'],
    gomme: ['Gomme', 'Glisse sur une piste pour effacer son odeur et regarde la suite.'],
    doigt: ['Doigt', 'Ton doigt fait peur : les fourmis qui sentent le danger donnent l’alarme.'],
    pluie: ['Pluie', 'Touche le sol : une averse locale tombe.'],
    traceur: ['Goutte marquée', 'Une goutte de sucre marquée : suis-la de bouche en bouche.'],
  };

  // ═══════════ Réglages (seul contenu gardé en local : quelques octets) ═══════════
  const CLE = 'fourmiliere:reglages', CLE_COLONIE = 'fourmiliere:colonie:';
  const R = { ambiance: 'jour', cycle: true, dureeJour: 12, evenements: true, population: 1, taille: 2, etiquettes: true, chimie: false, vitesse: 1, qualite: 'auto', son: false, discret: false, garder: false };
  try { Object.assign(R, JSON.parse(localStorage.getItem(CLE) || '{}')); } catch (e) { /* stockage indisponible */ }
  let tSauve = 0;
  const sauver = () => { clearTimeout(tSauve); tSauve = setTimeout(() => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (e) { /* stockage indisponible */ } }, 300); };

  // ═══════════ Scènes ═══════════
  let SCENES = [];
  function construireScenes() { SCENES = (FOU.ORDRE_SCENES || Object.keys(FOU.SCENES || {})).filter((id) => FOU.SCENES[id]).map((id) => Object.assign({ id }, FOU.SCENES[id])); }
  const sceneDe = (id) => SCENES.find((s) => s.id === id) || null;
  const sceneDisponible = (id) => !!sceneDe(id) && typeof FOU.creer === 'function';
  const imageDe = (s) => { const I = G.IMAGES; if (!I || !s.vignette) return ''; const k = Object.keys(s.vignette)[0], u = I[k] && I[k][s.vignette[k]]; return u && u !== 'data:,' ? u : ''; };
  const TEINTE_SCENE = { jardin: '#5a3a1c', prairie: '#5a5a24', canopee: '#1d3a2a', bivouac: '#3a3a1c', pont: '#4a3e2c', frontiere: '#6a5f4a', europe: '#4c4a22', tropiques: '#24331f', rencontres: '#3a2c4a' };
  const fond = (s) => { const u = imageDe(s); return u ? "background-image:url('" + u + "')" : 'background:' + (TEINTE_SCENE[s.id] || '#3a2a14'); };

  // ═══════════ Petits outils d'interface ═══════════
  let tToast = 0;
  function toast(t, ms = 2600) { const el = $('fo-toast'); if (!el || !t) return; el.textContent = t; el.classList.add('visible'); clearTimeout(tToast); tToast = setTimeout(() => el.classList.remove('visible'), ms); }
  let tLeg = 0, legTexte = '';
  function legende(t, ms = 6500) { const el = $('fo-legende'); if (!el) return; if (!t) { el.classList.remove('visible'); return; } if (t !== legTexte) { el.textContent = t; legTexte = t; } el.classList.add('visible'); clearTimeout(tLeg); if (ms) tLeg = setTimeout(() => { el.classList.remove('visible'); legTexte = ''; }, ms); }
  function bouton(html, titre, fn, cls) { const b = document.createElement('button'); b.innerHTML = html; if (titre) { b.title = titre; b.setAttribute('aria-label', titre); } if (cls) b.className = cls; b.onclick = fn; return b; }
  const rang = (...els) => { const r = document.createElement('div'); r.className = 'rang'; r.append(...els); return r; };

  // ═══════════ Feuille (atlas, journal, réglages, à propos) ═══════════
  let feuilleCle = '', focusAvant = null;
  function panneau(titre, html, cle, sombre) {
  /* dans les menus communs, la page de papier est le contenu d’une grande feuille du noyau : elle ne passe sous aucune rangée */
  const M = window.MENU && window.MENU.courant;
  if (M) {
   const b = document.createElement('div'); b.className = 'fo-feuille ouverte dans-menu' + (sombre ? ' sombre' : '');
   b.innerHTML = '<div class="fo-feuille-corps">' + html + '</div>';
   M.feuille({ id: 'fo-' + (cle || 'feuille'), titre, large: true, cote: 'gauche', contenu: b, fermer: () => { feuilleCle = ''; } });
   feuilleCle = cle || 'feuille'; return b.firstChild;
  }
    const f = $('fo-feuille'); if (!f) return null;
    if (!feuilleCle) focusAvant = document.activeElement;
    feuilleCle = cle || 'feuille'; f.classList.toggle('sombre', !!sombre);
    $('fo-feuille-titre').textContent = titre;
    const c = $('fo-feuille-corps'); c.innerHTML = html; c.scrollTop = 0;
    f.classList.add('ouverte'); $('fo-cache-feuille').classList.add('visible');
    setTimeout(() => $('fo-feuille-fermer').focus({ preventScroll: true }), 60);
    return c;
  }
  function fermerPanneau() {
    if (!feuilleCle) return false; feuilleCle = ''; if (window.MENU && MENU.courant) { MENU.courant.fermerFeuille(); return true; }
    $('fo-feuille').classList.remove('ouverte'); $('fo-cache-feuille').classList.remove('visible');
    if (focusAvant && focusAvant.focus) focusAvant.focus({ preventScroll: true }); return true;
  }

  // ═══════════ Le moteur ═══════════
  let inst = null, scene = null, mode = 'regarder', cv = null, ov = null, dernierStats = null, desabo = [];
  const moteurPret = () => typeof FOU.creer === 'function';
  const essayer = (f, m) => { try { return f(); } catch (e) { if (m) console.warn('[' + m + ']', e); return undefined; } };

  let enPause = false;
  const prevenir = () => { try { document.dispatchEvent(new CustomEvent('fourmiliere:etat')); } catch (e) { /* ancien navigateur */ } };
  function nouveauxCanevas() {
    const hote = $('fo-scene'); hote.innerHTML = '';
    cv = document.createElement('canvas'); cv.id = 'fo-cv'; ov = document.createElement('canvas'); ov.id = 'fo-ov'; ov.className = 'fo-sur';
    hote.append(cv, ov);
  }
  function detruireInst() {
    for (const f of desabo) essayer(f); desabo = [];
    if (inst) { essayer(() => inst.arreter && inst.arreter()); essayer(() => inst.detruire && inst.detruire(), 'detruire'); inst = null; }
    if (cv) essayer(() => { const gl = cv.getContext('webgl2'); const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); });
  }
  function brancher() {
    desabo.push(inst.sur('stats', surStats), inst.sur('evenement', surEvenement), inst.sur('choix', surChoix), inst.sur('vue', prevenir), inst.sur('fin', (d) => { if (d && d.experience) toast('Expérience terminée.'); }));
  }
  // Android peut reprendre le contexte WebGL : on refait le moteur sur la même scène, avec la colonie telle qu'elle était.
  let garde = null;
  function garderContexte() {
    if (garde) { garde.detruire(); garde = null; }
    if (!window.SOCLE || !SOCLE.gardeGL || !cv) return;
    garde = SOCLE.gardeGL(cv, {
      perdu() { essayer(() => inst && inst.arreter && inst.arreter()); },
      restaure() {
        const id = scene && scene.id, etat = essayer(() => inst.exporter()), vue = etat && etat.vue;
        if (!id) return;
        detruireInst(); creerInst(id, vue || undefined);
        if (etat) essayer(() => inst.importer(etat));
      },
    });
  }
  function creerInst(id, vue) {
    const s = sceneDe(id);
    nouveauxCanevas();
    inst = FOU.creer({ canvas: cv, overlay: ov }, { scene: id, qualite: R.qualite === 'auto' ? 'auto' : +R.qualite, graine: (Math.random() * 1e9) | 0, ambiance: R.ambiance, vue: vue || (s && s.vue) || 'terrain', pointeurs: true });
    brancher(); enPause = false; reglagesVersMoteur(true);
    if (R.garder) reprendreColonie(id);
    inst.demarrer && inst.demarrer();
    garderContexte();
  }
  function reglagesVersMoteur(depart) {
    if (!inst) return;
    const r = (k, v) => essayer(() => inst.regler(k, v));
    r('ambiance', R.ambiance); r('qualite', R.qualite === 'auto' ? 'auto' : +R.qualite); r('duree-jour', R.dureeJour); r('evenements', R.evenements);
    r('population', R.population); r('etiquettes', R.etiquettes); r('chimie', R.chimie); r('vitesse', R.vitesse);
    if (depart) { // le jour doré : on démarre en fin d'après-midi, puis la journée suit son cours
      if (R.cycle) { r('cycle', false); r('heure', 17.4); setTimeout(() => r('cycle', true), 250); } else r('cycle', false);
    } else r('cycle', R.cycle);
  }

  // ═══════════ Évènements du moteur ═══════════
  const JOURNAL = []; let dernierLeg = 0, nbJournal = 0;
  const hhmm = (h) => { const H = Math.floor(h) % 24, M = Math.floor((h - Math.floor(h)) * 60); return H + ' h ' + String(M).padStart(2, '0'); };
  function surStats(et) {
    dernierStats = et; if (!et) return;
    const hor = $('fo-horloge'); let n = 0, d = 0; for (const k of Object.keys(et.especes || {})) { n += et.especes[k].ouvrieres || 0; d += et.especes[k].dehors || 0; }
    hor.innerHTML = '<b>Jour ' + (et.jour || 1) + '</b> · ' + hhmm(et.heure || 0) + (et.meteo === 'pluie' ? ' · pluie' : '') + ' · ' + n + ' ouvrières, ' + d + ' dehors';
    if (FOU.son) FOU.son.maj(et);
    if (xp) majMesure();
    if (feuilleCle === 'journal') rafraichirJournal();
  }
  function surEvenement(e) {
    if (!e || !e.texte) return;
    JOURNAL.unshift({ h: dernierStats ? dernierStats.heure : 0, jour: dernierStats ? dernierStats.jour : 1, texte: e.texte, fort: e.importance >= 2 }); if (JOURNAL.length > 40) JOURNAL.pop(); nbJournal++;
    if (FOU.son) FOU.son.evenement(e);
    const t = performance.now();
    if (e.importance >= 2 || (e.importance >= 1 && t - dernierLeg > 7000) || (!e.importance && t - dernierLeg > 20000)) { dernierLeg = t; legende(e.texte, 7000); }
    if (feuilleCle === 'journal') rafraichirJournal();
  }
  function ouvrirJournal() {
    panneau('Le journal du terrain', '<p class="fo-compte" style="margin:2px 0 8px">Ce qui vient de se passer, du plus récent au plus ancien.</p><ul class="fo-journal" id="fo-journal-liste"></ul>', 'journal', true);
    rafraichirJournal();
  }
  function rafraichirJournal() {
    const ul = $('fo-journal-liste'); if (!ul) return;
    ul.innerHTML = JOURNAL.length ? JOURNAL.map((j) => '<li class="' + (j.fort ? 'fort' : '') + '"><time>' + hhmm(j.h) + '</time><span>' + esc(j.texte) + '</span></li>').join('') : '<li><span>Rien encore : patiente quelques instants.</span></li>';
  }

  // ═══════════ « Ma fourmi » ═══════════
  let choisi = null;
  function surChoix(d) {
    const el = $('fo-fourmi');
    if (!d) { choisi = null; el.classList.add('fo-cache'); return; }
    choisi = d;
    const E = FOU.ESPECES && FOU.ESPECES[d.espece], nom = (E && E.nom) || d.nom || 'Une fourmi', latin = E && E.latin;
    const fiche = FOU.fiches && FOU.fiches.deEspece(d.espece);
    el.innerHTML = '<b>' + esc(d.nom && E ? d.nom + ' · ' + nom : nom) + '</b>' + (latin ? '<i>' + esc(latin) + '</i>' : '') + '<p>' + esc([d.role, d.etat, d.lieu].filter(Boolean).join(' · ')) + '</p>' +
      '<div class="rang"><button id="fo-f-suivre">Suivre</button>' + (fiche ? '<button id="fo-f-fiche">Sa fiche</button>' : '') + '<button id="fo-f-fermer" class="rond" aria-label="Fermer" style="width:34px;height:34px;min-height:34px">' + ic('fermer') + '</button></div>';
    el.classList.remove('fo-cache');
    $('fo-f-suivre').onclick = () => { essayer(() => inst.camera.suivre(d.id)); toast('La caméra suit cette fourmi.'); };
    if (fiche) $('fo-f-fiche').onclick = () => FOU.fiches.fiche(fiche.id);
    $('fo-f-fermer').onclick = () => { essayer(() => inst.camera.suivre(null)); surChoix(null); };
  }
  function choisirFourmi() {
    if (!inst) return;
    if (typeof inst.auHasard === 'function') { const id = essayer(() => inst.auHasard()); if (id != null) { essayer(() => inst.camera.suivre(id)); return; } }
    let essais = 0; const gotit = () => !!choisi;
    const tap = () => {
      if (gotit() || essais++ > 16) { if (!gotit()) toast('Zoome sur un passage de fourmis et touche l’une d’elles.'); else essayer(() => inst.camera.suivre(choisi.id)); return; }
      const x = innerWidth * (.3 + Math.random() * .4), y = innerHeight * (.3 + Math.random() * .35);
      essayer(() => { inst.pointeur('bas', x, y, 97); inst.pointeur('haut', x, y, 97); }); setTimeout(tap, 130);
    };
    tap();
  }

  // ═══════════ Ouverture d'une scène ═══════════
  function ouvrirScene(id, opts = {}) {
    const s = sceneDe(id); if (!s) return false;
    if (!sceneDisponible(id)) { toast(s.nom + ' : cette scène arrive bientôt.'); return false; }
    quitterMode(); sauverColonie();
    const avant = scene; scene = s; surChoix(null);
    if (!inst) creerInst(id, opts.vue);
    else if (!avant || avant.id !== id) { if (typeof inst.scene === 'function') essayer(() => inst.scene(id), 'scene'); if (opts.vue || s.vue) essayer(() => inst.vue(opts.vue || s.vue)); if (!opts.garder) reglagesVersMoteur(false); if (R.garder) reprendreColonie(id); }
    else if (opts.vue) essayer(() => inst.vue(opts.vue));
    if (!opts.garderAmbiance && R.ambiance !== 'jour' && opts.ambiance == null) { /* l'ambiance choisie reste */ }
    if (opts.ambiance) { R.ambiance = opts.ambiance; essayer(() => inst.regler('ambiance', R.ambiance)); }
    legende(''); fermerPanneau();
    mode = ''; changerMode(opts.mode || 'regarder');
    try { document.dispatchEvent(new CustomEvent('fourmiliere:scene', { detail: { id } })); } catch (e) { /* ancien navigateur */ }
    return true;
  }
  // ═══════════ Modes (leurs boutons sont dans la rangée du bas des menus) ═══════════
  function ouvrirFiche() { if (!FOU.fiches) return; const f = FOU.fiches.deScene(scene && scene.id) || (scene && FOU.fiches.parId(scene.fiche)); f ? FOU.fiches.fiche(f.id) : FOU.fiches.atlas(); }
  let xp = null; // expérience en cours : { id, i, def, mesureEl }
  function quitterMode() {
    if (mode === 'ecouter' && FOU.son) FOU.son.ecoute(false);
    xp = null; const t = $('fo-tiroir'); t.innerHTML = ''; $('fo-ui').classList.remove('tiroir-ouvert');
  }
  function changerMode(m) {
    if (!scene || m === mode) return;
    quitterMode(); mode = m;
    const t = $('fo-tiroir');
    if (m === 'experiences') tiroirExperiences(t); else if (m === 'ecouter') tiroirEcouter(t);
    mesurerTiroir(); prevenir();
  }
  function mesurerTiroir() { requestAnimationFrame(() => { const t = $('fo-tiroir'), h = t.offsetHeight; $('fo-ui').style.setProperty('--h-tiroir', (t.innerHTML ? h + 8 : 0) + 'px'); $('fo-ui').classList.toggle('tiroir-ouvert', !!t.innerHTML); }); }
  const NOMS_VUES = { terrain: 'Terrain', dessus: 'Dessus', coupe: 'Coupe', duo: 'Duo' };
  const NOMS_AMB = { jour: 'Jour doré', nuit: 'Nuit des phéromones', neon: 'Néon' };
  function photo() {
    const u = essayer(() => inst.photo()); if (!u) { toast('La photo n’est pas possible ici.'); return null; }
    return new Promise((ok, non) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); ok(c); }; im.onerror = non; im.src = u; });
  }
  function zoomer(f) { const e = essayer(() => inst.camera.etat()); if (!e) return; const c = e.vue === 'coupe' && e.coupe ? e.coupe : e; essayer(() => inst.camera.suivre(null)); essayer(() => inst.camera.aller(c.x, c.y, c.zoom * f, 0.3)); }
  function recentrer() { essayer(() => inst.camera.suivre(null)); surChoix(null); essayer(() => inst.vue(inst.vue())); }
  function outil(id) { if (id === undefined) return essayer(() => inst.outil()) || 'regarder'; essayer(() => inst.outil(id)); if (OUTILS[id]) legende(OUTILS[id][1]); prevenir(); }
  function maFourmi() { essayer(() => inst.outil('regarder')); choisirFourmi(); prevenir(); }
  function regler(cle, v) {
    R[cle] = v; sauver();
    if (cle === 'discret') $('fo-ui').classList.toggle('discret', !!v);
    else if (cle === 'garder') { if (!v) essayer(() => { for (const k of Object.keys(localStorage)) if (k.indexOf(CLE_COLONIE) === 0) localStorage.removeItem(k); }); }
    else essayer(() => inst.regler(cle === 'dureeJour' ? 'duree-jour' : cle, cle === 'qualite' && v !== 'auto' ? +v : v));
    prevenir();
  }
  const temps = {
    get pause() { return enPause; }, set pause(v) { enPause = !!v; essayer(() => inst.regler('pause', enPause)); prevenir(); },
    get heure() { return dernierStats ? hhmm(dernierStats.heure || 0) : ''; },
  };

  // ═══════════ Expériences ═══════════
  function tiroirExperiences(t) {
    t.innerHTML = ''; xp = null;
    const ids = FOU.experiences ? FOU.experiences.pourScene(scene.id).filter((k) => scene.experiences.includes(k)) : [];
    const l = document.createElement('div'); l.className = 'fo-exps';
    for (const id of ids) { const e = FOU.experiences.get(id); const b = bouton('<b>' + esc(e.nom) + '</b><small>' + esc(e.accroche) + '</small>', e.nom, () => lancerExperience(id)); l.append(b); }
    if (!ids.length) l.innerHTML = '<small>Pas d’expérience guidée ici : explore avec les outils.</small>';
    t.append(l);
  }
  const experiences = () => (FOU.experiences && scene ? FOU.experiences.pourScene(scene.id).filter((k) => scene.experiences.includes(k)).map((k) => ({ id: k, nom: FOU.experiences.get(k).nom })) : []);
  function lancerExperience(id) { if (mode !== 'experiences') { quitterMode(); mode = 'experiences'; } xp = { id, i: 0 }; etapeExperience(); prevenir(); }
  function etapeExperience() {
    const t = $('fo-tiroir'), e = FOU.experiences.get(xp.id), n = e.etapes.length, p = e.etapes[xp.i];
    FOU.experiences.executerEtape(inst, xp.id, xp.i, { outil: prevenir, choisirFourmi });
    t.innerHTML = '<div class="fo-pas"><span class="nb">' + esc(e.nom) + ' · étape ' + (xp.i + 1) + ' sur ' + n + '</span><h3>' + esc(p.titre) + '</h3><p>' + esc(p.texte) + '</p><div id="fo-mesure"></div></div>';
    const pre = bouton('‹ Avant', 'Étape précédente', () => { xp.i--; etapeExperience(); }, 'petit'); pre.disabled = xp.i === 0;
    const sui = bouton(xp.i < n - 1 ? 'Suite ›' : 'Terminer', xp.i < n - 1 ? 'Étape suivante' : 'Terminer', () => { if (xp.i < n - 1) { xp.i++; etapeExperience(); } else { if (window.MENU) MENU.reussir(scene.id); changerMode('regarder'); } }, 'petit'); sui.classList.add('on');
    const quit = bouton('Quitter', 'Quitter l’expérience', () => changerMode('regarder'), 'petit');
    t.querySelector('.fo-pas').append(rang(pre, sui, quit));
    xp.mesure = p.mesure || null; xp.el = $('fo-mesure'); majMesure();
    mesurerTiroir();
  }
  function majMesure() {
    if (!xp || !xp.mesure || !xp.el) return;
    const m = FOU.experiences.mesure(xp.mesure, inst); if (!m) { xp.el.innerHTML = ''; return; }
    if (m.type === 'jauge') xp.el.innerHTML = '<div class="fo-jauge"><i style="width:' + (m.a.v * 100).toFixed(1) + '%"></i><i class="b" style="width:' + (m.b.v * 100).toFixed(1) + '%"></i><span><b>' + esc(m.a.nom) + ' ' + Math.round(m.a.v * 100) + ' %</b><b>' + esc(m.b.nom) + ' ' + Math.round(m.b.v * 100) + ' %</b></span></div><small>' + esc(m.texte || '') + '</small>';
    else xp.el.innerHTML = '<small>' + esc(m.texte) + '</small>';
  }

  // ═══════════ Écouter ═══════════
  function tiroirEcouter(t) {
    if (!FOU.son) { t.innerHTML = '<small>Le son n’est pas disponible ici.</small>'; return; }
    const on = FOU.son.activer(true); basculerSon(true, true);
    if (!on) { t.innerHTML = '<small>Ton navigateur n’autorise pas le son ici.</small>'; return; }
    FOU.son.ecoute(true);
    t.innerHTML = '<div class="fo-pas"><span class="nb">Écoute amplifiée</span><h3>Le bruissement de la colonie</h3><p>Les fourmis ne font presque aucun bruit à nos oreilles. Ce que tu entends est une traduction : le bruissement des pas de toutes celles qui sont dehors, leurs mandibules qui s’entrechoquent, plus dense quand la piste est animée. Ce n’est pas un enregistrement.</p></div>';
  }

  // ═══════════ Son ═══════════
  function basculerSon(on, muet) {
    R.son = on == null ? !R.son : !!on; sauver();
    if (FOU.son) { if (R.son) { const ok = FOU.son.activer(true); if (!ok) { R.son = false; prevenir(); if (!muet) toast('Le son n’est pas disponible ici.'); return; } } else { FOU.son.ecoute(false); FOU.son.activer(false); } }
    prevenir(); if (!muet) toast(R.son ? 'Son activé' : 'Silence');
  }
  // ═══════════ Ta colonie d'une visite à l'autre (facultatif) ═══════════
  function sauverColonie() { if (!R.garder || !inst || !scene) return; essayer(() => { const o = inst.exporter(); const s = JSON.stringify(o); if (s.length < 400000) localStorage.setItem(CLE_COLONIE + scene.id, s); }); }
  function reprendreColonie(id) { essayer(() => { const s = localStorage.getItem(CLE_COLONIE + id); if (s) inst.importer(JSON.parse(s)); }); }

  // ═══════════ À propos ═══════════
  function ouvrirAPropos() {
    panneau('À propos', '<div class="fo-apropos">' +
      '<p>La Fourmilière te laisse regarder des sociétés de fourmis à leur échelle, sans rien finir : elles cherchent à manger, creusent, élèvent leur couvain, se croisent et se disputent, et quelque chose change toutes les minutes.</p>' +
      '<h3>Les gestes</h3><p>Glisse pour te déplacer, pince ou roule pour zoomer, touche une fourmi pour savoir qui elle est. Choisis un outil dans le dock pour poser du sucre, une feuille, un caillou, boucher une entrée ou effacer une piste.</p>' +
      '<details><summary>Clavier</summary><p>M : menu. A : atlas. R : réglages. V : voyage. S : son. J : journal. I : interface discrète. F : plein écran. 1 à 5 : modes. Échap : fermer.</p></details>' +
      '<h3>Notes du naturaliste</h3><p>Les espèces, leurs comportements et leurs ordres de grandeur suivent la littérature citée dans l’atlas ; les durées sont accélérées (un « jour » dure une dizaine de minutes), les effectifs sont réduits et les sons sont une traduction, pas un enregistrement. Le « terrain des rencontres » est imaginaire : il réunit des fourmis qui ne se croisent jamais dans la nature. Le mode « néon » est une manière de voir, pas une réalité.</p>' +
      '<h3>Crédits</h3><p>Ce module vient de plusieurs versions travaillées en parallèle, réunies et refaites. Les photographies de décors, de sols, de coupes et les planches d’objets sont des images générées pour l’atelier ; les fourmis, leurs mouvements, les odeurs, la lumière et les sons sont calculés en direct.</p>' +
      '<details><summary>Sources ouvertes et licences</summary><pre>mulberry32 — domaine public.\nOne Euro Filter — Casiez, Roussel, Vogel (2012) — licence BSD-3-Clause, réécrit.\npsrdnoise — Gustavson, McEwan (2021) — licence MIT, réécrit.</pre></details>' +
      '<details><summary>Repères scientifiques</summary><p>Hölldobler et Wilson, The Ants (1990) · Seifert, The Ants of Central and North Europe (2018) · Goss et al. (1989) sur le double pont · Beckers et al. (1992) sur les pistes · Couzin et Franks (2003) sur les raids · Tschinkel (2015) sur les nids · et les références de chaque fiche de l’atlas.</p></details>' +
      '</div>', 'apropos', true);
  }

  // ═══════════ Voyage automatique (brique régie : ETATS.lireSuite) ═══════════
  const V = { on: false, t: 0, tab: [], idx: -1, dernierTitre: -1, raf: 0, last: 0 };
  const REGLES_V = { scene: 'bascule', vue: 'bascule', ambiance: 'bascule', lumiere: 'niveau' };
  function tableauxVoyage() {
    return (FOU.PARCOURS || []).filter((p) => sceneDisponible(p.scene)).map((p, i) => ({ id: p.scene + '-' + i, nom: (sceneDe(p.scene) || {}).nom || p.scene, scene: p.scene, titre: p.titre, fondu: 5, maintien: p.maintien, style: 'noir', etat: { scene: p.scene, vue: p.vue, ambiance: p.ambiance, lumiere: 1 } }));
  }
  function appliquerEtat(e, info) {
    if (!e) return;
    const lum = cl((e.lumiere == null ? 1 : e.lumiere) * (info && info.general != null ? info.general : 1) * (info && info.noir ? 0 : 1), 0, 1);
    $('fo-voile').style.opacity = (1 - lum).toFixed(3);
    if (e.scene && (!scene || scene.id !== e.scene)) ouvrirScene(e.scene, { vue: e.vue, ambiance: e.ambiance, mode: 'regarder', garderAmbiance: true });
    else if (inst) { if (e.vue && essayer(() => inst.vue()) !== e.vue && lum < .5) essayer(() => inst.vue(e.vue)); if (e.ambiance && R.ambiance !== e.ambiance) { R.ambiance = e.ambiance; essayer(() => inst.regler('ambiance', e.ambiance)); } }
  }
  function lancerVoyage() {
    if (!G.ETATS) { toast('Le voyage a besoin de la brique régie.'); return; }
    V.tab = tableauxVoyage(); if (!V.tab.length) { toast('Le voyage n’est pas disponible ici.'); return; }
    V.on = true; V.t = 0; V.idx = -1; V.dernierTitre = -1; V.last = performance.now(); V.ambianceAvant = R.ambiance;
    document.body.classList.add('voyage'); fermerPanneau(); temps.pause = false;
    if (!V.raf) V.raf = requestAnimationFrame(boucleVoyage);
    toast('Voyage : ' + V.tab.length + ' tableaux, ' + Math.round(G.ETATS.dureeSuite(V.tab) / 60) + ' minutes.', 4200); prevenir();
  }
  function boucleVoyage(now) {
    V.raf = 0; if (!V.on) return; V.raf = requestAnimationFrame(boucleVoyage);
    const dt = Math.min(1, (now - V.last) / 1000); V.last = now; if (document.hidden) return;
    if (!enPause) V.t += dt; const total = G.ETATS.dureeSuite(V.tab); if (V.t >= total) V.t = 0; // le voyage reboucle
    const r = G.ETATS.lireSuite(V.tab, V.t, { regles: REGLES_V, depuisNoir: true });
    appliquerEtat(r.etat); if (r.index !== V.idx) V.idx = r.index;
    const q = V.tab[r.index];
    if (r.local > q.fondu * .6 && V.dernierTitre !== r.index) { V.dernierTitre = r.index; titreVoyage(q); }
  }
  let tTitre = 0;
  function titreVoyage(q) {
    const s = sceneDe(q.scene), el = $('fo-titre-voyage'); if (!s) return;
    el.innerHTML = '<b>' + esc(q.titre || s.nom) + '</b><i>' + esc(q.titre ? s.nom : s.latin) + '</i><span>' + esc(s.accroche || '') + '</span>';
    el.classList.add('visible'); clearTimeout(tTitre); tTitre = setTimeout(() => el.classList.remove('visible'), 8000);
  }
  function arreterVoyage() {
    if (!V.on) return; V.on = false; document.body.classList.remove('voyage'); $('fo-titre-voyage').classList.remove('visible'); $('fo-voile').style.opacity = '0';
    if (V.ambianceAvant) { R.ambiance = V.ambianceAvant; essayer(() => inst.regler('ambiance', R.ambiance)); }
    toast('Voyage arrêté'); prevenir();
  }
  function voyageSuivant() { if (!V.on) return; let t = 0; for (let i = 0; i <= V.idx; i++) t += G.ETATS.dureeTableau(V.tab[i]); V.t = t + .01; }

  // ═══════════ Régie en direct (brique REGIE) ═══════════
  let regie = null;
  function ouvrirRegie() {
    if (!G.REGIE) return; if (V.on) arreterVoyage();
    let hote = $('fo-regie');
    if (hote && regie) { hote.classList.toggle('fo-cache'); regie.activer(!hote.classList.contains('fo-cache')); return; }
    hote = document.createElement('div'); hote.id = 'fo-regie'; document.body.append(hote);
    hote.append(bouton(ic('fermer') + ' Fermer la régie', 'Fermer la régie', () => { hote.classList.add('fo-cache'); regie.activer(false); $('fo-voile').style.opacity = '0'; }));
    const zone = document.createElement('div'); hote.append(zone);
    const couleurs = { terrain: '#ffd27a', biotope: '#9fe0b0' };
    regie = G.REGIE.creer({
      hote: zone, cle: 'fourmiliere', regles: REGLES_V, clavier: true, midi: true, horloge: 'propre',
      etats: () => [
        ...tableauxVoyage().map((q) => ({ id: q.id, nom: q.titre || q.nom, couleur: couleurs[(sceneDe(q.scene) || {}).groupe] || '#ffd27a', etat: q.etat })),
        { id: 'a-averse', nom: 'Averse', couleur: '#bfe6ff', declencher: () => essayer(() => inst.monde.declencher('averse')) },
        { id: 'a-raid', nom: 'Raid', couleur: '#ff9f7a', declencher: () => essayer(() => inst.monde.declencher('raid')) },
        { id: 'a-nuit', nom: 'Jour, nuit, néon', couleur: '#8fa0ff', declencher: () => { const o = ['jour', 'nuit', 'neon']; R.ambiance = o[(o.indexOf(R.ambiance) + 1) % 3]; essayer(() => inst.regler('ambiance', R.ambiance)); } },
      ],
      capturer: () => ({ scene: scene ? scene.id : 'europe', vue: essayer(() => inst.vue()) || 'terrain', ambiance: R.ambiance, lumiere: 1 }),
      appliquer: (e, info) => appliquerEtat(e, info),
    });
  }

  // ═══════════ Interface discrète, clavier ═══════════
  let tReveil = 0;
  function reveil() { const ui = $('fo-ui'); ui.classList.add('reveil'); document.body.classList.add('reveil'); clearTimeout(tReveil); tReveil = setTimeout(() => { ui.classList.remove('reveil'); document.body.classList.remove('reveil'); }, 4200); }
  function clavier(e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (fermerPanneau()) e.preventDefault(); else if (V.on) arreterVoyage(); return; }
    if (regie && $('fo-regie') && !$('fo-regie').classList.contains('fo-cache')) return;
    const f = { a: () => FOU.fiches && FOU.fiches.atlas(), v: () => (V.on ? arreterVoyage() : lancerVoyage()), s: () => basculerSon(), j: ouvrirJournal }[k];
    if (f) { e.preventDefault(); f(); }
  }

  // ═══════════ Démarrage ═══════════
  function demarrer() {
    construireScenes();
    $('fo-feuille-fermer').innerHTML = ic('fermer'); $('fo-feuille-fermer').onclick = fermerPanneau; $('fo-cache-feuille').onclick = fermerPanneau;
    $('fo-ui').classList.toggle('discret', R.discret);
    addEventListener('keydown', clavier);
    addEventListener('pointerdown', reveil, { capture: true, passive: true });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') reveil(); }, { passive: true });
    addEventListener('pointerdown', () => { if (R.son && FOU.son && !FOU.son.etat().on) FOU.son.activer(true); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) sauverColonie(); });
    setInterval(sauverColonie, 60000);
    if (window.SOCLE) {   // socle commun : écran gardé allumé (le voyage dure 25 minutes), retour d'Android
      SOCLE.veille.garder();
      SOCLE.retour.ajouter(() => {
        if (fermerPanneau()) return true;
        if (regie && $('fo-regie') && !$('fo-regie').classList.contains('fo-cache')) { $('fo-regie').classList.add('fo-cache'); essayer(() => regie.activer(false)); return true; }
        if (V.on) { arreterVoyage(); return true; }
        return false;
      });
    }
    const q = new URLSearchParams(location.search), id = q.get('scene');
    if (moteurPret()) {
      const dep = id && sceneDe(id) ? id : 'europe';
      if (q.get('ambiance') && NOMS_AMB[q.get('ambiance')]) R.ambiance = q.get('ambiance');
      scene = sceneDe(dep); creerInst(dep, q.get('vue') || undefined); mode = ''; changerMode(q.get('mode') || 'regarder');
    }
    if (q.get('voyage')) lancerVoyage();
    if (q.get('atlas') && FOU.fiches) FOU.fiches.atlas(); if (q.get('fiche') && FOU.fiches) FOU.fiches.fiche(q.get('fiche'));
    const voile = $('fo-voile'); requestAnimationFrame(() => { voile.style.opacity = '0'; setTimeout(() => voile.classList.remove('boot'), 1700); });
  }

  FOU.IF = {
    toast, legende, panneau, fermerPanneau, ouvrirScene, sceneDisponible, changerMode, lancerVoyage, arreterVoyage, voyageSuivant, ouvrirAPropos, ouvrirRegie, ouvrirJournal, ouvrirFiche,
    ICONES, OUTILS, NOMS_VUES, NOMS_AMB, outil, maFourmi, experiences, lancerExperience, regler, temps, zoomer, recentrer, photo, basculerSon,
    get experience() { return xp ? xp.id : ''; },
    get inst() { return inst; }, get scene() { return scene; }, get mode() { return mode; }, get scenes() { return SCENES.slice(); }, get voyage() { return V.on; }, get reglages() { return Object.assign({}, R); }, journal: JOURNAL,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else setTimeout(demarrer, 0);
  window.FO_PRET = true;
})(window.FOU = window.FOU || {});
